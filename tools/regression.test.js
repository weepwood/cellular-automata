'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');

global.window = {};
for (const file of ['core/Grid','core/RuleEngine','core/Automaton','rules/registry',
  'rules/LifeGameRule','rules/LangtonsAntRule','rules/LifeLikeVariants',
  'templates/TemplateManager','experiments/Experiment','ui/Renderer']) require('../src/' + file);
const { Grid, Automaton, RuleRegistry: rules, TemplateManager: Store, Renderer } = window.CA;
const create = (id, cfg) => new Automaton(11, 9, rules.create(id, cfg));
const old = 'ca_templates_v1', key = 'ca_templates_v2';
function storage(entries = {}) {
  const db = new Map(Object.entries(entries));
  Object.defineProperty(global, 'localStorage', {configurable:true, value:{
    getItem: k => db.get(k) ?? null,
    setItem: (k,v) => db.set(k,v)
  }});
  return db;
}

test('出生与存活语法、简写和合法空集合', () => {
  for (const [raw, expected] of [['23/3','B3/S23'],[' b2 /s ','B2/S'],['/2','B2/S'],
    ['B/S','B/S'],['B0/S8','B0/S8']]) {
    assert.equal(rules.create('life', {rule:raw}).config.rule,expected);
  }
  for (const rule of ['', '/', 'B9/S23','foo','B3/S23oops','B3','S2','23/3/','z/3']) {
    assert.throws(()=>rules.create('life',{rule}), RangeError);
  }
});

test('逐项覆盖四种邻域规则的所有邻居数和两种中心状态', () => {
  const presets = {life:['3','23'], seeds:['2',''], highlife:['36','23'], daynight:['3678','34678']};
  for (const [id, match] of Object.entries(presets)) {
    for (let n=0; n<=8; n++) for (const state of [0,1]) {
      const a = create(id);
      a.grid.set(5,4,state);
      for (const [x,y] of Grid.MOORE.slice(0,n)) a.grid.set(5+x,4+y,1);
      a.step();
      assert.equal(a.grid.get(5,4),Number(match[state].includes(String(n))),[id,n,state].join());
    }
  }
});

test('环绕开关决定角落的出生，关闭时不读取另一边', () => {
  for (const wrap of [true,false]) {
    const a = create('life',{wrap});
    for (const [x,y] of [[10,8],[10,0],[0,8]]) a.grid.set(x,y,1);
    a.step();
    assert.equal(a.grid.get(0,0), Number(wrap));
  }
});

test('蚂蚁转向、边缘行为、有效状态范围', () => {
  for (const [turns,dir] of [['RL',1],['LR',3],['UN',2],['nn',0]]) {
    const a = create('langton-ant',{turns,wrap:false});
    a.state.y = 0;
    a.step();
    assert.equal(a.state.dir,dir);
    assert.equal(a.grid.get(5,0),1);
    if (dir===0) assert.equal(a.state.y,0);
  }
  const a=create('langton-ant',{turns:'NN'});
  a.state.y=0;
  a.step();
  assert.equal(a.state.y,8);
  for (const turns of [null,'','RLX','L R','R'.repeat(257)]) {
    assert.throws(()=>create('langton-ant',{turns}),RangeError);
  }
  assert.equal(create('langton-ant',{turns:'R'.repeat(256)}).grid.states,256);
});

test('同模型改参数和扩展保留位置、方向、颜色、代数', () => {
  const a=create('langton-ant',{turns:'LLRR'});
  for (let i=0;i<101;i++) a.step();
  const before={...a.state};
  const data=a.grid.clone();
  a.setWrap(false);
  a.setRuleKeepGrid(rules.create('langton-ant',{turns:'RRLL',wrap:false}));
  assert.deepEqual(a.state,before);
  a.expand(16,13);
  assert.deepEqual(a.state,{x:before.x+2,y:before.y+2,dir:before.dir});
  for(let i=0;i<data.data.length;i++){
    assert.equal(a.grid.get(i%11+2,Math.floor(i/11)+2),data.data[i]);
  }
  assert.equal(a.generation,101);
  assert.throws(()=>a.expand(9,9),RangeError);
  assert.equal(a.width,16);
  a.expand(2048,2048);
  assert.equal(a.width*a.height,4194304);
  assert.throws(()=>a.expand(2048,2049),RangeError);
  assert.equal(a.width,2048);
});

test('连续画线跨越八方向，可沿原线擦除', () => {
  for(const [x,y] of [[8,1],[7,8],[2,8],[0,3],[4,0],[4,8],[8,4],[0,4]]) {
    const grid=new Grid(9,9);
    grid.paintLine(4,4,x,y,1);
    assert.equal(grid.population(),Math.max(Math.abs(4-x),Math.abs(4-y))+1);
    grid.paintLine(4,4,x,y,0);
    assert.equal(grid.population(),0);
  }
});

test('视口高倍屏、缩放、平移和命中换算', () => {
  const rect = {width:390,height:540,left:7,top:30};
  const canvas = {getContext:()=>({setTransform(){}}),getBoundingClientRect:()=>rect};
  window.devicePixelRatio=2;
  const r = new Renderer(canvas);
  r.resize(80,50);
  assert.equal(canvas.width,780);
  assert.equal(canvas.height,1080);
  r.zoom(40);
  r.pan(30,-40);
  assert.deepEqual(r.eventToCell({clientX:7+r.x+40*39.5,clientY:30+r.y+40*25.5}),{x:39,y:25});
  r.pan(Infinity,-Infinity);
  assert.equal(r.x,0);
  assert.equal(r.y,540-50*40);
  r.fit();
  assert.ok(r.x>=0 && r.y>=0 && r.cellSize*80<=390);
  assert.notEqual(r.colorFor(12),r.colorFor(0));
});

const sample = {id:'legacy',name:'旧模板',cells:[[0,0],[1,1]]};
test('兼容 v1，v2 多色往返和删除不更改原始备份', () => {
  const raw=JSON.stringify([sample]);
  const db=storage({[old]:raw});
  const store=new Store();
  assert.deepEqual(store.get('legacy'),sample);
  const grid=new Grid(5,4,4);
  grid.set(3,2,2); grid.set(4,3,3);
  const t=store.add('彩色',Store.capture(grid),'langton-ant');
  assert.equal(store.pending,false);
  assert.deepEqual(new Store().get(t.id).cells,[[0,0,2],[1,1,3]]);
  store.remove('legacy');
  assert.equal(new Store().get('legacy'),undefined);
  assert.equal(db.get(old),raw);
  assert.equal(JSON.parse(db.get(key)).length,1);
});

test('损坏、重复和错误类型的数据不能覆盖原件', () => {
  for (const raw of ['null','{','{}','[null]',JSON.stringify([sample,sample]),
    JSON.stringify([sample,{id:'bad',name:'bad',cells:[[0,1,256]]}])]) {
    const db=storage({[key]:raw});
    const store=new Store();
    assert.ok(store.warning && store.locked);
    if(raw.includes('legacy')) assert.equal(store.get('legacy').name,'旧模板');
    store.add('本页',[[1,1]]);
    assert.equal(db.get(key),raw);
    assert.ok(store.pending);
  }
});

test('配额不足可以重试，成功后读回核对', () => {
  storage();
  const set=localStorage.setItem;
  localStorage.setItem=()=>{throw Error('quota');};
  const store=new Store();
  const t=store.add('待保存',[[0,0]]);
  assert.ok(store.pending && store.warning);
  localStorage.setItem=set;
  assert.ok(store.save());
  assert.equal(store.warning,'');
  assert.equal(new Store().get(t.id).name,'待保存');
});

test('另一页面已修改时保护较新的版本', () => {
  storage();
  const first=new Store(), stale=new Store();
  first.add('其他页面',[[0,0]]);
  stale.add('待导出',[[0,1]]);
  assert.equal(stale.locked,true);
  assert.equal(new Store().all()[0].name,'其他页面');
});

test('读写被阻止或写入未生效时保持警告', () => {
  storage();
  localStorage.getItem=()=>{throw Error('blocked');};
  assert.ok(new Store().locked);
  storage();
  localStorage.setItem=()=>{};
  const store=new Store();
  store.add('未写入',[[0,0]]);
  assert.ok(store.locked && store.pending);
});

test('指针缩放锚定当前格，适应窗口仍完整显示',()=>{
  const box={left:10,top:50,width:800,height:600};
  const r=new Renderer({getContext:()=>({setTransform(){}}),getBoundingClientRect:()=>box});
  r.resize(80,60);
  const e={clientX:243,clientY:195};
  const pos=r.eventToCell(e);
  r.zoom(30,e);
  assert.deepEqual(r.eventToCell(e),pos);
  r.fit();
  assert.deepEqual([r.x,r.y,r.cellSize],[0,0,10]);
});

test('图案备份合并时跳过重复内容、保留同名 ID、拒绝超限',()=>{
  storage();
  const store=new Store();
  const records=Store.validateBackup([sample,{...sample,cells:[[4,6,3],[7,8,2]]}]);
  assert.equal(store.merge(records),2);
  assert.equal(store.merge(records),0);
  const again=new Store().all();
  assert.equal(again.length,2);
  assert.notEqual(again[0].id,again[1].id);
  assert.deepEqual([again[1].width,again[1].height],[4,3]);
  const [large]=Store.validateBackup([{...sample,cells:[[0,0],[2047,2047]]}]);
  assert.deepEqual([large.width,large.height],[2048,2048]);
  assert.throws(()=>Store.validateBackup([{...sample,cells:[[0,0],[2047,2048]]}]));
  assert.throws(()=>Store.validateBackup([{...sample,cells:[[0,0,256]]}]));
});
