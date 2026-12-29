'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
for (const file of ['core/Grid','core/RuleEngine','core/Automaton','rules/registry',
  'rules/LifeGameRule','rules/LangtonsAntRule','rules/LifeLikeVariants','templates/library',
  'experiments/Experiment','experiments/RLE','experiments/Comparison']) require('../src/'+file);
const CA = window.CA;
const {Experiment:E, RLE, Timeline} = CA;
const make = (id='life',params={},w=37,h=23)=>new CA.Automaton(w,h,CA.RuleRegistry.create(id,params));
for (const id of CA.RuleRegistry.ids()) {
  test('完整实验往返、重放与续跑 100 代 '+id,()=>{
    for (const wrap of [true,false]) {
      const a=make(id,id==='langton-ant'?{wrap,turns:'RLNU'}:{wrap});
      a.grid.data.forEach((_,i)=>{a.grid.data[i]=i%7<3 ? 1:0;});
      const t=new Timeline(a);
      for (let i=0;i<31;i++) t.step();
      const opened=E.unpack(t.export('回归'));
      assert.deepEqual(E.snapshot(opened.current),E.snapshot(a));
      const b=E.fromSnapshot(opened.initial);
      for (let i=0;i<31;i++) b.step();
      assert.deepEqual(E.snapshot(a),E.snapshot(b));
      for (let i=0;i<100;i++) {
        a.step(); opened.current.step();
        assert.deepEqual(E.snapshot(opened.current),E.snapshot(a));
      }
    }
  });
}
test('随机起点、历史窗口、回到起点与书签',()=>{
  const a=make('langton-ant',{turns:'LLRR'});
  a.grid.randomize();
  const t=new Timeline(a), original=E.snapshot(a);
  for(let i=0;i<500;i++) t.step();
  assert.equal(t.frames.length,256);
  const end=E.snapshot(a);
  t.seek(t.index-1); assert.equal(a.generation,499);
  t.step(); assert.deepEqual(E.snapshot(a),end);
  t.restart(); assert.deepEqual(E.snapshot(a),original);
  t.returnToBookmark(); assert.deepEqual(E.snapshot(a),end);
  t.restart();
  for(let i=0;i<500;i++) t.step();
  assert.deepEqual(E.snapshot(a),end);
});
test('拒绝坏版本、规则、数据和越界状态，保留当前实验',()=>{
  const a=make('langton-ant',{turns:'LLRR'}), before=E.snapshot(a);
  const good=new Timeline(a).export('A');
  for(const change of [f=>f.version++, f=>f.initial.ruleId='unknown', f=>f.current.wrap=0,
    f=>f.current.cells.pop(), f=>f.current.cells[0]=4, f=>f.initial.cells[0]=1.5,
    f=>f.current.width=0, f=>f.current.height=2000000, f=>f.current.generation=-1,
    f=>f.initial.generation=3, f=>f.current.state.x=400, f=>f.initial.state.dir=4,
    f=>f.current.config.turns='X', f=>f.current.config.turns='LRLR']){
    const f=JSON.parse(good);
    change(f);
    assert.throws(()=>E.unpack(JSON.stringify(f)));
    assert.deepEqual(E.snapshot(a),before);
  }
});
test('12 个内置图案 × 4 条生命类规则 RLE 往返',()=>{
  for(const id of ['life','highlife','seeds','daynight']) for(const t of CA.Templates){
    const a=make(id,{},64,36);
    t.cells.forEach(([x,y])=>a.grid.set(1+x,2+y,1));
    const text=RLE.encode(a);
    assert.ok(text.split('\n').every(s=>s.length<=70));
    const parsed=RLE.parse(text);
    assert.equal(parsed.rule.config.rule,a.rule.config.rule);
    assert.equal(parsed.cells.reduce((a,b)=>a+b,0),t.cells.length);
    for(const [x,y] of t.cells) assert.equal(parsed.cells[y*parsed.width+x],1);
    assert.equal(RLE.encode(RLE.open(text,a).current),text);
  }
});
test('RLE 换行、注释、空行及重复次数',()=>{
  const p=RLE.parse('#N sample\r\nx=3, y=5, rule=23/3\no3$2bo$\n3o!');
  assert.deepEqual([...p.cells],[1,0,0,0,0,0,0,0,0,0,0,1,1,1,1]);
  assert.equal(p.rule.config.rule,'B3/S23');
  for(const data of ['x=4,y=1\n5o!','x=2,y=2\n2$o!','x=1,y=1\n1A!',
    'x=1,y=1\n0o!', 'x=1,y=1\no!o', 'x=1,y=1\n1!', 'x=1,y=1\no',
    'x=1,y=1\n3000000o!', 'x=99999999,y=2\n!', 'x=1,y=1,rule=foo\no!']){
    assert.throws(()=>RLE.parse(data));
  }
  assert.throws(()=>RLE.encode(make('langton-ant')));
});

test('六邻居只在中心分歧，解释引用上一步，后退后可恢复',()=>{
  const c=new CA.Comparison(CA.comparisonSeed('six'),'B3/S23','B36/S23');
  assert.equal(c.explain(c.sides[1]).predict,true);
  c.advance();
  assert.deepEqual(c.sides.map(t=>t.auto.population),[4,5]);
  assert.equal(c.diff,1);
  assert.equal(c.mask[40],1);
  assert.deepEqual(c.sides.map(t=>c.explain(t).outcome),['保持空白','出生']);
  assert.ok(c.sides.every(t=>c.explain(t).neighbors===6 && !c.explain(t).predict));
  c.advance('back'); assert.equal(c.diff,0);
  c.advance(); assert.equal(c.diff,1);
  c.advance('restart'); assert.equal(c.diff,0);
});
test('同规则对照四个起点各 100 代，源实验隔离，逐格一致',()=>{
  const a=make();
  a.grid.randomize();
  const before=E.snapshot(a);
  for (const task of ['six','blinker','gosper','current']) {
    const c=new CA.Comparison(CA.comparisonSeed(task,a),'B3/S23','B3/S23');
    for(let i=1;i<=100;i++){
      c.advance();
      assert.equal(c.diff,0);
      assert.deepEqual(c.sides.map(t=>t.auto.generation),[i,i]);
      assert.deepEqual(c.sides[0].auto.grid.data,c.sides[1].auto.grid.data);
    }
  }
  assert.deepEqual(E.snapshot(a),before);
});

test('历史滑窗淘汰起点后仍能导出，编辑后不会进入旧分支',()=>{
  const a=make('life',{},13,13);
  a.grid.set(3,3,1);
  const start=E.snapshot(a);
  const t=new Timeline(a);
  for(let i=0;i<280;i++) t.step();
  assert.deepEqual(E.unpack(t.export('起点')).initial,start);
  t.seek(2);
  a.grid.set(9,9,1);
  t.reset();
  assert.equal(t.index,0);
  assert.equal(t.frames.length,1);
  const edited=E.snapshot(a);
  t.step();t.restart();
  assert.deepEqual(E.snapshot(a),edited);
  const large=new Timeline(make('life',{},1024,1024));
  assert.equal(large.limit,16);
});
