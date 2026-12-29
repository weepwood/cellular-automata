/**
 * 核心引擎自检测试（Node 运行，无需浏览器）
 * 验证：邻居计数、生命游戏规则、经典图案（闪烁器/方块）、高斯帕枪发射滑翔机、
 * 兰顿蚂蚁运行、B/S 规则解析、所有规则可正常实例化。
 *
 * 运行：node tools/selftest.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

// 让浏览器风格的 IIFE（依赖 window.CA）可在 Node 中加载
global.window = global;
const base = path.join(__dirname, '..', 'src');
const files = [
  'core/Grid.js', 'core/RuleEngine.js', 'core/Automaton.js',
  'rules/registry.js', 'rules/LifeGameRule.js', 'rules/LangtonsAntRule.js', 'rules/LifeLikeVariants.js',
  'templates/library.js', 'templates/TemplateManager.js',
];
files.forEach(f => { (0, eval)(fs.readFileSync(path.join(base, f), 'utf8')); });
const CA = global.CA;

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('  ✓ ' + name); }
  else { failed++; console.log('  ✗ ' + name); }
}

// 工具：放置 cells 到网格（带偏移）
function place(grid, cells, ox = 0, oy = 0) {
  cells.forEach(([x, y]) => grid.set(ox + x, oy + y, 1));
}
console.log('\n[1] 邻居计数（Moore 8 邻域，环绕）');
{
  const g = new CA.Grid(5, 5);
  g.set(2, 2, 1); g.set(1, 1, 1); g.set(3, 2, 1);
  // (2,2) 自身不计入邻居；其邻居中存活的是 (1,1) 与 (3,2)
  check('中心 (2,2) 邻居数=2', g.countLiveNeighbors(2, 2, true) === 2);
  g.clear();
  place(g, [[4,4],[4,0],[0,4]]);
  check('环绕：左上角有三个对侧邻居', g.countLiveNeighbors(0, 0, true) === 3);
  check('关闭环绕：左上角无邻居', g.countLiveNeighbors(0, 0, false) === 0);
}

console.log('\n[2] 内置图案的周期、平移和发射行为');
for (const [id, test] of require('./patterns')(CA)) {
  try {
    test();
    check(id, true);
  } catch (err) {
    check(id + ' ' + err.message, false);
  }
}

console.log('\n[3] 兰顿蚂蚁：agent 规则可运行并移动');
{
  const auto = new CA.Automaton(101, 101, CA.RuleRegistry.create('langton-ant', { turns: 'RL' }), { wrap: true });
  const sx = auto.state.x, sy = auto.state.y;
  for (let i = 0; i < 200; i++) auto.step();
  check('蚂蚁位置已改变', auto.state.x !== sx || auto.state.y !== sy);
  check('已留下轨迹 (种群>0, 实际=' + auto.population + ')', auto.population > 0);
  check('stateInfo 返回中文信息', /蚂蚁/.test(auto.rule.stateInfo(auto.state)));
}

console.log('\n[4] 广义兰顿蚂蚁：多色转向序列');
{
  const auto = new CA.Automaton(60, 60, CA.RuleRegistry.create('langton-ant', { turns: 'LLRR' }), { wrap: true });
  check('颜色数=4', auto.rule.states === 4);
  for (let i = 0; i < 100; i++) auto.step();
  check('多色蚂蚁运行无异常 (种群=' + auto.population + ')', auto.population > 0);
}

console.log('\n[5] B/S 规则解析（含简写）');
{
  const a = CA.RuleRegistry.create('life', { rule: 'B3/S23' });
  check('B3/S23 -> birth{3},survival{2,3}', a.birth.has(3) && a.survival.has(2) && a.survival.has(3));
  const b = CA.RuleRegistry.create('life', { rule: '23/3' });
  check('23/3 简写等价', b.birth.has(3) && b.survival.has(2) && b.survival.has(3));
}

console.log('\n[6] 所有注册规则可实例化且含元数据');
{
  CA.RuleRegistry.all().forEach(RC => {
    const r = CA.RuleRegistry.create(RC.id);
    check(RC.id + ' 实例化 & 有 meta.name', !!r && !!RC.meta.name);
  });
}

console.log('\n[7] 衍生生命游戏类规则可运行');
{
  ['seeds', 'highlife', 'daynight'].forEach(id => {
    const auto = new CA.Automaton(40, 40, CA.RuleRegistry.create(id), { wrap: true });
    place(auto.grid, [[1,1],[2,1],[1,2],[2,2]]);
    let ok = true;
    try { for (let i = 0; i < 10; i++) auto.step(); } catch (e) { ok = false; }
    check(id + ' 运行 10 代无异常', ok);
  });
}

console.log('\n[8] 连续绘制与规则状态转换');
{
  const g=new CA.Grid(10,10,2);
  g.paintLine(0,0,9,9,1);
  check('对角线连续绘制 10 格',g.population()===10);
  g.paintLine(9,9,0,0,0);
  check('反向擦除',g.population()===0);
  const auto=new CA.Automaton(10,10,CA.RuleRegistry.create('langton-ant',{turns:'LLRR'}));
  auto.grid.set(0,0,3);auto.setRuleKeepGrid(CA.RuleRegistry.create('life'));
  check('规则切换后状态在合法范围内',auto.grid.get(0,0)<2);
}
console.log('\n========================================');
console.log(`结果：通过 ${passed} / ${passed + failed}`);
console.log('========================================\n');
process.exit(failed ? 1 : 0);
