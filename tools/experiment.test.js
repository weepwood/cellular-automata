'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
for (const file of ['core/Grid','core/RuleEngine','core/Automaton','rules/registry',
  'rules/LifeGameRule','rules/LangtonsAntRule','rules/LifeLikeVariants','templates/library',
  'experiments/Experiment','experiments/RLE']) require('../src/'+file);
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
