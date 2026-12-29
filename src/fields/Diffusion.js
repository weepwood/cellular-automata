/** Gray–Scott 双标量场，周期边界。一次逻辑步包含 8 次同步积分。 */
(function(CA){
  'use strict';
  const N=128,L=N*N,mask=N-1;
  const valid=(x,y)=>x>=0&&x<N&&y>=0&&y<N;
  const presets=[
    ['斑马纹',.0545,.062,'zebra',.167],['豹纹',.0367,.0649,'leopard',0],
    ['珊瑚',.0545,.062,'coral',0],['迷宫',.029,.057,'maze',0],['分裂',.026,.061,'cells',0]
  ];
  const patch=(name,a=false)=>{
    const [,feed,b,style,bias]=presets.find(row=>row[0]===name);
    return a?{feedA:feed,a:b,styleA:style,biasA:bias}:{feed,b,style,bias};
  };
  const offsets=[];
  for(let y=-5;y<=5;y++)for(let x=-5;x<=5;x++)offsets.push([x,y,x*x+y*y]);
  function drop(u,v,x,y,r){
    for(const [dx,dy,d] of offsets)if(d<=r*r){
      const i=((y+dy)&mask)*N+((x+dx)&mask);
      u[i]=.5;v[i]=.32;
    }
  }
  function init(c){
    const u=new Float32Array(L).fill(1),v=new Float32Array(L);
    let k=c.seed;
    const rand=()=>(k=CA.fieldRandom(k))/4294967296;
    if(c.start==='center')drop(u,v,N/2,N/2,5);
    if(c.start==='scatter')for(let i=0;i<85;i++)
      drop(u,v,rand()*N|0,rand()*N|0,2+rand()*2);
    return describe(u,v);
  }
  function describe(u,v){
    let total=0,area=0,edges=0;
    for(let i=0;i<L;i++){
      total+=v[i];
      const high=v[i]>=.18;
      if(high)area++;
      if(high!==(v[i+(i%N===mask?-mask:1)]>=.18))edges++;
      if(high!==(v[(i+N)&(L-1)]>=.18))edges++;
    }
    return {u,v,mean:total/L,coverage:area/L,spacing:edges?2*L/edges:0};
  }
  // 行列独立回绕。增强纵向扩散时由横向和对角权重补偿，邻域权重和恒为 1。
  function integrate(u,v,outU,outV,F,K,bias){
    const wx=.2-bias,wy=.2+1.5*bias,diag=.05-.25*bias,loss=F+K,dt=.75;
    for(let y=0;y<N;y++){
      const row=y*N,above=(y-1&mask)*N,below=(y+1&mask)*N;
      for(let x=0;x<N;x++){
        const a=x-1&mask,b=x+1&mask,i=row+x;
        const s=u[i],r=v[i],react=s*r*r;
        const U=wx*(u[row+a]+u[row+b])+wy*(u[above+x]+u[below+x])+
          diag*(u[above+a]+u[above+b]+u[below+a]+u[below+b]);
        const V=wx*(v[row+a]+v[row+b])+wy*(v[above+x]+v[below+x])+
          diag*(v[above+a]+v[above+b]+v[below+a]+v[below+b]);
        outU[i]=Math.min(1,Math.max(0,s+dt*(U-s-react+F*(1-s))));
        outV[i]=Math.min(1,Math.max(0,r+dt*(.5*(V-r)+react-loss*r)));
      }
    }
  }
  const scratchU=new Float32Array(L),scratchV=new Float32Array(L);
  function next(f,k,c,t,side,events){
    const u=f.u.slice(),v=f.v.slice();
    const F=side?c.feed:c.feedA,bias=side?c.bias:c.biasA;
    for(const e of events)drop(u,v,e.x,e.y,e.r??c.brush);
    for(let j=0;j<4;j++){
      integrate(u,v,scratchU,scratchV,F,k,bias);
      integrate(scratchU,scratchV,u,v,F,k,bias);
    }
    return {...describe(u,v),previous:f.v};
  }
  const feed=n=>Number.isFinite(n)&&n>=.01&&n<=.09&&Math.abs(n*10000-Math.round(n*10000))<1e-6;
  const style=n=>presets.some(row=>row[3]===n);
  const bias=n=>Number.isFinite(n)&&n>=0&&n<=.18;
  function caption(c,side){
    const [feed,k,key,bias]=side?[c.feed,c.b,c.style,c.bias]:[c.feedA,c.a,c.styleA,c.biasA];
    const row=presets.find(x=>x[3]===key);
    const label=row[0]+(row[1]===feed&&row[2]===k&&row[4]===bias?'':'色板');
    return label+' · F '+feed.toFixed(4)+'　K '+k.toFixed(4)+'　纵向 '+bias.toFixed(3);
  }
  const describeConfig=c=>'A F '+c.feedA.toFixed(4)+' / K '+c.a.toFixed(4)+'　B F '+c.feed.toFixed(4)+' / K '+c.b.toFixed(4);
  CA.models.set('rd',{
    field:true,name:'反应扩散',title:'条纹和斑点能从同一片起点长出来吗？',
    label:'移除率 K',limit:360,min:.045,max:.075,step:.0001,digits:4,a:.062,b:.0649,size:N,
    valid,init,next,caption,integrate,patch,styles:presets,describe:describeConfig,
    defaults:{...patch('斑马纹',true),...patch('豹纹'),start:'scatter',brush:4,seed:42,events:[]},
    validate:c=>CA.checkLab(feed(c.feed)&&feed(c.feedA)&&style(c.style)&&style(c.styleA)&&bias(c.bias)&&bias(c.biasA)&&
      ['scatter','center','empty'].includes(c.start)&&CA.labInteger(c.brush,1,5)),
    presets:[],layers:['自然纹理','U 浓度','V 浓度','浮雕','变化'],metric:'覆盖率',
    measure:f=>({value:f.coverage,mean:f.mean,spacing:f.spacing}),
    probe:(f,i)=>'U '+f.u[i].toFixed(4)+'　V '+f.v[i].toFixed(4),
    help:'Gray–Scott 双场。U 持续补入，V 以 F + K 流失，两者按 U×V² 相互转化。周期边界，1 步含 8 次积分，Δt = 0.75。覆盖率指 V ≥ 0.18 的比例。间距估计为横纵扫描的平均过阈间隔，单位为格。V 层色阶上限 0.5，U 层上限 1。纹理预设会一起调整补给、移除、方向性与着色。斑马纹沿纵向扩散更快，豹纹以 V 的等值带显色。先点「B 设为基准」再单独调一项可做控制实验。'
  });
})(window.CA=window.CA||{});
