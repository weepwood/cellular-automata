'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for (const file of ['core/Grid','core/Volume','templates/volumes','experiments/Experiment']) require('../src/'+file);
const {Volume,VolumeRule,Timeline,Experiment:E,historyLayers,VolumeSeeds,stampVolume}=window.CA;
test('26 个方向计数、跨层出生和 Z 轴环绕',()=>{
  const v=new Volume(5,5,5,new VolumeRule('B1/S'));
  v.grid.set(2,2,0,1);
  v.step();
  assert.equal(v.population,17);
  assert.equal(v.grid.get(2,2,1),1);
  assert.equal(v.grid.get(2,2,4),0);
  v.reset();
  v.rule=new VolumeRule('B1/S',true);
  v.grid.set(2,2,0,1);
  v.step();
  assert.equal(v.population,26);
  assert.equal(v.grid.get(2,2,4),1);
  assert.equal(v.grid.countLiveNeighbors(2,2,0,true),26);
});

test('三维内核与三重循环逐格一致，含小尺寸、非立方体和 B0',()=>{
  for (const dims of [[1,1,1],[1,3,2],[3,7,5],[15,16,13]]) {
    for (const wrap of [false,true]) for (const rule of ['B4,5/S3,4,5','B0,26/S0,15,26','B6/S5,6,7']) {
      const a=new Volume(...dims,new VolumeRule(rule,wrap));
      a.grid.data.forEach((_,i)=>a.grid.data[i]=Number((i*71+Math.floor(i/13))%113<39));
      for(let t=0;t<34;t++) {
        const g=a.grid, next=new Uint8Array(g.data.length);
        for(let z=0;z<a.depth;z++) for(let y=0;y<a.height;y++) for(let x=0;x<a.width;x++) {
          const n=g.countLiveNeighbors(x,y,z,wrap);
          next[g.idx(x,y,z)]=Number((g.get(x,y,z)?a.rule.survival:a.rule.birth).has(n));
        }
        a.step();
        assert.deepEqual(a.grid.data,next);
      }
    }
  }
});

test('12 个三维种子逐格放入，重放、导入、续跑 100 代完全一致',()=>{
  assert.equal(VolumeSeeds.length,12);
  const a=new Volume(31,31,31);
  for (const seed of VolumeSeeds) {
    stampVolume(a,seed);
    assert.equal(a.population,seed.cells.length);
    a.step();
    assert.ok(a.population>0);
  }
  const t=new Timeline(a);
  for(let i=0;i<18;i++) t.step();
  const b=E.unpack(t.export('三维')).current;
  t.restart();
  for(let i=0;i<18;i++) t.step();
  for(let i=0;i<=100;i++){
    assert.deepEqual(b.grid.data,a.grid.data);
    assert.equal(b.generation,a.generation);
    b.step(); t.step();
  }
});

test('拒绝越界维度、错误规则、非二值体素和不兼容快照',()=>{
  for (const r of ['B27/S3','B3/S-1','B04/S4','B5,/S','B2/S3,,4','B4/S45']) assert.throws(()=>new VolumeRule(r));
  const a=new Volume(5,4,3);
  const file=new Timeline(a).export('检查');
  for(const mutate of [f=>f.current.depth=0,f=>f.initial.depth=99,f=>f.current.cells[0]=2,
    f=>f.initial.depth=undefined,f=>f.current.cells.pop(),f=>f.initial.config.rule='B5/S3',
    f=>{f.current.depth=4;f.current.height=3;}]) {
    const f=JSON.parse(file);
    mutate(f);assert.throws(()=>E.unpack(JSON.stringify(f)));
  }
});

test('轨迹按时间从旧到新，回退不泄露未来帧，越过窗口后仍连续',()=>{
  const t=new Timeline(new Volume(4,4,4));
  for (let i=0;i<300;i++) t.step();
  t.seek(t.index-9);
  const frames=historyLayers(t,12);
  assert.deepEqual(frames.map(f=>f.generation),Array.from({length:12},(_,i)=>280+i));
  t.restart();
  assert.deepEqual(historyLayers(t,12).map(f=>f.generation),[0]);
});

test('管状三维种子与原 192 点全域距离判定逐格、逐序一致，重复读取复用结果',()=>{
  const {sin,cos,PI}=Math;
  for(const [id,path,r] of [
    ['trefoil',t=>[3*(sin(t)+2*sin(2*t)),3*(cos(t)-2*cos(2*t)),-4*sin(3*t)],1.35],
    ['spiral',t=>[7*cos(t),7*sin(t),4*sin(4*t)],1.25]
  ]){
    const seed=VolumeSeeds.find(s=>s.id===id);
    const points=Array.from({length:192},(_,i)=>path(2*PI*i/192)),expected=[];
    for(let z=-10;z<=10;z++)for(let y=-10;y<=10;y++)for(let x=-10;x<=10;x++){
      if(points.some(([a,b,c])=>(x-a)**2+(y-b)**2+(z-c)**2<=r**2))expected.push([x,y,z]);
    }
    assert.deepEqual(seed.cells,expected);
    assert.equal(seed.cells,seed.cells);
  }
});
