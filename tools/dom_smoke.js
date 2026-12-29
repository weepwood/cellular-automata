/**
 * Headless smoke test —— 用最小 DOM/Canvas 桩加载全部前端脚本，
 * 构造 App 并模拟主要交互，捕获真实运行时错误（无需浏览器）。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

// ---------- 最小 DOM 桩 ----------
function makeEl(id) {
  const el = {
    id: id || '',
    value: '',
    textContent: '',
    checked: true,
    className: '',
    innerHTML: '',
    style: {},
    children: [],
    _listeners: {},
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); },
      contains(c) { return this._s.has(c); },
    },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(t, cb) { (this._listeners[t] = this._listeners[t] || []).push(cb); },
    removeEventListener() {},
    getContext() { return ctxStub(); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; },
    querySelector() { return null; },
  };
  return el;
}

function ctxStub() {
  const noop = () => {};
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 1,
    fillRect: noop, clearRect: noop, beginPath: noop,
    moveTo: noop, lineTo: noop, stroke: noop, setTransform: noop,
  };
}

const elements = {};
function getEl(id) { return (elements[id] = elements[id] || makeEl(id)); }

const documentStub = {
  getElementById: (id) => getEl(id),
  createElement: () => makeEl(),
  createTextNode: () => ({ nodeType: 3 }),
  addEventListener: () => {},
};

// ---------- window / globals ----------
global.window = global;
Object.defineProperty(global, 'localStorage', { value: {getItem: () => null, setItem() {}} });
global.document = documentStub;
global.devicePixelRatio = 2;
global.innerWidth = 1440;
global.innerHeight = 900;
const rafQueue = [];
global.requestAnimationFrame = (cb) => { rafQueue.push(cb); return rafQueue.length; };
global.addEventListener = () => {};
global.alert = (m) => { throw new Error('alert called: ' + m); };
global.setTimeout = (fn) => 0; // 防抖不真正触发
global.clearTimeout = () => {};

// ---------- 加载脚本（顺序同 index.html） ----------
const files = [
  'src/core/Grid.js',
  'src/core/RuleEngine.js',
  'src/core/Automaton.js',
  'src/rules/registry.js',
  'src/rules/LifeGameRule.js',
  'src/rules/LangtonsAntRule.js',
  'src/rules/LifeLikeVariants.js',
  'src/templates/library.js',
  'src/templates/TemplateManager.js',
  'src/ui/Renderer.js',
  'src/ui/App.js',
];

for (const f of files) {
  const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
  vm.runInThisContext(code, { filename: f });
}

// ---------- 运行 ----------
try {
  console.log('CA keys:', Object.keys(global.CA).join(', '));
  const app = new global.CA.App();
  console.log('App 构造成功。cols/rows =', app.cols, app.rows);

  // 模拟一次绘制点击
  app.onMouseDown({ clientX: 100, clientY: 100 });
  console.log('绘制点击 OK，存活数 =', app.automaton.population);

  // 模拟运行若干帧
  app.togglePlay();
  for (let t = 16; t <= 160; t += 16) app.loop(t);
  console.log('运行若干帧 OK，代数 =', app.automaton.generation, '存活 =', app.automaton.population);

  // 切换规则
  app.initRule('langton-ant', { turns: 'RL' });
  for (let t = 176; t <= 360; t += 16) app.loop(t);
  console.log('切换兰顿蚂蚁 OK，代数 =', app.automaton.generation);

  // 缩放
  app.cellSize = 20;
  app.fitToViewport();
  console.log('缩放铺满 OK，cols/rows =', app.cols, app.rows);

  // 模版生成
  app.initRule('life', {});
  app.placeCells([[1,0],[2,1],[0,2],[1,2],[2,2]]);
  console.log('模版生成 OK，存活 =', app.automaton.population);

  console.log('\n✅ SMOKE TEST PASSED —— 前端脚本可正常初始化与交互');
} catch (e) {
  console.error('\n❌ 运行时错误：', e && e.stack ? e.stack : e);
  process.exit(1);
}
