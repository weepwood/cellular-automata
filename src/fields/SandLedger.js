/** 账本与雪崩时间轴只读模型已有的标量，不预演、推进或保存额外场快照。 */
(function(CA){
  'use strict';
  const $=name=>document.getElementById('sand-'+name);
  function node(parent,tag,cls,text=''){
    const el=document.createElement(tag);
    el.className=cls;el.textContent=text;
    parent.append(el);
    return el;
  }
  function row(side,lab){
    const name=side?'B':'A',root=node($('rows'),'div','sand-row');
    root.dataset.side=name;
    node(root,'strong','sand-side',name);
    const equation=node(root,'div','sand-equation');
    const numbers=['初始量','累计投入','当前存量','累计流失'].map((label,i)=>{
      if(i)node(equation,'span','sand-sign',i===2?'=':'+');
      const cell=node(equation,'div','sand-term');
      node(cell,'span','',label);
      return node(cell,'b','');
    });
    const bar=node(equation,'div','sand-bar');
    bar.setAttribute('aria-hidden','true');
    const retained=node(bar,'i','');
    const detail=node(root,'div','sand-detail');
    const scale=node(detail,'span',''),escape=node(detail,'span','sand-loss');
    const timeline=node(root,'div','sand-timeline');
    const first=node(timeline,'button','sand-first');
    const rail=node(timeline,'div','sand-rail');
    rail.setAttribute('role','group');
    const ticks=node(rail,'div','sand-ticks'),marks=node(rail,'div','sand-marks');
    ticks.setAttribute('aria-hidden','true');
    const pos=n=>100*n/lab.study.spec.limit+'%';
    let last,tickKey,signature,firstLoss;
    function jump(t){
      lab.fields.v.pick=null;
      lab.note='';
      lab.seek(t);
    }
    first.onclick=()=>{if(firstLoss>0)jump(firstLoss);};
    function updateMarks(s,frames){
      // 重播缓存可以比游标长。首失、峰值、投沙标记与逐步账目只取相同的已走区间。
      if(last===frames[s.t])return;
      last=frames[s.t];
      const series=frames.slice(0,s.t+1),steps=[];
      for(let t=1;t<=s.t;t++)if(series[t].stepAdded)steps.push(t);
      if(tickKey!==steps.join(',')){
        tickKey=steps.join(',');
        ticks.replaceChildren();
        const deposits=steps.length?'，投沙生效步数 '+steps.join('、'):'';
        rail.setAttribute('aria-label',name+' 侧雪崩时间轴，点击峰值步数定位'+deposits);
        for(const t of steps){
          node(ticks,'i','').style.left=pos(t);
        }
      }
      firstLoss=series.findIndex(f=>f.stepLost>0);
      first.disabled=firstLoss<0;
      first.textContent=firstLoss>0?'首失 '+firstLoss:'未流失';
      first.title=name+' 侧'+(firstLoss>0?'首次流失 · 第 '+firstLoss+' 步 · 流失 '+series[firstLoss].stepLost+' 粒':'截至当前步没有流失');
      first.setAttribute('aria-label',first.title);
      const peaks=s.spec.peaks(series);
      const key=peaks.map(t=>[t,series[t].value,series[t].stepLost].join('/')).join(',');
      if(key===signature)return;
      signature=key;
      const focused=[...marks.children].find(b=>b===document.activeElement)?.dataset.step;
      marks.replaceChildren();
      if(!peaks.length)node(marks,'small','','尚无峰值');
      for(const t of peaks){
        const point=series[t],button=node(marks,'button','sand-peak',String(t));
        button.dataset.step=String(t);
        button.style.left=pos(t);
        button.title=name+' 侧大雪崩 · 第 '+t+' 步 · 倾倒 '+point.value+' 次 · 流失 '+point.stepLost+' 粒';
        button.setAttribute('aria-label',button.title);
        button.onclick=()=>jump(t);
        if(focused===String(t))button.focus({preventScroll:true});
      }
    }
    return s=>{
      root.hidden=lab.visible!=='both'&&lab.visible!==name.toLowerCase();
      if(root.hidden)return;
      const series=s.frames[side],f=series[s.t];
      const terms=[f.initial,f.added,f.total,f.lost];
      numbers.forEach((el,i)=>el.textContent=String(terms[i]));
      retained.style.width=100*f.total/(f.initial+f.added)+'%';
      scale.textContent='倾倒 '+f.value+' 次';
      escape.textContent='本步流失 '+f.stepLost+' 粒';
      updateMarks(s,series);
      rail.style.setProperty('--cursor',pos(s.t));
      for(const b of marks.children){
        if(b.dataset.step)b.setAttribute('aria-current',String(Number(b.dataset.step)===s.t));
      }
    };
  }
  class SandLedger{
    constructor(lab){
      this.rows=[row(0,lab),row(1,lab)];
      $('toggle').onclick=()=>{
        this.expand(!!$('rows').hidden);
        if(!$('rows').hidden)lab.app.routes?.signal('ledger');
      };
      $('boundary').onclick=()=>lab.update({closed:!lab.study.config.closed});
      $('challenge').onclick=()=>lab.app.challenges.open('sand-loss');
    }
    expand(open){
      $('rows').hidden=!open;
      $('toggle').setAttribute('aria-expanded',String(open));
    }
    draw(s){
      $('step').textContent='第 '+s.t+' 步';
      $('boundary').textContent=(s.config.closed?'封闭':'开放')+'边界 ⇄';
      for(const draw of this.rows)draw(s);
    }
  }
  CA.SandLedger=SandLedger;
})(window.CA=window.CA||{});
