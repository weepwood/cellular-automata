/** 从已显示帧向前追溯。精算只在打开核算层时运行，不向实验历史写入对照值。 */
(function(CA){
  'use strict';
  const {rk4,lorenz,distance,energy,secondAngle}=CA.chaos;
  function history(frame){
    const path=[];
    for(let f=frame;f;f=f.prev)path.push(f);
    return path.reverse();
  }

  // 与原方程的四个 RK 阶段同步推进 dξ/dt = J(q)ξ。每 0.1 只归一化切向量，
  // 不重置实际近邻轨道，否则会改变首次越阈时刻。
  function tangent(q,rho,out=[]){
    const x=q[0],y=q[1],z=q[2],a=q[3],b=q[4],c=q[5];
    lorenz(q,rho,out);
    out[3]=10*(b-a);out[4]=(rho-z)*a-b-x*c;out[5]=y*a+x*b-8*c/3;
    return out;
  }
  function advance(q,rho,n,field=lorenz){
    return rk4(q,.1/n,field,rho,n);
  }
  const controls=[new WeakMap(),new WeakMap()];
  function lorenzEvidence(study,side,identical=false){
    const end=study.history.current[side],start=study.t-end.elapsed;
    const rho=study.params[side],cache=controls[Number(identical)],rows=[];
    let first=null,fineFirst=null;
    for(const f of history(end)){
      const step=start+f.elapsed;
      let row=cache.get(f);
      if(!row){
        const prev=rows.at(-1),q=f.q;
        // 两个步长分别从同一对初值独立演化，绝不每帧从粗轨道重启细轨道。
        const twin=identical?(prev?advance(prev.twin,rho,20):q.slice()):f.twin;
        const fine=prev?advance(prev.fine,rho,40):q.slice();
        const fineTwin=prev?advance(prev.fineTwin,rho,40):twin.slice();
        let unit=[1,0,0],sum=0;
        if(prev){
          const vector=advance([...prev.q,...prev.unit],rho,20,tangent).slice(3);
          const norm=Math.hypot(...vector);
          unit=vector.map(x=>x/norm);
          sum=prev.sum+Math.log(norm);
        }
        row={step,q,twin,fine,fineTwin,unit,sum,lambda:f.elapsed?sum/(f.elapsed/10):null,
          distance:distance(q,twin),fineDistance:distance(fine,fineTwin),error:distance(q,fine)};
        cache.set(f,row);
      }
      rows.push(row);
      if(row.distance>1)first??=step;
      if(row.fineDistance>1)fineFirst??=step;
    }
    return {start,rho,first,fineFirst,rows};
  }

  function pendulumEvidence(study,side){
    const paths=study.history.current.map(history);
    let first=null,segment=0,work=0,peak=0;
    const rows=paths[side].map((f,step)=>{
      const tip=f.path.at(-1).slice(2),other=paths[1-side][step].path.at(-1).slice(2);
      const separation=distance(tip,other),value=energy(f.q),drift=value-f.base;
      if(separation>.5)first??=step;
      let added=0;
      if(f.kick){
        segment=step;
        added=energy(f.kick)-energy(f.prev.q);
        work+=added;
        peak=0;
      }
      peak=Math.max(peak,Math.abs(drift));
      return {step,q:f.q,tip,other,distance:separation,energy:value,base:f.base,drift,
        kick:f.kick,segment,added,work,peak};
    });
    return {first,rows};
  }

  // 只送指定侧最近 8 秒。第 t 帧收下的末点编号为 4t，事件 at=t 要到下一帧才生效。
  function pendulumTrace(study,side){
    if(study?.id!=='pendulum'||!study.t)return null;
    const points=[],pushes=[];
    for(let f=study.history.current[side];f&&points.length<801;f=f.prev){
      for(let j=f.path.length-1;j>=0&&points.length<801;j--)points.push(f.path[j].slice(2));
    }
    for(const e of study.config.events){
      if(e.at>=study.t)break;
      const {at,x,y}=e;
      if(pushes.at(-1)?.at===at)pushes.pop();
      pushes.push({at,x,y});
    }
    return {points:points.reverse(),angle:study.params[side],end:study.t*4/100,side,
      step:study.t,second:secondAngle[study.config.start],pushes};
  }
  CA.chaos.pendulumTrace=pendulumTrace;
  Object.assign(CA.readouts,{lorenz:lorenzEvidence,pendulum:pendulumEvidence});
})(window.CA);
