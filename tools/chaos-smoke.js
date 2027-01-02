'use strict';
// 走真实挑战、实验台和子窗口事件。两个窗口各自加载脚本，消息只传可复制的数据。
const vm=require('node:vm'),assert=require('node:assert/strict');
const {inspect}=require('./startup'),fixture=require('./dom-fixture'),{museum}=require('./arrow-smoke');
const find=(el,id)=>el.id===id?el:el.children.map(child=>find(child,id)).find(Boolean);

function check(entry){
  const {html,boot}=inspect(entry);
  const start=fixture.labStart(html,boot.map(s=>new vm.Script(s.code,{filename:s.src||entry})));
  const {app,$,box,handlers,Element}=start('#pendulum',true);
  const {lab,challenges}=app;
  const incoming=[];
  class Child extends Element{
    constructor(){super();this.classList.remove=()=>{};}
    querySelector(selector){return selector.startsWith('#')?item(selector.slice(1)):super.querySelector(selector);}
  }
  const hall=museum({entry,embedded:box.window.embeddedMuseum,Element:Child,Path2D:box.Path2D,send:m=>incoming.push(m)});
  const item=id=>find(hall.$('content'),id);
  const source=$('museum-frame').contentWindow={postMessage:data=>hall.receive(structuredClone(data))};
  const panel=$('museum-window'),enter=()=>$('museum-open').click();
  const receive=data=>handlers.message({source,data});
  panel.close=()=>{panel.open=false;panel.onclose();};
  const study=lab.study;
  lab.seek(240);lab.layout('b');
  const original=study.export();
  enter();receive(incoming.shift());
  assert.ok(panel.open);
  hall.receive({type:'mv:open',key:'pendulum'});
  hall.$('capture').click();
  assert.equal(item('trace-sample').dataset.source,'exhibit');
  assert.match(item('trace-sample').getAttribute('aria-valuetext'),/第 205 步.*8\.20 秒/);
  item('capture-lab').click();
  const labSample=()=>item('trace-sample');
  const show=()=>labSample().getAttribute('aria-valuetext');
  assert.equal(labSample().dataset.source,'lab');
  assert.equal(Number(labSample().value),400);
  assert.match(show(),/第 240 步.*9\.60 秒/);
  item('seconds-8').click();assert.equal(Number(labSample().max),800);
  labSample().value=0;labSample().oninput();assert.match(show(),/第 40 步.*1\.60 秒/);
  labSample().value=799;labSample().oninput();assert.match(show(),/第 239 步 \+ 3\/4.*9\.59 秒/);
  assert.equal(study.export(),original);

  // 外层直接关闭时子窗口的取线对话框仍开着。回退、换侧、重新进入应替换旧终点。
  panel.close();lab.layout('a');lab.seek(17);enter();
  const trace=hall.child.MV.labTrace;
  assert.deepEqual([trace.step,trace.angle,trace.side,trace.points.length],[17,120,0,69]);
  assert.equal(Number(labSample().max),68);
  assert.match(show(),/第 17 步.*0\.68 秒/);
  const [x,y]=study.history.current[0].path.at(-1).slice(2);
  assert.ok(show().includes('x '+x.toFixed(6)+'，y '+y.toFixed(6)));
  panel.close();lab.update({a:0,b:0,start:'down'},16);enter();
  assert.ok(item('to-drawing').disabled);
  assert.match(show(),/第 16 步.*0\.64 秒.*y 2\.000000/);
  panel.close();lab.seek(0);enter();
  assert.equal(hall.child.MV.labTrace,null);
  assert.ok(!item('from-lab')&&!labSample());
  hall.$('close').click();
  panel.close();
  lab.install(study,16);lab.layout('both');$('lab-readout-open').click();
  assert.equal(lab.readout.side,0);
  $('lab-readout-body').children[0].children[0].children[1].click();
  assert.equal(lab.readout.side,1);
  enter();assert.equal(hall.child.MV.labTrace.side,1);
  hall.receive({type:'mv:open',key:'pendulum'});
  hall.$('capture').click();
  receive({type:'mv:pendulum',step:1201,a:122,b:122.5});
  receive({type:'mv:pendulum',step:1,a:122,b:Infinity});
  assert.ok(panel.open&&study===lab.study);
  item('trace-replay').click();
  const msg=incoming.find(m=>m?.type==='mv:pendulum');
  assert.ok(msg);
  receive(msg);
  assert.ok(!panel.open);
  assert.deepEqual([...lab.study.params,lab.study.t],[122,122.5,205]);
  assert.equal(lab.visible,'a');

  // 盲猜入口仅打开原模型，揭晓后的明确替换才应用复现配方。
  challenges.open('pendulum-split','closer');
  assert.equal($('challenge-live-metric').textContent,'');
  assert.doesNotMatch($('challenge-open-model').textContent,/214/);
  const before=lab.study.export();
  $('challenge-open-model').click();assert.equal(lab.study.export(),before);
  for(const [id,variant,step] of [
    ['pendulum-split','default',156],['pendulum-split','closer',214],['pendulum-split','counter',300],
    ['lorenz-threshold','default',213],['lorenz-threshold','west',134],['lorenz-threshold','counter',400]
  ]){
    challenges.open(id,variant);
    assert.equal($('challenge-live-metric').textContent,'');
    $('challenge-guess-number').value=0;$('challenge-lock').click();
    const session=challenges.session;
    assert.equal(session.revealStep(),step);
    assert.ok($('challenge-open-model').textContent.includes('第 '+step+' 步'));
    $('challenge-open-model').click();
    assert.equal(lab.study.t,step);
    assert.equal(lab.study.export(),session.recipe);
    const model=lab.study.id;
    const result=box.window.CA.readouts[model](lab.study,1);
    assert.equal(result.first,session.evaluate().answer||null);
    for(const row of result.rows)assert.equal(row.distance,session.frames[row.step].distance);
  }
  console.log('PASS DOM: chaos card replay, scope of lab trace, quarter-step cursor, exhibit handoff and rewind');
}
if(require.main===module)check(process.argv[2]||process.cwd());
module.exports=check;
