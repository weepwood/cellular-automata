/** 环路上的离散跟车规则，车辆始终按初始编号排列。每步先决定所有速度再同步移动。 */
(function(CA){
  'use strict';
  const N=201,L=180,tau=2*Math.PI,prob={calm:0,city:.12,rain:.32};
  const labels={calm:'无随机刹车',city:'日常',rain:'雨天'};
  const gap=(x,i)=>(x[(i+1)%x.length]-x[i]+L)%L-1;
  function nearest(x,u,v){
    const a=(Math.atan2(v-100,u-100)/tau+1.25)%1*L;
    let id=0,best=Infinity;
    for(let j=0;j<x.length;j++){
      const d=Math.abs(x[j]-a),m=Math.min(d,L-d);
      if(m<best){id=j;best=m;}
    }
    return id;
  }
  function frame(x,speed,seed,history,brake){
    let stopped=0,total=0;
    const row=new Uint8Array(L);
    for(let i=0;i<x.length;i++){
      row[x[i]]=speed[i]+1;
      if(!speed[i])stopped++;
      total+=speed[i];
    }
    return {x,speed,seed,brake,stopped,mean:total/x.length,flow:total/L,rows:[row,...history.slice(0,89)]};
  }
  function init(c,count){
    const x=Uint16Array.from({length:count},(_,i)=>Math.floor(i*L/count));
    const speed=Uint8Array.from(x,(_,i)=>Math.min(5,gap(x,i)));
    return frame(x,speed,c.seed,[],new Uint8Array(count));
  }
  function next(f,count,c,t,side,events){
    let seed=f.seed;
    const x=f.x.slice(),speed=f.speed.slice(),brake=f.brake.slice();
    for(const e of events)brake[nearest(x,e.x,e.y)]=3;
    for(let i=0;i<count;i++){
      const candidate=Math.min(5,speed[i]+1,gap(f.x,i));
      seed=CA.fieldRandom(seed);
      speed[i]=brake[i]?0:Math.max(0,candidate-Number(seed/4294967296<prob[c.start]));
      if(brake[i])brake[i]--;
      x[i]=(x[i]+speed[i])%L;
    }
    return frame(x,speed,seed,f.rows,brake);
  }
  CA.models.set('traffic',{
    field:true,name:'环路堵车',title:'车都向前开，堵车波为何会后退？',label:'车辆数',
    size:N,span:200,limit:600,min:8,max:100,step:1,a:22,b:60,init,next,nearest,gap,length:L,
    defaults:{a:22,seed:42,start:'city',events:[]},
    starts:['city','rain','calm'],labels,
    presets:[['畅通',16],['临界',30],['拥挤',60],['高密度',95]],
    layers:['夜间环路','时空环','车距'],action:'刹车',hint:'点环路 · 两侧最近的车停 3 步',
    valid:(x,y)=>x>=0&&x<N&&y>=0&&y<N,
    validate:c=>CA.checkLab(Object.hasOwn(labels,c.start)&&typeof c.start==='string'),
    metric:'平均车速',measure:f=>({value:f.mean,flow:f.flow,stopped:f.stopped}),
    summary:f=>'均速 '+f.mean.toFixed(2)+'　停车 '+f.stopped+'　流量 '+f.flow.toFixed(2),
    probe(f,i){
      const j=nearest(f.x,i%N,i/N|0);
      return '#'+(j+1)+'　速度 '+f.speed[j]+'　前方空格 '+gap(f.x,j);
    },
    describe:c=>'180 格单车道 · '+labels[c.start],
    help:'顺时针行驶，每步加速 1 格，最高 5 格，受前方空格数限制，再随机减速 1 格。日常概率 12%，雨天 32%，无随机刹车为 0%。车流量是本步全车位移之和除以 180。点刹车后选一个方位，两侧最近的车各停 3 步。时空环从外圈向内回看 90 步，暖色表示慢车。车距层中红色表示贴近前车。'
  });
})(window.CA=window.CA||{});
