// 轻量 DOM 桩只负责检查脚本依赖、事件接线和调度。真实布局另由 browser.js 验证。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const noop = () => {};
const ctx = {fillRect:noop, beginPath:noop, moveTo:noop, lineTo:noop, stroke:noop, setTransform:noop};
class Element {
  constructor() {
    this.children = [];
    this.value = '';
    this.classList = {toggle:noop};
  }
  append(...items) { this.children.push(...items); }
  add(item) { this.append(item); }
  replaceChildren() { this.children = []; }
  setAttribute(key, value) { this[key] = value; }
  removeAttribute(key) { delete this[key]; }
  getContext() { return ctx; }
  getBoundingClientRect() { return {left:0, top:0, width:800, height:500}; }
  setPointerCapture() {}
  focus() {}
}
const elements = new Map();
for (const [,id] of html.matchAll(/\bid="([^"]+)"/g)) {
  assert.ok(!elements.has(id), 'duplicate id ' + id);
  elements.set(id, new Element());
}
const $ = id => {
  assert.ok(elements.has(id), 'missing #' + id);
  return elements.get(id);
};
$('speed').value = '12';
const handlers = {};
let frame;
const box = vm.createContext({
  document: {body:new Element(),getElementById:$, createElement:()=>new Element()},
  window: {devicePixelRatio:2, matchMedia:()=>({matches:false,addEventListener:noop}),
    addEventListener:(name,fn)=>{handlers[name]=fn;}},
  Option: class { constructor(text, value) { this.text=text; this.value=value; } },
  ResizeObserver: class { observe() {} },
  localStorage: {getItem:()=>null},
  requestAnimationFrame: cb => { frame=cb; },
});
for (const [,src] of html.matchAll(/<script src="([^"]+)"/g)) {
  vm.runInContext(fs.readFileSync(path.join(root,src), 'utf8'),box,{filename:src});
}
handlers.DOMContentLoaded();
const app = box.window.app;
assert.equal($('rule-select').children.length,5);
assert.equal($('ca-canvas').width,1600);
$('blank').onclick();
const pointer = {isPrimary:true,button:0,clientX:105,clientY:105,pointerId:1};
$('ca-canvas').onpointerdown(pointer);
handlers.pointermove({...pointer,clientX:105+10*app.renderer.cellSize});
handlers.pointercancel(pointer);
handlers.pointermove({...pointer,clientX:605});
assert.equal(app.automaton.population,11);
$('ca-canvas').onmousedown(pointer);
handlers.mousemove({...pointer,buttons:1,clientX:105+10*app.renderer.cellSize});
handlers.mouseup();
assert.equal(app.automaton.population,0, '仅有鼠标事件时能反向擦除');
$('ca-canvas').onpointerdown(pointer);
$('ca-canvas').onmousedown(pointer);
handlers.pointerup(pointer);
handlers.mouseup();
assert.equal(app.automaton.population,1, '兼容事件不重复落笔');
$('btn-reset').onclick();
$('patterns-toggle').onclick();
assert.equal($('pattern-list').children.length,36);
$('pattern-list').children[0].children[0].onclick();
assert.equal(app.automaton.population,5);
$('btn-play').onclick();
frame(0); frame(84);
assert.equal(app.automaton.generation,1);
frame(60000);
assert.equal(app.automaton.generation,2, '后台恢复限制补算');
$('btn-step').onclick();
assert.equal(app.running,false);
assert.equal(app.automaton.generation,3);
$('zoom').oninput({target:{value:40}});
app.resize();
assert.equal(app.automaton.generation,3);
assert.equal(app.automaton.population,5);
$('rule-select').value='langton-ant';
$('rule-select').onchange();
$('btn-step').onclick();
assert.equal(app.automaton.generation,4);
assert.match($('stat-info').textContent,/蚂蚁/);
console.log('PASS DOM: index scripts, drawing, cancellation, playback, resume, zoom, rule switch');
