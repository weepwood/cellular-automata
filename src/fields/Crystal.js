/** 轴坐标六角格，固定外环。先划分接收区，再同步推进扩散场。 */
(function(CA) {
  'use strict';
  const R=68,N=2*R+1,L=N*N,C=(L-1)/2;
  const dirs=[-1,1,-N,N,-N+1,N-1];
  const radius=(q,r)=>Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
  const valid=(x,y)=>radius(x-R,y-R)<R;
  const cells=[],rim=[];
  let flow;
  function prepare(){
    if(flow)return;
    flow=new Float64Array(L);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const d=radius(x-R,y-R);
      if(d<R)cells.push(y*N+x);
      else if(d===R)rim.push(y*N+x);
    }
  }
  function describe(data,age){
    let area=0,edges=0,radiusMax=0;
    for(let k=0;k<cells.length;k++){
      const i=cells[k];
      if(!age[i])continue;
      area++;
      radiusMax=Math.max(radiusMax,radius(i%N-R,(i/N|0)-R));
      for(let j=0;j<6;j++)if(!age[i+dirs[j]])edges++;
    }
    return {data,age,area,edges,radius:radiusMax};
  }
  function init(c,p){
    prepare();
    const data=new Float64Array(L).fill(p),age=new Uint16Array(L);
    const seed=i=>{age[i]=1;data[i]=1;};
    if(c.start==='pair'){seed(C-17);seed(C+17);}
    else if(c.start==='single')seed(C);
    return describe(data,age);
  }
  // 阶段事件仅改接收格每步的源项，背景量仍为 β。
  const source=(c,t,side)=>!side||!c.stage||t<=60?.001:c.stage==='rich'?.015:.00005;
  function next(f,p,c,t,side,events){
    const old=f.data,age=f.age.slice(),data=old.slice();
    const gain=source(c,t,side);
    for(let j=0;j<rim.length;j++)flow[rim[j]]=p;
    for(let k=0;k<cells.length;k++){
      const i=cells[k];
      flow[i]=(age[i]||age[i-1]||age[i+1]||age[i-N]||age[i+N]||age[i-N+1]||age[i+N-1])?0:old[i];
    }
    for(let k=0;k<cells.length;k++){
      const i=cells[k];
      const sum=flow[i-1]+flow[i+1]+flow[i-N]+flow[i+N]+flow[i-N+1]+flow[i+N-1];
      data[i]=(flow[i]===0?old[i]+gain:.5*flow[i])+sum/12;
      if(!age[i]&&data[i]>=1)age[i]=t+1;
    }
    for(const e of events){
      const i=e.y*N+e.x;
      if(!age[i]){data[i]=1;age[i]=t+1;}
    }
    return describe(data,age);
  }
  function probe(f,i,c,t,side){
    const n=dirs.reduce((a,d)=>a+Number(!!f.age[i+d]),0);
    const state=f.age[i]?'第 '+(f.age[i]-1)+' 步冻结':n?'接收中':'扩散中';
    const v=f.data[i].toFixed(4);
    const info=state+' · 邻晶 '+n+' · 量 '+v;
    if(t>=CA.models.get('snow').limit)return info;
    const events=c.events.filter(e=>e.at===t);
    const future=next(f,side?c.b:c.a,c,t+1,side,events);
    return info+' → '+future.data[i].toFixed(4);
  }
  CA.models.set('snow',{
    field:true,name:'雪晶生长',title:'同样的六条主枝，边缘为何不同？',label:'背景量 β',
    limit:240,min:.48,max:.82,step:.01,a:.64,b:.72,size:N,get cells(){prepare();return cells;},dirs,valid,init,next,probe,
    defaults:{a:.64,start:'single',stage:'',events:[],seed:42},
    validate:c=>CA.checkLab(['single','pair','empty'].includes(c.start)&&['','rich','poor'].includes(c.stage)),
    presets:[['薄片',.56],['星芒',.64],['雪松',.72],['繁枝',.74]],
    layers:['冰晶','水汽','冰龄','时间浮雕','生长前沿','格点'],metric:'冻结格',measure:f=>({area:f.area,edges:f.edges,radius:f.radius,value:f.area}),
    describe:c=>({single:'单核',pair:'双核',empty:'空场'}[c.start])+' · '+({rich:'后增供',poor:'后减供','':'恒定'}[c.stage]),
    help:'在六角格上从晶核开始生长。每格有六邻居，量达到 1 后冻结。探针箭头右侧是按当前配方推演的下一步量。晶体与相邻格保留原量并接受供给，其他格将一半分给六邻居。β 是初始背景量和边界值。阶段对照在第 60 步后只改变 B 的供给。冰龄图由暗到亮表示由早到晚，浮雕高度表示冻结时刻。'
  });
})(window.CA=window.CA||{});
