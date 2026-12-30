'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['Core','Geometry','Explore','Infinite'])require('../src/mathverse/'+file);
const M=window.MV,{cayley,upper,tile,neighbors,offset,patch}=M.tiles;
const near=(x,y,eps=1e-8)=>assert.ok(Math.abs(x-y)<eps,x+' vs '+y);
const home={l:0,k:0n};
test('双曲街区跨层换图可逆，正负大整数地址跨越接缝',()=>{
  for(const k of [0n,-1n,2n**1536n-1n,1n-2n**1900n]){
    const a={l:-1211,k};
    for(const b of neighbors(a,true)){
      const xy=offset(a,b),q=cayley(...xy);
      const t=upper(q);
      near(t[0],xy[0]);near(t[1],xy[1]);
      assert.deepEqual(tile(a,q),b);
      near(M.dist(q),M.dist(cayley(...offset(b,a))));
      assert.ok(neighbors(b,true).some(x=>x.l===a.l&&x.k===a.k));
    }
  }
});
test('可见街区有界，城市邻居在换图后保持地标身份和双曲距离',()=>{
  const p=patch(home,true,6);
  assert.ok(p.nodes.length>140&&p.nodes.length<500);
  for(const i of [1,3,4,5]){
    const q=patch(p.tiles[i],true,6);
    for(const [key,j] of q.lookup){
      const id=p.lookup.get(key);
      if(id===undefined)continue;
      assert.equal(q.styles[j],p.styles[id]);
      near(M.dist(q.nodes[j]),M.dist(M.center(p.nodes[id],p.nodes[i])));
    }
  }
});
test('迷宫深入 1200 层后依次原路返回，足迹和局部图不会随路程无限增大',()=>{
  const s=M.infinite(false),r=s.roam;
  const goal=s.goal;s.v=2;s.adjust();assert.equal(s.goal,goal);
  assert.equal(s.choose(7),false);r.through(4,true);assert.equal(s.anchor.k,-1n);
  s.action();assert.deepEqual(s.anchor,home);
  for(let i=0;i<1200;i++)r.through(3,true);
  assert.deepEqual(s.anchor,{l:-1200,k:(1n<<1200n)-1n});
  assert.equal(s.trail.length,600);
  assert.ok(s.trail.every(p=>Math.hypot(...p)<=1.000001));
  assert.ok(s.graph.nodes.length<200);
  for(let i=0;i<1200;i++)s.action();
  assert.deepEqual(s.anchor,home);assert.equal(s.position[0],0);
  r.through(2);r.tick(.15);assert.ok(M.dist(r.p)>0);
  s.action();assert.deepEqual(s.anchor,home);near(M.dist(r.p),0);
});
test('连续向前 124 个双曲距离再后退，跨层无半径墙且能复位',()=>{
  const s=M.infinite(true),r=s.roam;
  for(const k of ['w','s']){
    for(let i=0;i<2000;i++)r.travel(.1,new Set([k]));
    if(k==='w')assert.ok(s.anchor.l>170);
  }
  // In this exact vertical case roundoff in the tiny x component must stay bounded.
  assert.equal(s.anchor.l,0);
  s.action();assert.deepEqual(s.anchor,home);near(M.dist(r.p),0);
  assert.equal(s.trail.length,1);
});
test('倾斜测地线穿越多个街区后与单图的解析解吻合',()=>{
  for(const a of [-1.3,.68,2.7]){
    const s=M.infinite(true),r=s.roam;
    r.yaw=a;
    for(let i=0;i<85;i++)r.travel(.08,new Set(['w']));
    const [x,y]=offset(home,s.anchor),[dx,dy]=upper(r.p);
    const q=cayley(x+y*dx,y*dy);
    const expected=M.diskStep([0,0],a,85*.08*.62);
    near(q[0],expected[0]);near(q[1],expected[1]);
    const depth=s.anchor.l;
    s.v=2;s.adjust();r.constrain();assert.equal(s.anchor.l,depth);
  }
});
