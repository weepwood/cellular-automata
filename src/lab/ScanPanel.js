(function(CA){
  'use strict';
  const $=key=>document.getElementById('scan-'+key);
  const node=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
  // 地图按累计回返频率比较各格，缩略图和打开的 B 图都应显示同一事件。
  const walkEvent='ever';
  function preview(canvas,s){
    if(s.spec.field)CA.fieldSurface.draw(canvas,s,1,{zoom:1,x:0,y:0,layer:0});
    else if(s.spec.group)CA.flockScene.draw(canvas,s,1);
    else CA.plots.draw(canvas,s,1,null,s.id==='random-walk'?walkEvent:false);
  }
  const states={pending:'待计算',running:'计算中',done:'已完成',failed:'失败',cancelled:'已停止'};
  const checks={pending:'等待核对',running:'核对中',match:'一致',mismatch:'不一致',failed:'核对失败',cancelled:'核对已停'};
  const doneCount=run=>run.batch.filter(r=>r.status==='done').length;
  const unit=run=>run.id==='l-system'?' 代':' 步';
  function describe(run){
    const format=x=>CA.formatParameter(x,run.spec);
    return run.spec.name+' · '+run.spec.label+' '+format(run.axis[0])+' 至 '+format(run.axis.at(-1))+
      ' · 第 '+run.target+unit(run)+(run.config.seed==null?'':' · 基准种子 '+run.config.seed);
  }
  class ScanPanel{
    constructor(lab){
      this.lab=lab;
      this.reader=CA.fileIO.reader(CA.Scan.maxBytes,CA.Scan.tooLarge);
      $('start').onclick=()=>this.start();
      $('stop').onclick=()=>this.stop();
      $('csv').onclick=()=>CA.download(this.run.id+'-scan.csv',this.run.csv(),'text/csv;charset=utf-8');
      $('image').onclick=()=>this.picture();
      $('json').onclick=()=>{
        try{
          const name=this.run.filename();
          CA.download(name,this.run.export(),'application/json');
          $('note').textContent='已导出 '+name+'，包含当前一轮的 15 个样本。';
        }catch(e){$('note').textContent=e.message;}
      };
      $('import').onclick=()=>$('upload').click();
      $('upload').onchange=e=>this.upload(e.target);
      $('accept').onclick=()=>this.accept(false);
      $('guess').onclick=()=>this.accept(true);
      $('cancel').onclick=()=>{this.clearImport();$('import').focus();};
      $('all').onclick=()=>this.verify();
      $('one').onclick=()=>this.verify(this.selected);
      $('find').onclick=()=>{
        for(let offset=1;offset<=this.cards.length;offset++){
          const i=(this.selected+offset)%this.cards.length;
          if(!['mismatch','failed'].includes(this.run.checks[i]?.status))continue;
          this.selected=i;this.draw();
          const {button}=this.cards[i];
          button.focus({preventScroll:true});button.scrollIntoView({block:'nearest',inline:'center'});
          break;
        }
      };
      $('open').onclick=()=>this.install(this.selected);
      $('lock').onclick=()=>{
        if(!this.blind||this.selected==null)return;
        this.prediction=this.selected;this.blind=false;this.verify();
      };
      $('skip').onclick=()=>{
        this.selected??=0;
        this.blind=false;this.draw();
        this.cards[this.selected].button.focus();
      };
    }
    open(){
      this.run=new CA.Scan(this.lab.study);
      this.start();
    }
    clearImport(){
      this.reader.cancel();this.pending=null;
      $('preview').hidden=true;$('pending').textContent='';$('note').textContent='';
    }
    upload(input){
      const file=CA.fileIO.takeFile(input);
      if(!file)return;
      this.clearImport();
      $('note').textContent='正在检查地图…';
      return this.reader.read(file,text=>{
        const run=CA.Scan.read(text),n=doneCount(run);
        const failed=run.batch.filter(r=>r.status==='failed').length;
        this.pending=run;
        $('pending').textContent=describe(run)+' · B 侧'+run.metric+'。三行分别为'+
          run.rows.map(r=>r.label).join('、')+'。完成 '+n+' / 15'+
          (n===15?'，可以先猜哪一格最高。':'，未完成 '+(15-n-failed)+'，失败 '+failed+'。仅核对已完成格。')+
          '确认会替换地图及本页 CSV 历史，保留实验台。';
        $('guess').hidden=n!==15;
        $('preview').hidden=false;$('note').textContent='';
        $('pending').focus({preventScroll:true});
        $('preview').scrollIntoView?.({block:'nearest'});
      },e=>{$('note').textContent=e.message+' 已保留原地图与实验。';});
    }
    accept(blind){
      const run=this.pending;
      if(!run||blind&&doneCount(run)!==15)return;
      this.close();
      this.run=run;
      this.mount(blind);
      this.cards[this.selected??0].button.focus();
    }
    start(){
      if(this.run.running)return;
      this.clearImport();
      this.run.start();
      this.mount(false);this.schedule();
    }
    install(i){
      const r=this.run.batch[i];
      if(this.blind||r?.status!=='done')return;
      const {study,step}=CA.Study.read(r.recipe);
      this.lab.close();this.lab.install(study,step);
      if(study.id==='random-walk')this.lab.walk.event=walkEvent;
      this.lab.layout(this.lab.narrow.matches?'b':'both');
    }
    mount(blind){
      const run=this.run,grid=$('grid');
      this.blind=blind;this.prediction=null;
      this.selected=blind?null:Math.max(0,run.batch.findIndex(r=>r.status==='done'));
      document.getElementById('lab-heading').textContent=run.spec.name+' · 参数地图';
      $('info').textContent=describe(run)+' · B 侧'+run.metric;
      grid.dataset.imported=String(run.imported);
      grid.replaceChildren(node('span',run.spec.label),...run.axis.map(x=>node('span',CA.formatParameter(x,run.spec))));
      if(grid.parentElement)grid.parentElement.scrollLeft=0;
      this.cards=[];
      for(const row of run.rows){
        grid.append(node('span',row.label));
        for(const x of run.axis){
          const i=this.cards.length;
          const button=node('button'),canvas=node('canvas'),line=node('span'),stamp=node('small');
          const label=row.label+'，'+run.spec.label+' '+CA.formatParameter(x,run.spec);
          canvas.setAttribute('aria-hidden','true');
          grid.append(button);button.append(canvas,stamp,line);
          this.cards.push({button,canvas,line,stamp,label,painted:false});
          button.onclick=()=>{
            if(!run.imported){this.install(i);return;}
            this.selected=i;this.draw();
          };
        }
      }
      this.draw();
    }
    verify(i){
      if(this.blind||!this.run.verify(i))return;
      this.clearImport();
      for(const j of this.run.queue)this.cards[j].painted=false;
      this.draw();this.schedule();
    }
    schedule(){
      // 每次仅持有一个正在推演的样本。停止、关闭、确认导入都会取消旧计时器。
      const run=this.run;
      let nextProgress=0;
      const tick=()=>{
        this.timer=null;
        if(run!==this.run||!run.running)return;
        const i=run.activeIndex;
        run.step(10,(s,index)=>{
          const card=this.cards[index];
          preview(card.canvas,s);card.painted=true;
        });
        if(i!==run.activeIndex)this.draw();
        else if(performance.now()>=nextProgress){
          nextProgress=performance.now()+100;
          const task=run.verifying?run.checks[i]:run.batch[i];
          this.cards[i].stamp.textContent='第 '+task.step+unit(run);
        }
        if(run.running)this.timer=setTimeout(tick,0);
      };
      this.timer=setTimeout(tick,0);
    }
    stop(){
      if(this.timer!=null)clearTimeout(this.timer);
      this.timer=null;this.run.stop();this.draw();
    }
    close(){
      this.clearImport();this.stop();
    }
    fmt(x){
      return this.run.id==='rd'?(100*x).toFixed(1)+'%':Number(x.toPrecision(4)).toString();
    }
    draw(){
      const run=this.run,stats=this.blind?null:run.distribution(),done=doneCount(run);
      const failed=run.batch.filter(x=>x.status==='failed').length;
      const phase=run.imported?'文件记录':run.running?'正在计算':run.cursor<15?'已停止':'已结束';
      $('state').textContent=run.imported&&run.running?'正在核对　'+run.cursor+' / '+run.queue.length:
        phase+'　'+done+' / 15'+(failed?'　失败 '+failed:'');
      $('start').textContent=run.imported?'按配方新跑一轮':'再跑一轮';
      $('start').disabled=run.running||this.blind;
      $('stop').disabled=!run.running;
      $('image').disabled=!done||this.blind;
      $('csv').disabled=$('json').disabled=this.blind;
      $('tip').textContent=run.imported?
        '点格子查看配方条件。只核对已完成的样本，文件原值与复算分开显示。新跑一轮会计算全部 15 格。':
        '点已完成的样本回到实验。JSON 只保存当前一轮，CSV 包含本页全部轮次。'+
        (run.id==='snow'?'增减供给从第 61 步开始。':run.id==='rd'?'沿用当前 B 的方向与配色。':'');
      run.batch.forEach((r,i)=>{
        const {button,line,stamp,label,painted}=this.cards[i];
        const complete=r.status==='done',check=run.checks[i];
        button.disabled=!run.imported&&!complete;
        if(run.imported)button.setAttribute('aria-pressed',String(i===this.selected));
        button.dataset.preview=String(!this.blind&&painted);
        button.dataset.state=check?.status||r.status;
        const status=check?checks[check.status]:complete?'待核对':states[r.status];
        stamp.textContent=this.blind?(this.selected===i?'已选':'？'):run.imported?(complete?status:r.step+' / '+r.target+unit(run)):'';
        line.textContent=this.blind?'第 '+(i+1)+' 格':complete?this.fmt(r.value):
          r.status==='running'&&run.imported?'保存时计算中':states[r.status];
        button.title=label+' · '+line.textContent+(stamp.textContent?' · '+stamp.textContent:'')+
          (r.error?' · '+r.error:'');
        button.setAttribute('aria-label',button.title);
        if(stats&&complete){
          const fraction=stats.hi===stats.lo?1:(r.value-stats.lo)/(stats.hi-stats.lo);
          button.style.setProperty('--val',fraction*100+'%');
          button.style.setProperty('--strength',String(.08+fraction*.36));
        }
      });
      const hist=$('hist');
      hist.replaceChildren();hist.hidden=!stats;
      $('summary').textContent=this.blind?'预测中 · 读数已遮住':stats?(run.imported?'文件分布　':'本轮分布　')+
        this.fmt(stats.lo)+' — '+this.fmt(stats.hi):'暂无已完成样本';
      if(stats)stats.bins.forEach((n,j)=>{
        const b=node('i',n||'');b.style.height=4+22*n/Math.max(...stats.bins)+'px';
        const at=i=>this.fmt(stats.lo+i*(stats.hi-stats.lo)/8);
        b.title=at(j)+' — '+at(j+1)+' · '+n+' 个样本';
        hist.append(b);
      });
      $('compare').hidden=!run.imported;
      if(run.imported)this.compare(done);
    }
    compare(done){
      const run=this.run,i=this.selected,r=run.batch[i],check=run.checks[i];
      const complete=r?.status==='done';
      $('all').hidden=$('one').hidden=$('open').hidden=this.blind;
      $('lock').hidden=$('skip').hidden=!this.blind;
      $('lock').disabled=i==null;
      $('all').disabled=run.running||!done;
      $('one').disabled=run.running||!complete;
      $('open').disabled=!complete;
      const count=status=>run.checks.filter(c=>c.status===status).length;
      const matches=count('match'),diff=count('mismatch'),failed=count('failed');
      $('find').hidden=!(diff||failed);
      $('compare').dataset.alert=String(!!(diff||failed));
      $('result').textContent=this.blind?'哪一格的 B 侧'+run.metric+'最高？':
        '一致 '+matches+' · 不一致 '+diff+' · 核对失败 '+failed+' · 待核对 '+(done-matches-diff-failed)+' · 跳过 '+(15-done);
      const condition=r?'第 '+(i+1)+' 格 · '+this.cards[i].label+(run.id==='l-system'?'':' · 第 '+r.target+unit(run))+(r.seed===''?'':' · 种子 '+r.seed):'';
      let detail;
      if(this.blind)detail=r?condition:'点选一格，再锁定预测。按本机复算的最高值判定，并列均可。';
      else if(!complete)detail=condition+'。'+(r.status==='running'?'保存时计算中':states[r.status])+'，已算 '+r.step+unit(run)+'。'+r.error;
      else{
        detail=condition+'。文件原值 '+r.value+' · '+(check?checks[check.status]:'待核对');
        if(check?.value!=null)detail+=' · 本机 '+check.value+' · 差值 '+(check.value-r.value);
        if(check?.error)detail+=' · '+check.error;
      }
      if($('detail').textContent!==detail)$('detail').textContent=detail;
      let verdict='';
      if(this.prediction!=null){
        if(matches+diff===15){
          const values=run.checks.map(c=>c.value),high=Math.max(...values);
          const best=values.flatMap((v,k)=>v===high?[k+1]:[]);
          verdict='预测第 '+(this.prediction+1)+' 格，'+(best.includes(this.prediction+1)?'猜中了！':'再看一下邻格。')+
            '本机最高值 '+this.fmt(high)+'，第 '+best.join('、')+' 格。';
        }else verdict=run.running?'预测已锁定，正在核对全部样本。':'复算尚未全部成功。点「核对全部」后再判定。';
      }
      $('verdict').textContent=verdict;
    }
    picture(){
      const run=this.run,out=node('canvas');out.width=1920;out.height=1080;
      const g=out.getContext('2d');
      g.fillStyle='#0c141b';g.fillRect(0,0,1920,1080);
      const text=(v,x,y,size=27,color='#deedf4')=>{
        g.textAlign=x===55?'left':'center';g.font='500 '+size+'px sans-serif';g.fillStyle=color;g.fillText(v,x,y);
      };
      text('秩序与混沌    /    '+run.spec.name+'    /    参数地图',55,72,38);
      text($('info').textContent,55,129,28,CA.plots.inks[1]);
      const pos=i=>398+328*i;
      run.axis.forEach((x,i)=>text(CA.formatParameter(x,run.spec),pos(i),190));
      run.rows.forEach((r,i)=>text(r.label,125,330+256*i,21));
      this.cards.forEach(({canvas,line,stamp,painted},i)=>{
        const x=pos(i%5),y=208+256*Math.floor(i/5);
        if(painted){
          const ratio=Math.min(310/canvas.width,184/canvas.height);
          const w=canvas.width*ratio,h=canvas.height*ratio;
          g.drawImage(canvas,x-w/2,y+(184-h)/2,w,h);
        }
        const result=run.checks[i];
        const label=run.imported?line.textContent+' · '+stamp.textContent:line.textContent;
        text(label,x,y+220,run.imported?21:26,result?.status==='mismatch'?'#ff9989':CA.plots.inks[1]);
      });
      text($('summary').textContent+'      /      '+$('state').textContent,55,1032,25);
      const a=node('a');a.download=run.id+'-scan.png';a.href=out.toDataURL();a.click();
    }
  }
  CA.ScanPanel=ScanPanel;
})(window.CA=window.CA||{});
