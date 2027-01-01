/** 读数核算只接收已经展示的实验。禁止推进游标、追到重算目标或遍历缓存尾部。 */
(function(CA){
  'use strict';
  function sand(study,side){
    const series=study.frames[side],initial=series[0].initial,rows=[];
    let opening=initial,added=0,lost=0,balanced=true;
    for(let step=0;step<=study.t;step++){
      const f=series[step],{stepAdded,stepLost,total}=f;
      added+=stepAdded;lost+=stepLost;
      const difference=opening+stepAdded-total-stepLost;
      const residual=initial+added-total-lost;
      const ok=(step>0||stepAdded===0&&stepLost===0)&&difference===0&&residual===0&&
        added===f.added&&lost===f.lost&&initial===f.initial;
      rows.push({step,opening,stepAdded,stepLost,total,added,lost,difference,residual,ok});
      balanced&&=ok;
      opening=total;
    }
    return {initial,added,lost,total:opening,balanced,rows};
  }

  function fire(study,side){
    const {phase,order}=study.history.current[side],count=phase.length;
    const {slots}=CA.fireBeats;
    const rows=Array.from({length:slots},(_,i)=>({index:i,count:0,x:0,y:0}));
    for(const p of phase){
      // 分组与相位图相同。向量用每只萤火虫的实际相位，不用格子中心代替。
      const row=rows[Math.floor(p*slots)],angle=p*2*Math.PI;
      row.count++;row.x+=Math.cos(angle);row.y+=Math.sin(angle);
    }
    let x=0,y=0;
    for(const row of rows){x+=row.x;y+=row.y;}
    const length=Math.hypot(x,y),value=length/count;
    return {rows,x,y,length,count,value,order,error:Math.abs(value-order)};
  }

  function walk(study){
    const {dimension:d}=study.config,t=study.t,base=BigInt(2*d);
    const {exact}=CA.randomWalk,reference=exact(d,t),rows=[];
    // 把 n 步路径按首次回返的时刻 i 划分。后缀可选闭路，或任意方向序列。
    let home=t===0?1n:0n,returned=0n,earlier=0n;
    for(let i=2;i<=t;i+=2){
      const first=exact(d,i).first,suffix=exact(d,t-i).home,all=base**BigInt(t-i);
      const here=first*suffix,ever=first*all;
      rows.push({step:i,first,suffix,all,here,ever});
      if(i<t)earlier+=here;
      home+=here;returned+=ever;
    }
    const total=base**BigInt(t),first=t===0?0n:reference.home-earlier;
    const balanced=total===reference.total&&home===reference.home&&first===reference.first&&returned===reference.returned;
    return {rows,total,home,first,returned,earlier,balanced};
  }
  CA.readouts={sand,fire,walk};
})(window.CA);
