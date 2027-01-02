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
  const tones={steady:'较稳',middle:'中间',variable:'波动大',equal:'等幅',waiting:'待比较',pending:'未满'};
  const toneColors={steady:'#86ecd0',middle:'#ffd38d',variable:'#ff9a89',equal:'#acd7ff',waiting:'#b9c9d4',pending:'#b9c9d4'};
  const goals={high:'最高值',stable:'最小极差',median:'最高中位数'};
  const question=(goal,metric)=>goal==='stable'?'哪一格最稳，5 次的极差最小？':
    goal==='median'?'哪一格的 B 侧'+metric+'中位数最高？':'哪一格的 B 侧'+metric+'最高？';
  function seedHelp(id){
    return {rd:'用散点初态比较三档补给率',brain:'用随机场比较三个时刻',sand:'用随机底比较三个时刻',
      traffic:'用日常刹车概率比较三个时刻',fish:'按三种队形分行',birds:'按三种队形分行',
      fire:'按三种初始相位分行',dla:'按三种晶核分行',particles:'按三种初态分行',
      flow:'按三种分布分行','random-walk':'按一至三维分行'}[id];
  }
  const unit=run=>run.id==='l-system'?' 代':run.id==='prime-spiral'?' 圈':' 步';
  function describe(run){
    const format=x=>CA.formatParameter(x,run.spec);
    if(run.id==='mobius')return '拓扑纸带 · 半扭转数 0 至 4 · 未剪与两种剪法完成时的连通分量';
    if(run.id==='network-bridge')return '网络断边 · 预设图按端点编号顺序删边 · 种子 '+run.config.seedB;
    return run.spec.name+' · '+run.spec.label+' '+format(run.axis[0])+' 至 '+format(run.axis.at(-1))+
      ' · 第 '+run.target+unit(run)+(run.id==='prime-spiral'?' · 1 到 '+CA.primeSpiral.through(run.config.upper,run.target):run.seeds?' · 种子 '+run.seeds.join(' / '):
        run.config.seed==null?'':' · 基准种子 '+run.config.seed);
  }
  class ScanPanel{
    constructor(lab){
      this.lab=lab;
      this.reader=CA.fileIO.reader(CA.Scan.maxBytes,CA.Scan.tooLarge);
      $('start').onclick=()=>this.start();
      $('stop').onclick=()=>this.stop();
      $('seed-form').onsubmit=e=>{e.preventDefault();this.repeat();};
      $('single').onclick=()=>this.start(null);
      for(const goal of ['stable','median']){
        $('try-'+goal).onclick=()=>this.repeat(goal);
        $('guess-'+goal).onclick=()=>this.accept(goal);
      }
      $('csv').onclick=()=>CA.download(this.run.id+'-scan.csv',this.run.csv(),'text/csv;charset=utf-8');
      $('image').onclick=()=>this.picture();
      $('json').onclick=()=>{
        try{
          const name=this.run.filename();
          CA.download(name,this.run.export(),'application/json');
          $('note').textContent='已导出 '+name+'，包含当前一轮的 '+this.run.total+' 次运行。';
        }catch(e){$('note').textContent=e.message;}
      };
      $('import').onclick=()=>$('upload').click();
      $('upload').onchange=e=>this.upload(e.target);
      $('accept').onclick=()=>this.accept();
      $('guess').onclick=()=>this.accept('high');
      $('cancel').onclick=()=>{this.clearImport();$('import').focus();};
      $('all').onclick=()=>this.verify();
      $('one').onclick=()=>this.verify(this.selected);
      $('sample-check').onclick=()=>this.verify(this.selected,this.sample);
      $('find').onclick=()=>{
        const run=this.run;
        for(let offset=1;offset<=run.total;offset++){
          const index=(this.index+offset)%run.total;
          if(!['mismatch','failed'].includes(run.checks[index]?.status))continue;
          const i=run.cellOf(index);
          this.selected=i;this.sample=index%run.repeats;this.draw();
          const {button}=this.cards[i];
          button.focus({preventScroll:true});button.scrollIntoView({block:'nearest',inline:'center'});
          break;
        }
      };
      $('open').onclick=()=>this.install(this.index);
      $('lock').onclick=()=>{
        if(!this.blind||this.selected==null)return;
        this.prediction=this.selected;this.reveal();
      };
      $('skip').onclick=()=>{
        this.selected??=0;
        this.reveal();
        this.cards[this.selected].button.focus();
      };
    }
    get index(){return this.selected*this.run.repeats+this.sample;}
    open(options){
      this.run=new CA.Scan(this.lab.study);
      this.start(options?.multi?this.run.defaultSeeds:null);
    }
    repeat(goal){
      const tokens=$('seeds').value.trim().split(/[\s,，、]+/);
      const seeds=tokens.map(s=>/^\d+$/.test(s)?Number(s):NaN);
      try{CA.Scan.validateSeeds(this.run.id,seeds);}
      catch(e){
        $('seeds').setAttribute('aria-invalid','true');
        $('note').textContent=e.message+' 已保留当前地图。';$('seeds').focus();return;
      }
      this.start(seeds,goal);
    }
    reveal(){
      this.blind=false;
      if(this.run.imported){
        if(this.prediction!=null)this.verify();
        else this.draw();
      }else{
        this.draw();this.schedule();
      }
      if(this.prediction!=null)this.cards[this.selected].button.focus();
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
          run.rows.map(r=>r.label).join('、')+'。完成 '+n+' / '+run.total+
          (n===run.total?(run.seeds?'，可以先猜最稳格或中位数最高格。':'，可以先猜哪一格最高。'):
            '，未完成 '+(run.total-n-failed)+'，失败 '+failed+'。仅核对已完成的运行。')+
          '确认会替换地图及本页 CSV 历史，保留实验台。';
        $('guess').hidden=!!run.seeds||n!==run.total;
        $('guess-stable').hidden=$('guess-median').hidden=!run.seeds||n!==run.total;
        $('preview').hidden=false;$('note').textContent='';
        $('pending').focus({preventScroll:true});
        $('preview').scrollIntoView?.({block:'nearest'});
      },e=>{$('note').textContent=e.message+' 已保留原地图与实验。';});
    }
    accept(goal){
      const run=this.pending;
      if(!run||goal&&(doneCount(run)!==run.total||!!run.seeds===(goal==='high')))return;
      this.close();
      this.run=run;
      this.mount(goal);
      this.cards[this.selected??0].button.focus();
    }
    start(seeds=this.run.seeds,goal){
      if(this.run.running)this.stop();
      this.clearImport();
      this.run.start(seeds);
      this.mount(goal);
      if(goal)this.cards[0].button.focus();
      else this.schedule();
    }
    install(i){
      const r=this.run.batch[i];
      if(this.blind||r?.status!=='done')return;
      const {study,step}=CA.Study.read(r.recipe);
      this.lab.close();this.lab.install(study,step);
      if(study.id==='random-walk')this.lab.walk.event=walkEvent;
      this.lab.layout(this.lab.narrow.matches?'b':'both');
    }
    mount(goal){
      const run=this.run,grid=$('grid');
      this.goal=goal;this.blind=!!goal;this.prediction=null;
      const first=Math.max(0,run.batch.findIndex(r=>r.status==='done'));
      this.selected=goal?null:run.cellOf(first);this.sample=first%run.repeats;
      $('seeds').removeAttribute('aria-invalid');
      $('seeds').value=(run.seeds||run.defaultSeeds).join(', ');
      $('seed-help').textContent=run.canRepeat?'填 5 个不同的整数，用逗号分隔。'+seedHelp(run.id)+'，启动后替换当前轮。'+
        (run.seeds&&run.repeatedRows?'当前不足 3 步，取整后有重复行。可在实验台前进到第 3 步再试。':''):'';
      $('single').hidden=!run.seeds;
      grid.dataset.multi=String(!!run.seeds);
      document.getElementById('lab-heading').textContent=run.spec.name+' · 参数地图';
      $('info').textContent=describe(run)+' · B 侧'+run.metric;
      grid.dataset.imported=String(run.imported);
      const column=x=>run.id==='network-bridge'?CA.network.names[x]:CA.formatParameter(x,run.spec);
      grid.replaceChildren(node('span',run.spec.label),...run.axis.map(x=>node('span',column(x))));
      if(grid.parentElement)grid.parentElement.scrollLeft=0;
      this.cards=[];
      for(const row of run.rows){
        grid.append(node('span',row.label));
        for(const x of run.axis){
          const i=this.cards.length;
          const button=node('button'),canvas=node('canvas'),line=node('span'),stamp=node('small');
          const label=row.label+'，'+run.spec.label+' '+column(x);
          canvas.setAttribute('aria-hidden','true');
          grid.append(button);
          const card={button,canvas,line,stamp,label,painted:false};
          if(run.seeds){
            card.bounds=node('em');card.bar=node('i');card.check=node('b');
            button.append(stamp,line,card.bar,card.bounds,card.check);
          }else button.append(canvas,stamp,line);
          this.cards.push(card);
          button.onclick=()=>{
            if(!run.imported&&!run.seeds){this.install(i);return;}
            this.selected=i;
            this.sample=this.blind?0:Math.max(0,run.samples(i).findIndex(r=>r.status==='done'));
            this.draw();
          };
          button.onkeydown=e=>{
            if(window.OCKeys.blocked(e))return;
            const to={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-5,ArrowDown:i+5,Home:0,End:14};
            if(!Object.hasOwn(to,e.key))return;
            e.preventDefault();
            const next=this.cards[to[e.key]]?.button;
            if(next&&!next.disabled){next.focus();next.scrollIntoView?.({block:'nearest',inline:'nearest'});}
          };
        }
      }
      this.sampleButtons=(run.seeds||[]).map((seed,j)=>{
        const b=node('button');
        b.onclick=()=>{this.sample=j;this.draw();};
        return b;
      });
      $('samples').replaceChildren(...this.sampleButtons);
      this.draw();
    }
    verify(i,sample){
      if(this.blind||!this.run.verify(i,sample))return;
      this.clearImport();
      for(const j of this.run.queue)this.cards[this.run.cellOf(j)].painted=false;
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
        run.step(8,(s,index)=>{
          if(run.seeds)return;
          const card=this.cards[index];
          preview(card.canvas,s);card.painted=true;
        },{onlyB:true});
        if(i!==run.activeIndex)this.draw();
        else if(performance.now()>=nextProgress){
          nextProgress=performance.now()+100;
          const task=run.verifying?run.checks[i]:run.batch[i];
          if(run.seeds)this.cards[run.cellOf(i)].check.textContent='第 '+task.step+unit(run);
          else this.cards[i].stamp.textContent='第 '+task.step+unit(run);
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
    rangeText(x){
      return this.run.id==='rd'?Number((x*100).toPrecision(4))+' 个百分点':this.fmt(x);
    }
    groupText(c){
      return !c.count?'有效 0 / 5，暂无读数':
        '中位数 '+this.fmt(c.median)+' · 范围 '+this.fmt(c.min)+' – '+this.fmt(c.max)+
        ' · 极差 '+this.rangeText(c.range)+' · 有效 '+c.count+' / 5';
    }
    drawGroups(cells){
      const run=this.run;
      const visible=cells.filter(c=>c.count);
      const lo=Math.min(...visible.map(c=>c.min)),hi=Math.max(...visible.map(c=>c.max));
      const position=v=>(hi===lo?50:100*(v-lo)/(hi-lo))+'%';
      this.cards.forEach(({button,stamp,line,bar,bounds,check,label},i)=>{
        const selected=this.selected===i;
        button.setAttribute('aria-pressed',String(selected));
        if(this.blind){
          button.dataset.state='blind';
          stamp.textContent=selected?'已选':'？';line.textContent='第 '+(i+1)+' 格';
          bar.hidden=true;
          button.title=label+' · '+line.textContent+' · '+stamp.textContent;
        }else{
          const c=cells[i],samples=run.samples(i),results=run.samples(i,true);
          const failed=samples.filter(r=>r.status==='failed').length;
          const mismatch=results.some(r=>r?.status==='mismatch'),bad=run.imported&&results.some(r=>r?.status==='failed');
          const matched=results.filter(r=>r?.status==='match').length;
          const active=run.running&&run.cellOf(run.activeIndex)===i;
          const state=mismatch?'mismatch':bad?'failed':active?'running':matched===5?'match':c.complete?'done':'partial';
          button.dataset.state=state;button.dataset.tone=c.tone;
          stamp.textContent='第 '+(i+1)+' 格 · '+tones[c.tone]+' · '+c.count+'/5';
          line.textContent=c.count?this.fmt(c.median):'—';
          bounds.textContent=c.count?this.fmt(c.min)+' – '+this.fmt(c.max):'暂无有效值';
          check.textContent=mismatch?'不一致':bad?'核对失败':active?(run.verifying?'核对中':'采样中'):
            run.imported?(matched?'一致 '+matched+'/'+c.count:c.count?'待核对':'已跳过'):
            failed?'失败 '+failed:c.complete?'极差 '+this.rangeText(c.range):run.running?'待采样':'已停止';
          bar.hidden=!c.count;
          if(c.count){
            bar.style.setProperty('--min',position(c.min));bar.style.setProperty('--max',position(c.max));
            bar.style.setProperty('--mid',position(c.median));
          }
          button.title='第 '+(i+1)+' 格 · '+label+(run.imported?' · 文件原值 · ':' · ')+this.groupText(c)+' · '+tones[c.tone]+' · '+check.textContent;
        }
        button.setAttribute('aria-label',button.title);
      });
    }
    draw(){
      const run=this.run,done=doneCount(run);
      const cells=run.seeds&&!this.blind?run.statistics():[];
      const stats=this.blind?null:run.distribution(run.seeds?cells:undefined);
      const failed=run.batch.filter(x=>x.status==='failed').length;
      const phase=run.imported?'文件记录':run.running?'正在计算':run.cursor<run.total?'已停止':'已结束';
      $('state').textContent=this.blind?'等待预测':run.imported&&run.running?'正在核对　'+run.cursor+' / '+run.queue.length:
        phase+'　'+done+' / '+run.total+(failed?'　失败 '+failed:'');
      $('start').textContent=run.imported?'按配方新跑一轮':run.seeds?'按原种子再跑':'再跑一轮';
      $('start').disabled=run.running||this.blind;
      $('stop').disabled=!run.running||this.blind;
      $('image').disabled=!done||this.blind;
      $('csv').disabled=$('json').disabled=this.blind;
      $('repeat').hidden=!run.canRepeat||this.blind;
      $('legend').hidden=!run.seeds||this.blind;
      $('scale').textContent=cells.length?(run.imported?'按文件原值着色。':'')+
        (cells.some(c=>c.tone==='equal')?'完整格极差相同，标为等幅。':'仅比较本图满 5 次的格子。'):'';
      $('brief').hidden=!this.blind;
      $('brief').textContent=this.blind?question(this.goal,run.metric)+' 选一格，再到图下锁定预测。':'';
      const ready=cells.length&&cells.every(c=>c.complete);
      $('leaders').hidden=!ready;
      if(ready){
        const stable=run.leaders('stable'),high=run.leaders('median');
        $('leaders').textContent=(run.imported?'文件 · ':'')+'最稳　第 '+stable.best.join('、')+' 格（极差 '+
          this.rangeText(stable.value)+'）　中位数最高　第 '+high.best.join('、')+' 格（'+this.fmt(high.value)+'）';
      }else $('leaders').textContent='';
      $('lock').textContent=run.imported?'锁定并核对':'锁定并运行';
      $('tip').textContent=run.seeds?
        '极差 = 最大值 − 最小值。按完整格的极差从小到大等宽分三档，未满 5 次只展示已有读数。最稳只说明这 5 个种子下的读数差异最小。'+
        (run.imported?'地图显示文件原值，选格可对照本机复算。':'点格子再选种子，可带回一次实验。')+
        ' JSON 保存当前轮，CSV 保存本页各轮。':
        run.imported?'点格子查看配方条件。只核对已完成的样本，文件原值与复算分开显示。新跑一轮会计算全部 15 格。':
        '点已完成的样本回到实验。JSON 只保存当前一轮，CSV 包含本页全部轮次。'+
        (run.id==='snow'?'增减供给从第 61 步开始。':run.id==='rd'?'沿用当前 B 的方向与配色。':
          run.id==='network-bridge'?'每列按较小端点、较大端点排序删边。打开样本可比较 A 原图与 B 删边结果。':
          run.id==='prime-spiral'?'各格统计该余数下的质数个数。各同余类的整数总数可能不同，换种子不影响结果。':'');
      if(run.seeds)this.drawGroups(cells);
      else run.batch.forEach((r,i)=>{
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
      $('summary').textContent=this.blind?'预测中 · 读数已遮住':stats?(run.imported?'文件':'本轮')+
        (run.seeds?'完整格中位数　':'分布　')+this.fmt(stats.lo)+' — '+this.fmt(stats.hi):
        run.seeds?'等待首格满 5 次':'暂无已完成样本';
      if(stats)stats.bins.forEach((n,j)=>{
        const b=node('i',n||'');b.style.height=4+22*n/Math.max(...stats.bins)+'px';
        const at=i=>this.fmt(stats.lo+i*(stats.hi-stats.lo)/8);
        b.title=at(j)+' — '+at(j+1)+' · '+n+(run.seeds?' 个完整格':' 个样本');
        hist.append(b);
      });
      $('compare').hidden=!(run.imported||run.seeds);
      if(!$('compare').hidden)this.compare(done,cells);
    }
    drawSamples(c){
      const run=this.run,i=this.selected,local=run.imported&&run.statistics(true)[i];
      $('cell').textContent='第 '+(i+1)+' 格 · '+(run.imported?'文件 · ':'')+this.groupText(c)+
        (run.imported?'　｜　本机 · '+this.groupText(local):'');
      this.sampleButtons.forEach((button,j)=>{
        const index=i*run.repeats+j,r=run.batch[index],check=run.checks[index];
        const value=r.status==='done'?this.fmt(r.value):states[r.status];
        const label='种子 '+r.seed+' · '+(run.imported?'文件 ':'')+value+(check?' · '+checks[check.status]:'');
        if(button.textContent!==label)button.textContent=label;
        button.dataset.state=check?.status||r.status;
        button.setAttribute('aria-pressed',String(j===this.sample));
      });
    }
    compare(done,cells){
      const run=this.run,i=this.selected,r=i==null?null:run.batch[this.index],check=run.checks[this.index];
      const complete=r?.status==='done';
      $('all').hidden=$('one').hidden=this.blind||!run.imported;
      $('open').hidden=this.blind;
      $('lock').hidden=$('skip').hidden=!this.blind;
      $('lock').disabled=i==null;
      $('all').disabled=run.running||!done;
      $('one').disabled=run.running||!(run.seeds?cells[i]?.count:complete);
      $('sample-check').hidden=!run.seeds||this.blind||!run.imported;
      $('sample-check').disabled=run.running||!complete;
      $('samples').hidden=$('cell').hidden=this.blind||!run.seeds;
      if(!$('samples').hidden)this.drawSamples(cells[i]);
      else $('cell').textContent='';
      $('open').disabled=!complete;
      const count=status=>run.checks.filter(c=>c.status===status).length;
      const matches=count('match'),diff=count('mismatch'),failed=count('failed');
      $('find').hidden=!(diff||failed);
      $('compare').dataset.alert=String(!!(diff||failed));
      $('result').textContent=this.blind?question(this.goal,run.metric):run.imported?
        '一致 '+matches+' · 不一致 '+diff+' · 核对失败 '+failed+' · 待核对 '+(done-matches-diff-failed)+' · 跳过 '+(run.total-done):
        '选择种子复现一次运行';
      const condition=r?'第 '+(i+1)+' 格 · '+this.cards[i].label+(run.id==='l-system'?'':' · 第 '+r.target+unit(run))+
        (r.seed===''?'':' · 种子 '+r.seed):'';
      let detail;
      if(this.blind)detail=r?condition:'点选一格，再锁定预测。按本机的'+goals[this.goal]+'判定，并列均可。';
      else if(!complete)detail=condition+'。'+(r.status==='running'&&run.imported?'保存时计算中':states[r.status])+'，已算 '+r.step+unit(run)+'。'+r.error;
      else{
        detail=condition+(run.imported?'。文件原值 ':'。本次读数 ')+r.value;
        if(run.imported)detail+=' · '+(check?checks[check.status]:'待核对');
        if(check?.value!=null)detail+=' · 本机 '+check.value+' · 差值 '+(check.value-r.value);
        if(check?.error)detail+=' · '+check.error;
      }
      if($('detail').textContent!==detail)$('detail').textContent=detail;
      let verdict='';
      if(this.prediction!=null){
        const outcome=run.leaders(this.goal,true);
        if(outcome){
          const {value,best}=outcome;
          verdict='预测第 '+(this.prediction+1)+' 格，'+(best.includes(this.prediction+1)?'猜中了！':'再看一下邻格。')+
            '本机'+goals[this.goal]+' '+(this.goal==='stable'?this.rangeText(value):this.fmt(value))+'，第 '+best.join('、')+' 格。';
        }else verdict=run.running?'预测已锁定，正在计算全部样本。':run.imported?
          '复算尚未全部成功。点「核对全部」后再判定。':'采样尚未全部成功，本轮不判分。';
      }
      $('verdict').textContent=verdict;
    }
    picture(){
      if(this.blind)return;
      const run=this.run,out=node('canvas');out.width=1920;out.height=1080;
      const g=out.getContext('2d');
      g.fillStyle='#0c141b';g.fillRect(0,0,1920,1080);
      const text=(v,x,y,size=27,color='#deedf4')=>{
        g.textAlign=x===55?'left':'center';g.font='500 '+size+'px sans-serif';g.fillStyle=color;
        g.fillText(v,x,y,x===55?1800:x===125?205:294);
      };
      text('秩序与混沌    /    '+run.spec.name+'    /    参数地图'+
        (run.seeds?'    /    5 种子 · 中位数与极差'+(run.imported?'（文件原值）':''):''),55,72,38);
      text($('info').textContent,55,129,28,CA.plots.inks[1]);
      const pos=i=>398+328*i;
      const cells=run.seeds&&run.statistics();
      run.axis.forEach((x,i)=>text(run.id==='network-bridge'?CA.network.names[x]:CA.formatParameter(x,run.spec),pos(i),190));
      run.rows.forEach((r,i)=>text(r.label,125,330+256*i,21));
      this.cards.forEach(({canvas,line,stamp,painted,bounds,check},i)=>{
        const x=pos(i%5),y=208+256*Math.floor(i/5);
        if(cells){
          const c=cells[i],ink=toneColors[c.tone];
          g.fillStyle=ink+'18';g.fillRect(x-155,y,310,232);
          g.fillStyle=ink;g.fillRect(x-155,y,310,5);
          text(stamp.textContent,x,y+42,23,ink);
          text(line.textContent,x,y+98,42);
          text(bounds.textContent,x,y+139,22);
          text(c.count?'极差 '+this.rangeText(c.range):'—',x,y+177,22,ink);
          if(run.imported||!c.complete)text(check.textContent,x,y+211,20);
          return;
        }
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
      const a=node('a');a.download=run.id+(run.seeds?'-stability':'-scan')+'.png';a.href=out.toDataURL();a.click();
    }
  }
  CA.ScanPanel=ScanPanel;
})(window.CA=window.CA||{});
