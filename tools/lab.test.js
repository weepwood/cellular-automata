'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for (const file of ['core/Grid','core/RuleEngine','core/Automaton','core/Volume','rules/registry',
  'rules/LifeGameRule','rules/LangtonsAntRule','rules/LifeLikeVariants','experiments/Experiment',
  'experiments/Comparison','lab/Experiments']) require('../src/'+file);
const {Study,Experiment}=window.CA;
for (const {input,after100} of require('./fixtures/legacy-v07.json')) {
  test('读取 v0.7 实际存档并续跑 100 步 '+input.current.ruleId,()=>{
    const {current}=Experiment.unpack(JSON.stringify(input));
    for(let n=0;n<100;n++)current.step();
    assert.deepEqual(Experiment.snapshot(current),after100);
  });
}
test('全部 256 个一维规则在八种邻域、固定边界下符合规则位',()=>{
  for (let rule=0;rule<256;rule++) {
    const s=new Study('eca',{b:rule});
    const cells=Uint8Array.from([1,1,1,0,1,0,0,0,1,1]);
    const after=s.spec.next({cells,total:0},rule).cells;
    cells.forEach((v,i)=>{
      const k=4*(cells[i-1]||0)+2*v+(cells[i+1]||0);
      assert.equal(after[i],Math.floor(rule/2**k)%2);
    });
    s.seek(1);
    assert.deepEqual([...s.frames[1][1].cells.slice(127,130)],[1,2,4].map(k=>rule>>k&1));
  }
});
test('单点差异、未触发规则位、回拨与同参数重跑',()=>{
  const s=new Study('eca',{b:94}); s.seek(128);
  assert.deepEqual(s.diff,{t:1,x:128});
  for(const b of [90,218]) {
    const next=s.change({b});next.seek(120);next.seek(0);next.seek(128);
    assert.equal(next.diff,null);assert.deepEqual(...next.frames);
  }
});
test('映射在第 21 步越界，两侧起点相同，初始 λ 未定义',()=>{
  const s=new Study('map');s.seek(120);
  const [a,b]=s.frames;
  assert.deepEqual(a[0],b[0]);assert.equal(a[0].lambda,null);
  assert.equal(a[120].first,null);assert.equal(b[120].first,21);
  assert.ok(Math.abs(b[120].lambda-.48337244)<1e-7);
  const same=s.change({b:3.2});same.seek(512);assert.deepEqual(...same.frames);
});
for(const id of ['map','eca']) test('配方恢复及损坏保护 '+id,()=>{
  const s=new Study(id);s.seek(120);s.seek(16);
  const {study,step}=Study.read(s.export());assert.equal(step,16);
  study.seek(120);assert.deepEqual(study.frames,s.frames);
  for(const patch of [{step:-1},{step:999999},{step:3.2},{version:2},{config:null},{kernel:-1},
    {model:'constructor'},{config:{b:4.001}},{config:{b:3,inject:1}}]){
    assert.throws(()=>Study.read(JSON.stringify({...JSON.parse(s.export()),...patch})));
  }
});
