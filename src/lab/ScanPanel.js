(function(CA){
  'use strict';
  const $=key=>document.getElementById('scan-'+key);
  const node=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
  function preview(canvas,s){
    if(s.spec.field)CA.fieldSurface.draw(canvas,s,1,{zoom:1,x:0,y:0,layer:0});
    else if(s.spec.group)CA.flockScene.draw(canvas,s,1);
    else CA.plots.draw(canvas,s,1);
  }
  class ScanPanel{
    constructor(lab){
      this.lab=lab;
      $('start').onclick=()=>this.start();
      $('stop').onclick=()=>this.stop();
      $('csv').onclick=()=>CA.download(this.run.id+'-scan.csv',this.run.csv(),'text/csv;charset=utf-8');
      $('image').onclick=()=>this.picture();
    }
    open(){
      this.run=new CA.Scan(this.lab.study);
      this.start();
    }
    start(){
      const run=this.run;
      run.start();
      $('info').textContent='B · '+run.spec.label+'　/　第 '+run.target+' 步　/　'+run.metric;
      const grid=$('grid');
      grid.replaceChildren(node('span',run.spec.label),...run.axis.map(x=>node('span',CA.formatParameter(x,run.spec))));
      this.cards=[];
      for(const row of run.rows){
        grid.append(node('span',row.label));
        for(const x of run.axis){
          const r=run.batch[this.cards.length];
          const button=node('button'),canvas=node('canvas'),line=node('span');
          grid.append(button);button.append(canvas,line);this.cards.push({button,canvas,line});
          button.onclick=()=>{
            const {study,step}=CA.Study.read(r.recipe);
            this.lab.close();this.lab.install(study,step);this.lab.layout('both');
          };
          button.setAttribute('aria-label',row.label+'，'+run.spec.label+' '+CA.formatParameter(x,run.spec));
        }
      }
      // 计算让出主线程，但不必等待整屏合成。仅当一个样本结束时更新分布和整张表。
      let nextProgress=0;
      const tick=()=>{
        const i=run.cursor;
        run.step(10,(s,index)=>preview(this.cards[index].canvas,s));
        if(i!==run.cursor)this.draw();
        else if(performance.now()>=nextProgress){
          nextProgress=performance.now()+100;
          this.cards[i].line.textContent='第 '+run.batch[i].step+' 步';
        }
        if(run.running)this.timer=setTimeout(tick,0);
      };
      this.draw();this.timer=setTimeout(tick,0);
    }
    stop(){
      clearTimeout(this.timer);this.run.stop();this.draw();
    }
    fmt(x){
      return this.run.id==='rd'?(100*x).toFixed(1)+'%':Number(x.toPrecision(4)).toString();
    }
    draw(){
      const run=this.run,stats=run.distribution();
      const done=run.batch.filter(x=>x.status==='done').length;
      const failed=run.batch.filter(x=>x.status==='failed').length;
      $('state').textContent=(run.running?'正在计算':run.cursor<15?'已停止':'已结束')+'　'+done+' / 15'+(failed?'　失败 '+failed:'');
      $('start').textContent='再跑一轮';
      $('start').disabled=!run.records.length||run.running;
      $('stop').disabled=!run.running;
      $('image').disabled=!done;
      $('tip').textContent='点已完成的样本回到实验。CSV 包含本次打开后的全部轮次和配方，关闭前请导出。'+
        (run.id==='snow'?'增减供给从第 61 步开始。':run.id==='rd'?'沿用当前 B 的方向与配色。':'');
      run.batch.forEach((r,i)=>{
        const {button,line}=this.cards[i];
        const complete=r.status==='done';
        button.disabled=!complete;
        line.textContent=complete?this.fmt(r.value):({pending:'待计算',running:'第 '+r.step+' 步',failed:'失败',cancelled:'已停止'})[r.status];
        button.title=r.error||button.getAttribute('aria-label')+' · '+line.textContent;
        if(complete)button.style.setProperty('--val',(stats.hi===stats.lo?1:(r.value-stats.lo)/(stats.hi-stats.lo))*100+'%');
      });
      const hist=$('hist');
      hist.replaceChildren();
      $('summary').textContent=stats?'本轮分布　'+this.fmt(stats.lo)+' — '+this.fmt(stats.hi):'等待首个样本';
      if(stats)stats.bins.forEach((n,j)=>{
        const b=node('i',n||'');b.style.height=4+22*n/Math.max(...stats.bins)+'px';
        const at=i=>this.fmt(stats.lo+i*(stats.hi-stats.lo)/8);
        b.title=at(j)+' — '+at(j+1)+' · '+n+' 个样本';
        hist.append(b);
      });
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
      this.cards.forEach(({canvas,line},i)=>{
        const x=pos(i%5),y=208+256*Math.floor(i/5);
        if(run.batch[i].status==='done'){
          const ratio=Math.min(310/canvas.width,184/canvas.height);
          const w=canvas.width*ratio,h=canvas.height*ratio;
          g.drawImage(canvas,x-w/2,y+(184-h)/2,w,h);
        }
        text(line.textContent,x,y+220,26,CA.plots.inks[1]);
      });
      text($('summary').textContent+'      /      '+$('state').textContent,55,1032,25);
      const a=node('a');a.download=run.id+'-scan.png';a.href=out.toDataURL();a.click();
    }
  }
  CA.ScanPanel=ScanPanel;
})(window.CA=window.CA||{});
