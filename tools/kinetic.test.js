'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','lab/Playback','fields/History',
  'fields/Particles','fields/Traffic','fields/Diffusion'])require('../src/'+file);
const {Study,Interval,models}=window.CA;

test('区间支持反向设点、终点、取消、区间外手动单步和循环',()=>{
  const q=new Interval();
  assert.equal(q.play(180,180),0);
  q.mark(180);q.mark(165);assert(q.active);
  assert.equal(q.play(100,180),165);assert.equal(q.play(168,180),168);
  assert.deepEqual([178,179,180].map(x=>q.next(x,180,true)),[179,180,165]);
  assert.equal(q.next(2,180,false),3);
  q.mark(11);assert(!q.active);q.mark(7);q.mark(7);assert.equal(q.start,null);
  q.mark(0);q.mark(1);assert.equal(q.next(1,180,true),0);
});
test('180 格环路在低密度、高密度和多种刹车概率下无超车、无重叠且净空守恒',()=>{
  for(const start of ['city','rain','calm']){
    const s=new Study('traffic',{a:8,b:100,start});
    for(let t=1;t<=600;t++){
      const prior=s.history.current;s.seek(t);
      s.history.current.forEach((f,k)=>{
        const n=s.params[k];
        assert.equal(new Set(f.x).size,n);
        assert.equal(f.rows.length,Math.min(90,t+1));
        let spaces=0;
        for(const [i,x] of f.x.entries()){
          assert(x>=0&&x<180);spaces+=s.spec.gap(f.x,i);
          assert.equal(f.rows[0][x],1+f.speed[i]);
          assert(f.speed[i]<=s.spec.gap(prior[k].x,i)&&f.speed[i]<=5);
          assert.equal((prior[k].x[i]+f.speed[i])%180,x);
        }
        assert.equal(spaces+n,180);
        assert(Math.abs(f.mean*n/180-f.flow)<1e-10);
        if(!k&&start==='calm')assert.equal(f.mean,5);
      });
    }
  }
});
test('同方位制动准确维持三步，后车同时读取上一步间距',()=>{
  const s=new Study('traffic',{start:'calm',a:30,b:30,events:[{x:100,y:22,at:0}]});
  for(const [n,v] of [0,0,0,1].entries()){
    s.seek(n+1);const [a,b]=s.history.current;
    assert.equal(a.speed[0],v);assert.deepEqual(a,b);
    if(n===0)assert.equal(a.speed.at(-1),5);
    if(n===1)assert.equal(a.speed.at(-1),0);
  }
});
test('粒子力为有限半径，近距离互斥，改变一个矩阵项仅影响青粒子的首步响应',()=>{
  const s=new Study('particles'),m=s.spec;
  const d=m.matrix(-.85).flat(),e=m.matrix(.85).flat();
  assert.deepEqual(e.flatMap((n,i)=>n===d[i]?[]:[i]),[1]);
  assert(m.force(3,1)<0&&m.force(20,1)>0&&m.force(20,-1)<0);
  assert.equal(m.force(31,1),0);
  s.seek(1);const [a,b]=s.history.current;
  assert(a.pos.some((x,i)=>x!==b.pos[i]));
  for(let i=0;i<a.pos.length;i++)if((i>>1)%3)assert.equal(a.pos[i],b.pos[i]);
});
test('粒子环绕距离与独立全对计算一致，累计冲击后速度与坐标保持有界',()=>{
  const s=new Study('particles',{events:Array.from({length:96},(_,at)=>({at,x:0,y:0}))});
  const {pos}=s.history.current[0],M=s.spec.matrix(-.85);
  const expected=[];
  for(let i=0;i<pos.length;i+=2){
    let u=0,v=0;
    for(let j=0;j<pos.length;j+=2){
      const dx=(pos[j]-pos[i]+300)%200-100,dy=(pos[j+1]-pos[i+1]+300)%200-100;
      const d=Math.hypot(dx,dy);
      if(!d||d>=31)continue;
      const m=d<6.5?2.8*(d/6.5-1):M[i/2%3][j/2%3]*Math.min(d-6.5,31-d)/12.25;
      u+=m*dx/d;v+=m*dy/d;
    }
    const dx=pos[i]>100?pos[i]-200:pos[i],dy=pos[i+1]>100?pos[i+1]-200:pos[i+1];
    const d=Math.hypot(dx,dy),b=d<42&&d?4.05*(1-d/42)/d:0;
    u=u*.24+b*dx;v=v*.24+b*dy;
    const r=Math.max(1,Math.hypot(u,v)/3.4);expected.push(u/r,v/r);
  }
  s.seek(1);assert(s.history.current[0].vel.every((v,i)=>Math.abs(v-expected[i])<1e-10));
  s.seek(480);
  for(const f of s.history.current){
    assert(f.pos.every(v=>v>=0&&v<200));assert.equal(f.trail.length,14);
    for(let k=0;k<f.vel.length;k+=2)assert(Math.hypot(f.vel[k],f.vel[k+1])<3.40000001);
  }
});
for(const id of ['traffic','particles','rd'])test(id+' 事件修改、时间图层、稀疏检查点与 JSON 回放',()=>{
  const s=new Study(id,{events:[{at:13,x:45,y:56}]});
  s.seek(31);const before=structuredClone(s.history.current);
  s.seek(32);const frame=structuredClone(s.history.current);
  if(id==='rd')assert.deepEqual(frame[1].previous,before[1].v);
  s.seek(101);s.seek(4);s.seek(31);assert.deepEqual(s.history.current,before);
  const {study,step}=Study.read(s.export());study.seek(step+1);
  assert.deepEqual(study.history.current,frame);
  assert.throws(()=>s.change({start:'missing'}));
  assert.throws(()=>s.change({b:s.spec.max+.01}));
  assert.throws(()=>s.change({events:[{at:0,x:s.spec.size,y:4}]}));
});
