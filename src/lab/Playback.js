/** 区间只影响播放游标。模型、配方、单步和手动回看始终保留完整时间轴。 */
(function(CA){
  'use strict';
  class Interval {
    constructor(){this.clear();}
    clear(){this.start=this.end=null;}
    get active(){return this.end!==null;}
    mark(t){
      if(this.active||t===this.start)this.clear();
      else if(this.start===null)this.start=t;
      else [this.start,this.end]=[Math.min(t,this.start),Math.max(t,this.start)];
    }
    play(t,limit){
      if(this.active&&(t<this.start||t>=this.end))return this.start;
      return t===limit?0:t;
    }
    next(t,limit,playing){
      if(playing&&this.active&&(t>=this.end||t<this.start))return this.start;
      return Math.min(limit,t+1);
    }
  }
  const $=id=>document.getElementById('lab-'+id);
  class Playback extends Interval{
    constructor(lab){
      super();
      this.lab=lab;
      $('loop').onclick=()=>{
        lab.app.pause();lab.target=null;
        this.mark(lab.study.t);
        lab.draw();
      };
      $('loop-clear').onclick=()=>{this.clear();lab.draw();$('loop').focus();};
    }
    draw(s){
      const loop=$('loop'),pending=this.start!==null;
      loop.textContent=this.active?this.start+' – '+this.end+' ↻':pending?'终点 · 已选 '+this.start:'区间循环';
      loop.title=this.active?'点击取消区间循环':pending?'拖动时间轴，再点此处标记另一端。重复同一步取消。':'点击标记起点，拖动时间轴，再点一次标记终点';
      loop.setAttribute('aria-pressed',String(this.active));
      $('loop-clear').hidden=!pending||this.active;
      const rail=$('rail');
      for(const [key,n] of [['played',s.t],['left',this.start],['right',this.end??this.start]])
        rail.style.setProperty('--'+key,100*n/Math.max(1,s.spec.limit)+'%');
      rail.classList.toggle('marked',pending);
      const unit=s.id==='network-bridge'?' 次编辑':s.id==='l-system'?' 代':s.id==='prime-spiral'?' 圈':' 步';
      $('clock').setAttribute('aria-valuetext','第 '+s.t+unit+'，共 '+s.spec.limit+unit);
    }
  }
  Object.assign(CA,{Playback,Interval});
})(window.CA=window.CA||{});
