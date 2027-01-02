/** 大场只存稀疏检查点。中间步可用同一配方重算，曲线只存标量。 */
(function(CA){
  'use strict';
  const {labInteger:int,checkLab:check}=CA;
  function validate(c,spec){
    check(int(c.seed,0,4294967295)&&CA.labRange(c.a,spec));
    if(spec.validateEvents)return spec.validateEvents(c.events);
    check(Array.isArray(c.events)&&c.events.length<=96);
    let at=-1;
    for(const e of c.events){
      check(e&&(Object.keys(e).length===3||spec.styles&&Object.keys(e).length===4&&int(e.r,1,5))&&int(e.at,0,spec.limit-1)&&e.at>=at&&
        int(e.x,0,spec.size-1)&&int(e.y,0,spec.size-1)&&spec.valid(e.x,e.y));
      at=e.at;
    }
  }
  const random=state=>(Math.imul(state,1664525)+1013904223)>>>0;
  class History {
    constructor(study) {
      this.study=study;
      const {spec,config:c}=study;
      this.current=study.params.map((p,i)=>spec.init(c,p,i));
      this.marks=new Map([[0,this.current]]);
      this.points=[[],[]];
      this.index=0;
      this.record();
    }
    record(){
      for(let i=0;i<2;i++)this.points[i][this.index]=this.study.spec.measure(this.current[i]);
    }
    // 从当前位置分叉。画笔直接修改当前帧时，连同恰好落在此处的检查点一起替换。
    truncate(current=this.current){
      for(const t of this.marks.keys())if(t>this.index)this.marks.delete(t);
      for(const series of this.points)series.length=this.index+1;
      if(current!==this.current){
        this.current=current;
        if(this.marks.has(this.index))this.marks.set(this.index,current);
        this.record();
      }
    }
    seek(target,budget,onlyB=false){
      const s=this.study,until=budget===Infinity?Infinity:performance.now()+budget;
      // 地图只向前取 B 侧读数和缩略图。若随后要求完整双侧，须从完整检查点重算。
      if(!onlyB&&this.current[0]===null){
        this.current=this.marks.get(0);this.index=0;
      }
      // 只回到游标以前的检查点。已有后续数据在修改配方时随旧实例一起释放。
      let best=this.index<=target?this.index:0;
      for(const t of this.marks.keys())if(t<=target&&t>best)best=t;
      if(best!==this.index){this.current=this.marks.get(best);this.index=best;}
      while(this.index<target){
        const t=this.index+1;
        const at=s.spec.editAtCursor?t:t-1;
        const events=s.config.events.filter(e=>e.at===at);
        if(onlyB){
          const frame=s.spec.next(this.current[1],s.params[1],s.config,t,1,events);
          this.current=[null,frame];
          this.points[1][t]=s.spec.measure(frame);
        }else{
          this.current=this.current.map((f,i)=>s.spec.next(f,s.params[i],s.config,t,i,events));
        }
        this.index=t;
        if(!onlyB){
          if(t%16===0)this.marks.set(t,this.current);
          this.record();
        }
        if(budget!==Infinity&&performance.now()>=until)break;
      }
      s.t=this.index;
      return s.t===target;
    }
  }
  Object.assign(CA,{FieldHistory:History,fieldValidate:validate,fieldRandom:random});
})(window.CA=window.CA||{});
