// 轻量 DOM 桩只负责检查脚本依赖、事件接线和调度。真实布局另由 browser.js 验证。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const noop = () => {};
const ctx = {fillRect:noop,strokeRect:noop,clearRect:noop,beginPath:noop,closePath:noop,moveTo:noop,lineTo:noop,
  arc:noop,stroke:noop,fill:noop,save:noop,restore:noop,translate:noop,scale:noop,setLineDash:noop,fillText:noop,setTransform:noop};
class Element {
  constructor() {
    this.children = [];
    this.value = '';
    this.dataset = {};
    this.style = {setProperty:noop};
    this.classList = {toggle:noop};
  }
  append(...items) { this.children.push(...items); }
  add(item) { this.append(item); }
  addEventListener() {}
  get firstElementChild() { return this.children[0]; }
  get valueAsNumber() { return Number(this.value); }
  getAttribute(key) { return this[key]; }
  querySelector(name) { return name==='small' ? this.firstElementChild : null; }
  showModal() { this.open=true; }
  close() { this.open=false; }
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
let rafSeq=0;
const rafs=new Map();
const runFrames=ts=>{const batch=[...rafs.values()];rafs.clear();for(const cb of batch)cb(ts);};
const box = vm.createContext({
  performance:{now:()=>0},
  document: {body:new Element(),getElementById:$, createElement:()=>new Element(),addEventListener:noop},
  window: {devicePixelRatio:2, matchMedia:()=>({matches:false,addEventListener:noop}),
    addEventListener:(name,fn)=>{handlers[name]=fn;}},
  Option: class { constructor(text, value) { this.text=text; this.value=value; } },
  ResizeObserver: class { observe() {} },
  localStorage: {getItem:()=>null},
  requestAnimationFrame: cb => {const id=++rafSeq;rafs.set(id,cb);return id;},
  cancelAnimationFrame: id=>rafs.delete(id),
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
runFrames(0); runFrames(84);
assert.equal(app.automaton.generation,1);
runFrames(60000);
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

// 挑战卡：盲测遮罩、锁定揭晓、错误导入保护、取消确认与纯文本附言。
app.challenges.open('life-split','default');
assert.equal($('challenge-window').open,true);
assert.equal($('challenge-clock').disabled,true);
assert.equal($('challenge-result').hidden,true);
$('challenge-guess-number').value='3';
$('challenge-predict-form').onsubmit({preventDefault:noop});
assert.equal($('challenge-result').hidden,false);
assert.equal($('challenge-clock').disabled,false);
$('challenge-clock').value='3';
$('challenge-clock').oninput();
assert.equal($('challenge-clock').value,3);
assert.equal($('challenge-paste').value!==undefined,true);
const beforeNote=$('challenge-status').textContent;
assert.equal(app.challenges.previewImportText('{broken'),false);
assert.equal(app.challenges.session.id,'life-split');
const good=box.window.CA.Challenge.serialize({cardId:'pendulum-split',variantKey:'counter',senderGuess:120,note:'<img src=x onerror=1>'});
assert.equal(app.challenges.previewImportText(good),true);
assert.equal(app.challenges.session.id,'life-split','确认前不替换当前挑战');
$('challenge-import-cancel').onclick();
assert.equal(app.challenges.locked,true);
app.challenges.previewImportText(good);
$('challenge-import-accept').onclick();
assert.equal(app.challenges.session.id,'pendulum-split');
assert.equal(app.challenges.locked,false);
assert.equal($('challenge-sender-note').textContent,'对方留言：“<img src=x onerror=1>”');
$('challenge-close').onclick();
assert.equal($('challenge-window').open,false);

// 走实际的实验台入口与图鉴对话框，避免只测纯函数而漏掉面板接线。
$('pick-study').append(new Element());
for(const k of ['a','b']){
  $('lab-side-'+k).append(new Element());
  Object.assign($('lab-canvas-'+k),{clientWidth:480,clientHeight:300});
}
box.window.location={hash:'#eca/atlas'};
app.lab.start();
assert.equal(app.lab.modal,'atlas');
assert.equal($('lab-atlas-open').hidden,false);
assert.equal($('atlas-grid').children.length,16);
assert.equal($('atlas-number').value,30);
const originalStudy=app.lab.study,originalText=originalStudy.export();
assert.equal(originalStudy.t,120);
$('atlas-next').onclick();
assert.equal($('atlas-number').value,32);
$('atlas-prev').onclick();
assert.equal($('atlas-number').value,16);
$('atlas-filter').value='same';
$('atlas-filter').onchange();
assert.equal($('atlas-grid').children.length,7);
assert.match($('atlas-reading').textContent,/逐格相同/);
$('atlas-grid').children[6].onclick();
assert.equal($('atlas-number').value,218);
$('atlas-bits').children[0].onclick();
assert.equal($('atlas-number').value,90);
assert.equal($('atlas-filter').value,'all');
$('atlas-bits').children[2].onclick();
assert.equal($('atlas-number').value,122);
assert.match($('atlas-reading').textContent,/第 2 步.*101/);
$('atlas-overlay').onclick();
assert.equal($('atlas-legend').hidden,false);
const jump=n=>{$('atlas-number').value=n;$('atlas-jump').onsubmit({preventDefault:noop});};
for(const n of ['',-1,0.5,256]){
  jump(n);
  assert.equal($('atlas-error').hidden,false);
  assert.equal($('atlas-title').textContent,'B · 规则 122');
}
jump(30);
$('atlas-mirror').onclick();
assert.equal($('atlas-number').value,86);
$('lab-close').onclick();
assert.equal(app.lab.study,originalStudy);
assert.equal(originalStudy.export(),originalText);
$('lab-atlas-open').onclick();
assert.equal($('atlas-number').value,30);
jump(122);
$('atlas-apply').onclick();
assert.equal(app.lab.modal,null);
assert.equal(app.lab.study.t,originalStudy.t);
assert.equal(app.lab.visible,'both');
assert.equal(app.lab.study.config.b,122);
assert.equal(box.window.CA.Study.read(app.lab.study.export()).study.config.b,122);
$('lab-find').onclick();
assert.equal(app.lab.study.t,2);
assert.match($('lab-data-b').textContent,/101 → 1/);
$('lab-atlas-open').onclick();
$('atlas-challenge').onclick();
assert.equal(app.lab.modal,null);
assert.equal(app.challenges.session.id,'eca-difference');
assert.equal($('challenge-result').hidden,true);
assert.equal($('challenge-clock').disabled,true);
assert.equal(JSON.parse($('challenge-json').value).guess,null);
assert.equal(app.lab.study.t,2);
// 用可控时钟检查普通动效，避免依赖运行机器速度。
$('challenge-guess-number').value=31;
$('challenge-lock').onclick();
assert.equal($('challenge-clock').value,0);
box.performance.now=()=>600;
runFrames(600);
assert.equal($('challenge-clock').value,16);
box.performance.now=()=>1200;
runFrames(1200);
assert.equal($('challenge-clock').value,32);
$('challenge-replay').onclick();
$('challenge-counter').onclick();
box.performance.now=()=>2400;
runFrames(2400);
assert.equal($('challenge-clock').value,0,'换题取消上一题正在播放的动画');
assert.equal($('challenge-live-metric').textContent,'');
box.window.matchMedia=query=>({matches:query.includes('prefers-reduced-motion')});
app.challenges.selectCard('eca-difference','default');
$('challenge-guess-number').value=31;
$('challenge-lock').onclick();
assert.equal($('challenge-clock').value,32);
assert.equal($('challenge-step-btn').disabled,true);
assert.match($('challenge-live-metric').textContent,/31 格不同/);
assert.match($('challenge-verdict').textContent,/精确命中/);
$('challenge-counter').onclick();
assert.equal(app.challenges.locked,false);
assert.equal($('challenge-clock').value,0);
assert.equal($('challenge-clock').disabled,true);
$('challenge-guess-number').value=0;
$('challenge-lock').onclick();
assert.equal($('challenge-clock').value,31);
assert.match($('challenge-live-metric').textContent,/0 格不同/);
assert.equal($('challenge-step-btn').disabled,false);
$('challenge-step-btn').onclick();
assert.match($('challenge-live-metric').textContent,/31 格不同/);
$('challenge-open-model').onclick();
assert.equal(app.lab.study.t,31,'复现题目指定帧，独立于手动回看的游标');
assert.equal(app.lab.study.config.b,122);
assert.equal($('challenge-window').open,false);
app.lab.open('map');
assert.equal($('lab-atlas-open').hidden,true);
app.challenges.open('fish-order','counter');
$('challenge-guess-number').value=34;
$('challenge-lock').onclick();
assert.equal($('challenge-clock').value,120);
$('challenge-close').onclick();
console.log('PASS DOM: index scripts, drawing, cancellation, playback, resume, zoom, rule switch, atlas, challenge relay, reduced motion and lab reproduction');
