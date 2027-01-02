'use strict';
// 三种交付形式共用。按 HTML 中的分组装配按钮，隐藏的菜单项不能经测试助手直接点击。
const assert=require('node:assert/strict'),vm=require('node:vm');
const fixture=require('./dom-fixture'),{inspect}=require('./startup');

module.exports=function check(entry){
  const {html,boot}=inspect(entry);
  const scripts=boot.map(s=>new vm.Script(s.code,{filename:s.src||entry}));
  // 导航只验证扫描的开关和默认种子。实际逐格计算在 scan-stability-smoke 中调度。
  scripts.unshift(new vm.Script('var setTimeout=requestAnimationFrame,clearTimeout=cancelAnimationFrame;'));
  // 直达只验落点。长演化在第一个时间片后让出，避免用静止的模拟时钟算完整段动画。
  const start=fixture.labStart(html,[new vm.Script('let now=0;performance.now=()=>now+=10;'),...scripts]);
  const main=html.match(/<nav aria-label="主导航">([\s\S]+?)<\/nav>/)[1];
  assert.deepEqual([...main.matchAll(/<button[^>]*>([^<]+)<\/button>/g)].map(m=>m[1]),['探索','实验','挑战']);
  assert.match(html,/id="find-any" role="combobox"/);
  assert.match(html,/id="find-any"[^>]*aria-keyshortcuts="\/"/);

  function home(width){
    const {box,$,handlers,Element,scroll}=fixture.explore(html);
    const doc=box.document,events={},sections=['all','lab','museum'].map(section=>{
      const b=section==='museum'?$('explore-museum'):new Element();
      b.dataset.section=section;return b;
    });
    $('explore').querySelectorAll=()=>sections;
    box.location.hash='#explore';
    box.window.innerWidth=width;box.window.innerHeight=width===667?375:844;
    box.matchMedia=box.window.matchMedia=q=>({matches:q.includes('prefers-reduced-motion')||
      q.includes('max-width: 540')&&width<=540||q.includes('min-width: 980')&&width>=980,addEventListener(){}});
    for(const k of ['a','b']){
      $('lab-side-'+k).append(new Element());
      Object.assign($('lab-canvas-'+k),{clientWidth:440,clientHeight:300});
    }
    const body=new Element();
    $('challenge-window').querySelector=()=>body;
    for(const [,id] of html.matchAll(/<[^>]+\bid="([\w-]+)"[^>]*\shidden(?:\s|>)/g))$(id).hidden=true;
    const listen=doc.addEventListener;
    doc.addEventListener=(name,fn)=>{
      if(['focusin','pointerdown','keydown'].includes(name))(events[name]??=[]).push(fn);
      else listen(name,fn);
    };
    const dispatch=(name,target)=>events[name].forEach(fn=>fn({target}));
    function menu(prefix){
      const trigger=$(prefix+'-more'),panel=$(prefix+'-menu');
      const region=html.split('id="'+prefix+'-menu"')[1].split(prefix==='lab'?'</nav>':'<div class="portal-scroll">')[0];
      const group=region.split('id="study-tools"')[1]?.split('</div>')[0]||'';
      const buttons=[...region.matchAll(/<button id="([\w-]+)"/g)].map(([,id])=>{
        const b=$(id);
        b.closest=selector=>selector==='button'?b:null;
        b.getClientRects=()=>panel.hidden||b.hidden||group.includes('id="'+id+'"')&&$('study-tools').hidden?[]:[{}];
        return b;
      });
      trigger.contains=target=>target===trigger;
      trigger.getBoundingClientRect=()=>({bottom:48,right:width-10});
      panel.contains=target=>buttons.includes(target);
      panel.querySelectorAll=()=>buttons;
      let capture;
      panel.addEventListener=(name,fn,first)=>{if(name==='click'&&first)capture=fn;};
      function key(key,flags={}){
        const target=doc.activeElement,e={key,target,...flags,stopPropagation(){this.stopped=true;},preventDefault(){this.defaultPrevented=true;}};
        (target===trigger?trigger:panel).onkeydown(e);
        if(!e.stopped)events.keydown.forEach(fn=>fn(e));
        return !!e.defaultPrevented;
      }
      function open(){
        assert.ok(panel.hidden);
        trigger.click();
        assert.equal(trigger['aria-expanded'],'true');
        assert.ok(!panel.hidden&&buttons.includes(doc.activeElement));
      }
      function choose(id){
        const target=$(id);
        assert.ok(buttons.includes(target)&&target.getClientRects().length,'不可见菜单项 '+id);
        capture({target});
        assert.ok(panel.hidden&&trigger['aria-expanded']==='false');
        assert.equal(doc.activeElement,trigger);
        target.click();
      }
      return {open,key,choose,trigger,panel};
    }
    const portal=menu('explore'),lab=menu('lab');
    for(const script of scripts)script.runInContext(box);
    handlers.DOMContentLoaded();
    const app=box.window.app,focus=id=>assert.equal(doc.activeElement,$(id),id);
    const count=n=>assert.equal($('exhibits').children.length,n);
    assert.ok($('explore').open&&$('first-routes').hidden&&$('categories').hidden);
    count(34);
    portal.open();focus('explore-museum');
    assert.ok(!portal.key('ArrowDown',{isComposing:true}));focus('explore-museum');
    portal.key('ArrowDown');focus('open-routes');
    portal.key('End');focus('open-art');
    portal.key('ArrowDown');focus('explore-museum');
    portal.key('ArrowUp');focus('open-art');
    assert.ok(portal.key('Escape'));focus('explore-more');
    assert.ok(portal.panel.hidden&&$('explore').open);
    portal.open();dispatch('pointerdown',$('launch'));assert.ok(portal.panel.hidden);
    portal.open();dispatch('focusin',$('find-any'));assert.ok(portal.panel.hidden);
    portal.open();portal.choose('explore-museum');count(12);
    $('topic-toggle').click();assert.ok(!$('categories').hidden);
    $('categories').children.find(b=>b.dataset.topic==='walk').click();count(4);
    assert.ok($('categories').hidden);focus('topic-toggle');
    scroll.scrollTop=115;
    $('find-any').click();assert.equal($('find-list').children.length,12);
    $('find-back').click();count(4);assert.equal(scroll.scrollTop,115);
    const cards=$('exhibits').children.slice();
    portal.open();portal.choose('open-routes');focus('route-growth');
    assert.ok(!$('first-routes').hidden);
    $('route-space').click();focus('route-title');
    $('explore').oncancel({preventDefault(){}});focus('route-space');
    $('explore').oncancel({preventDefault(){}});focus('explore-more');
    assert.ok($('first-routes').hidden);
    count(4);assert.ok(cards.every((card,i)=>$('exhibits').children[i]===card));
    assert.equal(scroll.scrollTop,115);
    sections[1].click();count(22);
    sections[0].click();count(34);
    portal.open();portal.choose('open-tasks');assert.ok($('task-window').open);
    app.tasks.close();
    assert.ok(!$('explore').querySelector('.feature').hidden);
    assert.equal($('feature-title').textContent,'洛伦兹吸引子');
    $('next-feature').click();assert.equal($('feature-title').textContent,'无限双曲空间');
    $('next-feature').click();assert.equal($('feature-title').textContent,'一条线的旅行');
    $('next-feature').click();
    $('launch').click();assert.equal(app.lab.study.id,'lorenz');
    assert.ok(!$('study-tools').hidden&&!$('lab-readout-open').hidden&&$('lab-atlas-open').hidden);
    assert.ok($('lab-readout').hidden&&$('lab-readout-body').hidden);
    lab.open();lab.choose('lab-readout-open');focus('lab-readout-toggle');
    assert.match($('lab-readout-label').textContent,/首次越阈/);
    $('lab-readout-toggle').click();focus('lab-more');
    const initial=app.lab.study.export();
    let picker=true;
    $('lab-nav').matches=selector=>selector===':popover-open'&&picker;
    $('lab-nav').hidePopover=()=>{picker=false;};
    lab.open();focus('lab-guide');assert.equal(picker,false);
    lab.key('End');focus('lab-tasks');
    lab.key('Home');focus('lab-guide');
    lab.key('Escape');focus('lab-more');
    lab.open();lab.key('/');focus('find-any');
    assert.equal($('find-list').children.length,57);
    $('return-scene').click();
    for(const [id,modal] of [['lab-guide','settings'],['lab-files','storage'],['lab-scan','map']]){
      lab.open();lab.choose(id);assert.equal(app.lab.modal,modal);
      app.lab.close();
    }
    assert.equal(app.lab.study.export(),initial);
    app.lab.open('eca',8);
    lab.open();lab.choose('lab-atlas-open');assert.equal(app.lab.modal,'atlas');app.lab.close();
    app.lab.open('sand',8);
    lab.open();lab.choose('lab-readout-open');focus('lab-readout-toggle');
    assert.ok(!$('lab-readout').hidden&&!$('lab-readout-body').hidden);
    $('lab-readout-toggle').click();focus('lab-more');
    assert.ok($('lab-readout').hidden);
    $('lab-home').click();
    assert.ok(!app.lab.active&&$('study-tools').hidden);
    lab.open();focus('museum-open');lab.choose('lab-routes');focus('route-growth');
    $('return-scene').click();
    $('lab-challenge').click();assert.ok($('challenge-window').open&&!app.challenges.locked);
    return box.window;
  }

  const {CA,MV}=home(320);
  for(const width of [390,667,820,1440])home(width);
  const direct=hash=>start('#'+hash);
  for(const id of CA.catalog.labOrder){
    const {app,$}=direct(id);
    assert.ok(app.lab.active&&!$('explore').open&&app.lab.study.id===id,id);
    assert.equal(!$('lab-readout-open').hidden,['sand','fire','random-walk','lorenz','pendulum'].includes(id));
  }
  for(const {id} of CA.Challenge.cards){
    const {app,$}=direct('challenges/'+id);
    assert.ok($('challenge-window').open&&!app.challenges.locked&&app.challenges.session.id===id,id);
  }
  for(const key of [...MV.halls.map(h=>h.key),'arrow','journey','resume']){
    const {handlers,$}=direct('mathverse/'+key);
    const messages=[],source=$('museum-frame').contentWindow={postMessage:m=>messages.push(m)};
    handlers.message({source,data:'mv:ready'});
    assert.equal(messages.find(m=>m.type==='mv:open').key,key);
  }
  for(const tool of ['atlas','witness'])assert.equal(direct('eca/'+tool).app.lab.modal,tool);
  assert.equal(direct('rd/stability').app.lab.scan.run.repeats,5);
  assert.equal(direct('network-bridge/post').app.lab.study.config.b,5);
  for(let n=0;n<=4;n++)assert.equal(direct('mobius/'+n).app.lab.study.config.b,n);
  assert.equal(direct('search').$('find-list').children.length,57);
  for(const hash of ['journey','mathverse'])assert.ok(direct(hash).$('museum-window').open);
  assert.ok(direct('challenges').$('challenge-window').open);
  for(const key of ['','/pendulum','/order','/paper','/route/forest,maze'])assert.ok(direct('tasks'+key).$('task-window').open);
  console.log('PASS DOM: compact navigation, both menus, focus and return at 5 widths, 21 lab / 15 challenge / 12 hall deep links, tools, tasks and 57 search entries');
};
