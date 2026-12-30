'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['core/Grid','lab/Experiments','chaos/Systems'])require('../src/'+file);
for(const file of ['Core','Guide','Forest','Geometry','Projection','Dynamics','Drawing','Duet','Connections'])
  require('../src/mathverse/'+file);
const M=window.MV,{hypot,abs}=Math;
const close=(x,y,eps=1e-8)=>assert.ok(abs(x-y)<eps,x+' vs '+y);
const dist=(a,b)=>2*Math.atanh(hypot(...M.center(a,b)));
const scene=key=>M.create(M.halls.find(h=>h.key===key));

test('十二个入口都有独立状态和主动作，离线打包不引入网络依赖',()=>{
  assert.equal(new Set(M.halls.map(h=>h.key)).size,12);
  for(const h of M.halls){
    const s=M.create(h);assert.equal(typeof s.paint,'function');
    assert.equal(typeof s.action,'function');s.action();
    assert.ok(s.v>=h.tune[1]&&s.v<=h.tune[2]);
  }
  const pack=require('./mathverse');
  assert.doesNotMatch(pack(),/<script src=|rel="stylesheet"/);
  assert.match(pack('实验台.html'),/实验台.html#grid/);
  assert.throws(()=>pack('../x.html'));
});
test('双曲圆盘的等距变换和每段测地线的弧长比例',()=>{
  for(const city of [false,true]){
    const {nodes,edges}=M.streets(city?6:3,city),o=nodes.at(-1);
    assert.equal(nodes.length,city?379:29);close(hypot(...M.center(o,o)),0);
    for(const [i,j] of edges){
      const a=nodes[i],b=nodes[j],length=dist(a,b);
      close(dist(M.center(a,o),M.center(b,o)),length);
      close(dist(a,M.geodesic(a,b,.42)),.42*length);
    }
    if(!city)for(let i=13;i<=28;i++){
      let n=i;
      for(let k=0;k<3;k++)n=edges.find(([,b])=>b===n)[0];
      assert.equal(n,0);
    }
  }
});
test('超立方体每个顶点四条棱，相邻两点只差一个符号',()=>{
  assert.equal(M.vertices.length,16);assert.equal(M.edges.length,32);
  for(let i=0;i<16;i++)assert.equal(M.edges.filter(([a,b])=>a===i||b===i).length,4);
  for(const [a,b] of M.edges)assert.equal(M.vertices[a].filter((v,i)=>v!==M.vertices[b][i]).length,1);
});
test('投影正视闭合，偏转时缺口正比于视角正弦',()=>{
  for(const a of [0,.31,-.43]){
    const [x,y]=M.project(8,8,8,a);
    close(y,0);close(x,24/Math.SQRT2*Math.sin(a));
  }
});
test('回廊一圈后，两条边是否互换由半扭转数的奇偶性决定',()=>{
  for(let n=0;n<=4;n++){
    M.strip(M.tau,.21,n).forEach((v,i)=>close(v,M.strip(0,n%2?-.21:.21,n)[i]));
    M.strip(2*M.tau,.21,n).forEach((v,i)=>close(v,M.strip(0,.21,n)[i]));
  }
});
test('生命花园的滑翔机四代后平移一格',()=>{
  const g=scene('garden');g.grid.clear();
  g.pointer('down',{x:0,y:0});const before=g.grid.clone();
  for(let i=0;i<4;i++)g.advance(g.step);
  assert.equal(g.grid.population(),5);
  before.data.forEach((v,i)=>{if(v)assert.equal(g.grid.data[i+122],1);});
});
test('傅里叶全项重建与轮廓一致，增加项数不增加总平方误差',()=>{
  const samples=M.resample([[1,1],[1,1],[1,2],[2,2],[2,1]],192);
  const terms=M.coefficients(samples);
  let previous=Infinity;
  for(const n of [2,6,19,97,192]){
    let total=0;
    samples.forEach(([u,v],i)=>{
      const [x,y]=M.sum(terms.slice(0,n),M.tau*i/192);
      total+=(x-u)**2+(y-v)**2;
    });
    assert.ok(total<=previous+1e-10);previous=total;
  }
  close(previous,0);assert.equal(M.resample([[0,0],[0,0]],192),null);
});
test('等距点反相相消。合拍后同步度为 1，强耦合能自行收敛',()=>{
  const sources=[[-.49,0],[.49,0]];
  for(let i=0;i<100;i++)close(M.wave(0,.13*i,sources,Math.PI,i*.29),0);
  const s=scene('sync');
  s.beat(0);s.beat(1);close(M.order(s.q).R,1);
  s.action();s.v=4;s.advance(8);assert.ok(M.order(s.q).R>.95);
});
test('任意添加一条联系不会增加最短路，直连终点只需一次',()=>{
  for(let i=1;i<24;i++){
    assert.deepEqual(M.shortest(i,[0,i]),[0,i]);
    for(let j=1;j<24;j++)assert.ok(M.shortest(i,[j,0]).length<=M.shortest(i).length);
  }
});
test('参观顺序保留首次选择，忽略无效、重复或不足两站的路线',()=>{
  assert.deepEqual(M.route('forest,fourier,forest,unknown,loop'),[0,8,6]);
  assert.deepEqual(M.route('unknown,post'),[]);
  assert.deepEqual(M.route(null),[]);
});
