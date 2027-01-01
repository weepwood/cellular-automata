/** 每步至多 12 轮同步倾倒。开放边界逐粒计损，封闭边界把越界份额留在原格。 */
(function(CA){
  'use strict';
  const N=101,L=N*N,m=N>>1,pile=24000;
  function init(c,p){
    const h=new Uint32Array(L),flow=new Uint32Array(L);
    let seed=c.seed,initial=pile;
    for(let i=0;i<L;i++){
      h[i]=c.start==='rough'?(seed=CA.fieldRandom(seed))>>>30:c.start==='flat'?2:0;
      initial+=h[i];
    }
    const center=m*N+m+p;
    h[center]+=pile;
    return {h,flow,center,initial,added:0,total:initial,lost:0,stepLost:0,stepAdded:0,
      topples:0,busy:0,activity:new Uint16Array(L)};
  }
  const tmp=new Uint32Array(L);
  function next(f,p,c,t,side,events){
    const {center,initial}=f,flow=f.flow.slice(),activity=new Uint16Array(L);
    let h=f.h.slice(),out=tmp,topples=0,stepLost=0;
    for(const e of events)h[e.y*N+e.x]++;
    for(let j=0;j<12;j++){
      let active=0;
      out.fill(0);
      for(let i=0;i<L;i++){
        const v=h[i],n=v>>>2;out[i]+=v&3;
        if(!n)continue;
        active+=n;flow[i]+=n;activity[i]+=n;
        let edges=0;
        if(i>=N)out[i-N]+=n;else edges++;
        if(i<L-N)out[i+N]+=n;else edges++;
        if(i%N)out[i-1]+=n;else edges++;
        if(i%N!==N-1)out[i+1]+=n;else edges++;
        if(c.closed)out[i]+=edges*n;
        else stepLost+=edges*n;
      }
      if(!active)break;
      topples+=active;
      const old=h;h=out;out=old;
    }
    // 提前稳定时必须脱离复用缓冲区。存量直接数格内沙粒，独立于边界计数。
    if(h===tmp)h=h.slice();
    let total=0,busy=0;
    for(let i=0;i<L;i++){
      total+=h[i];
      if(activity[i])busy++;
    }
    return {h,flow,center,activity,topples,busy,initial,added:f.added+events.length,
      total,lost:f.lost+stepLost,stepLost,stepAdded:events.length};
  }

  // 只查当前配方已经算出的标量。相邻峰优先保留较大者，同规模取较早一步。
  function peaks(series){
    const candidates=[];
    for(let t=1;t<series.length;t++){
      const n=series[t].value;
      if(n>=pile&&n>series[t-1].value&&n>=(series[t+1]?.value??0))candidates.push(t);
    }
    candidates.sort((a,b)=>series[b].value-series[a].value||a-b);
    const result=[];
    for(const t of candidates){
      if(result.every(k=>Math.abs(t-k)>=60))result.push(t);
      if(result.length===5)break;
    }
    return result.sort((a,b)=>a-b);
  }

  CA.models.set('sand',{
    field:true,name:'沙堆崩落',title:'一次大雪崩后，沙粒去了哪里？',label:'落点横移',
    size:N,span:109,limit:360,min:-44,max:44,step:1,a:0,b:26,init,next,peaks,
    valid:(x,y)=>x>=0&&x<N&&y>=0&&y<N,
    defaults:{a:0,start:'flat',seed:42,events:[]},optionalKeys:['closed'],
    starts:['flat','rough','empty'],action:'加一粒',hint:'点击一格投一粒沙 · 两侧同步',
    presets:[['左岸',-36],['中心',0],['偏置',26],['近边界',42]],
    validate:c=>CA.checkLab(['flat','rough','empty'].includes(c.start)&&
      (!Object.hasOwn(c,'closed')||typeof c.closed==='boolean')),
    layers:['沙纹','崩落波','累计通量'],metric:'本步倾倒',
    measure:({initial,added,total,lost,stepAdded,stepLost,topples,busy})=>
      ({initial,added,total,lost,stepAdded,stepLost,value:topples,busy}),
    summary:f=>'本步波及 '+f.busy+' 格 · 投入 '+f.stepAdded+' 粒',
    probe:(f,i)=>'沙粒 '+f.h[i]+'　本步倾倒 '+f.activity[i]+'　累计 '+f.flow[i],
    describe:c=>'24,000 粒 · '+({flat:'平底',empty:'空底',rough:'随机底'}[c.start])+' · '+(c.closed?'封闭':'开放')+'边界',
    help:'101 × 101 格的底沙和开局的 24,000 粒合计为初始量。每次加一粒，两侧从下一步各计入一粒。每凑齐 4 粒，向四邻各给 1 粒。开放边界逐粒记下越界量，封闭边界把越界份额留在原格。初始量 + 累计投入 = 当前存量 + 累计流失。每步最多同步倾倒 12 轮，同一粒沙能多次移动。崩落波显示本步活动，累计通量显示每格历次倾倒之和。雪崩时间轴标出已计算范围内单步倾倒至少 24,000 次的局部峰值，间隔至少 60 步，优先保留最大的 5 个。短竖线标出手动投沙生效的步数。'
  });
})(window.CA=window.CA||{});
