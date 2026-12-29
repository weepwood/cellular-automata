/** 开放边界的沙堆。每一步执行 12 轮同步倾倒，记录经过每格的累计通量。 */
(function(CA){
  'use strict';
  const N=101,L=N*N,m=N>>1;
  function init(c,p){
    const h=new Uint32Array(L),flow=new Uint32Array(L);
    let seed=c.seed,total=0;
    for(let i=0;i<L;i++){
      h[i]=c.start==='rough'?(seed=CA.fieldRandom(seed))>>>30:c.start==='flat'?2:0;
      total+=h[i];
    }
    const center=m*N+m+p;
    h[center]+=24000;
    return {h,flow,center,total:total+24000,lost:0,topples:0,busy:0,activity:new Uint16Array(L)};
  }
  const tmp=new Uint32Array(L);
  function next(f,p,c,t,side,events){
    const {center}=f,flow=f.flow.slice(),activity=new Uint16Array(L);
    let h=f.h.slice(),out=tmp,topples=0,lost=0,busy=0;
    for(const e of events)h[e.y*N+e.x]++;
    for(let j=0;j<12;j++){
      let active=0;
      out.fill(0);
      for(let i=0;i<L;i++){
        const v=h[i],n=v>>>2;out[i]+=v&3;
        if(!n)continue;
        active+=n;flow[i]+=n;activity[i]+=n;
        if(i>=N)out[i-N]+=n;else lost+=n;
        if(i<L-N)out[i+N]+=n;else lost+=n;
        if(i%N)out[i-1]+=n;else lost+=n;
        if(i%N!==N-1)out[i+1]+=n;else lost+=n;
      }
      if(!active)break;
      topples+=active;
      const old=h;h=out;out=old;
    }
    // 提前稳定时必须脱离复用缓冲区。
    if(h===tmp)h=h.slice();
    for(const n of activity)if(n)busy++;
    return {h,flow,center,activity,topples,busy,total:f.total+events.length-lost,lost:f.lost+lost};
  }
  CA.models.set('sand',{
    field:true,name:'沙堆崩落',title:'一粒沙能引发多大的连锁反应？',label:'落点横移',
    size:N,span:109,limit:360,min:-44,max:44,step:1,a:0,b:26,init,next,
    valid:(x,y)=>x>=0&&x<N&&y>=0&&y<N,
    defaults:{a:0,start:'flat',seed:42,events:[]},
    starts:['flat','rough','empty'],action:'加一粒',hint:'点击一格投一粒沙 · 两侧同步',
    presets:[['左岸',-36],['中心',0],['偏置',26],['近边界',42]],
    validate:c=>CA.checkLab(['flat','rough','empty'].includes(c.start)),
    layers:['沙纹','崩落波','累计通量'],metric:'本步倾倒',
    measure:f=>({value:f.topples,lost:f.lost,total:f.total,busy:f.busy}),
    summary:f=>'倾倒 '+f.topples+'　场内 '+f.total+'　流失 '+f.lost,
    probe:(f,i)=>'沙粒 '+f.h[i]+'　本步倾倒 '+f.activity[i]+'　累计 '+f.flow[i],
    describe:c=>'24,000 粒 · '+({flat:'平底',empty:'空底',rough:'随机底'}[c.start]),
    help:'在 101 × 101 方格上投下 24,000 粒沙，比较不同落点。每凑齐 4 粒，向四邻各给 1 粒，流出边界的沙不再回到场中。每步执行 12 轮并行倾倒。沙纹层按当前高度着色，崩落波显示本步活动，累计通量显示每格历次倾倒之和。在有 3 粒的格子上试加一粒。'
  });
})(window.CA=window.CA||{});
