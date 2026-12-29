'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['core/Grid','core/RuleEngine','core/Automaton','core/Plane','rules/registry',
  'rules/LifeGameRule','rules/LifeLikeVariants','experiments/Experiment'])require('../src/'+file);
const {Plane,Automaton,Timeline,RuleRegistry,Experiment}=window.CA;
test('稀疏演化与有限网格四种规则在远离边缘时逐格一致',()=>{
  for(const id of ['life','seeds','highlife','daynight']){
    const a=new Automaton(61,61,RuleRegistry.create(id,{wrap:false}));
    for(let x=22;x<=38;x++)for(let y=22;y<=38;y++)if((x*x+y*17)%9<3)a.grid.set(x,y,1);
    const p=Plane.copy(a);
    for(let t=0;t<18;t++){
      p.step();a.step();
      assert.equal(a.population,p.cells.size);
      for(const k of p.cells){const [x,y]=Plane.decode(k);assert.equal(a.grid.get(x+30,y+30),1);}
    }
  }
});
test('跨越千万格坐标的滑翔机、有限回看、存档与起点重放',()=>{
  const pts=[[1,0],[2,1],[0,2],[1,2],[2,2]].map(([x,y])=>[x+20000000,y-20000000]);
  const p=new Plane(pts);
  for(let i=0;i<400;i++)p.step();
  assert.equal(p.undo.length,256);
  for(const [x,y] of pts)assert(p.get(x+100,y+100));
  const last=p.export();
  p.restore(false);assert.equal(p.generation,399);p.step();assert.equal(p.export(),last);
  const q=Plane.read(last);q.restore(true);assert.deepEqual([...q.cells].map(Plane.decode),pts);
});
test('拒绝越界、无效规则与损坏存档，越界演化保留原帧',()=>{
  const p=new Plane([[Plane.edge,0],[Plane.edge,1],[Plane.edge,2]]);
  const saved=p.export();assert.throws(()=>p.step());assert.equal(p.export(),saved);
  for(const patch of [{rule:'B0/S'},{cells:[[0,1.1]]},{cells:[[Plane.edge+1,0]]},{version:2},{initial:null},{cells:Array(100001).fill([0,0])}])
    assert.throws(()=>Plane.read(JSON.stringify({...JSON.parse(saved),...patch})));
});
test('2048² 大盘可逐字节回读、恢复起点和回退，旧版快照仍为 v1',()=>{
  const a=new Automaton(2048,2048,RuleRegistry.create('life'));
  a.grid.data.fill(1);const t=new Timeline(a);t.step();
  assert.equal(t.limit,4);assert.equal(a.population,0);
  const text=t.export('大盘');
  assert(text.length<Experiment.MAX_BYTES);
  const {initial,current}=Experiment.unpack(text);
  assert.equal(current.population,0);assert(initial.cells.every(v=>v===1));
  t.seek(0);assert.equal(a.population,4194304);
  assert.throws(()=>Experiment.dimensions(2048,2049));
  assert.throws(()=>Experiment.unpack(text.replace('AQEB','AQE!')));
  assert.equal(JSON.parse(new Timeline(new Automaton(4,4,a.rule)).export('小盘')).version,1);
});
