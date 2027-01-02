'use strict';
// 运行展馆真实脚本和 Visit 事件接线，让内嵌展馆与外层挑战通过原有消息协议交接。
const assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const {inspect}=require('./startup');

function museum({entry,embedded,Element,send,Path2D}){
  const {html,boot}=embedded?
    {html:embedded,boot:[...embedded.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>({code:m[1]}))}:
    inspect(path.join(entry,'mathverse.html'));
  const elements=new Map(),listeners={},documentEvents={},noop=()=>{};
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){
    assert.ok(!elements.has(id),'展馆 ID 重复 '+id);
    elements.set(id,new Element());
  }
  const $=id=>{assert.ok(elements.has(id),'展馆缺少 '+id);return elements.get(id);};
  $('trace').append(new Element());
  $('next').querySelector=()=>new Element();
  const heading=new Element(),modal=new Element();
  const motion={matches:false},location={hash:send?'':'#arrow',search:''};
  Object.assign($('arrow-map'),{clientWidth:550,clientHeight:480});
  let frame,time=0;
  const parent={postMessage:msg=>send(msg)};
  const receive=data=>listeners.message({source:parent,data});
  const child={name:send?'mathverse':'',devicePixelRatio:1,addEventListener:(name,fn)=>{listeners[name]=fn;}};
  child.parent=send?parent:child;
  const document={
    body:new Element(),getElementById:$,createElement:()=>new Element(),createElementNS:()=>new Element(),
    querySelector:selector=>selector==='dialog'?modal:selector==='h1'?heading:new Element(),
    querySelectorAll:()=>[],addEventListener:(name,fn)=>(documentEvents[name]??=[]).push(fn)
  };
  for(const el of elements.values()){
    el.focus=()=>{document.activeElement=el;};
    el.click=()=>{if(!el.disabled)el.onclick?.({preventDefault:noop});};
  }
  $('arrow-map').closest=()=>null;
  document.body.classList.contains=()=>false;
  const context=vm.createContext({window:child,document,location,devicePixelRatio:1,Path2D,
    performance:{now:()=>time},URLSearchParams,matchMedia:()=>motion,
    requestAnimationFrame:fn=>{frame=fn;},ResizeObserver:class{observe(){}},clearTimeout:noop});
  for(const {code,src} of boot)vm.runInContext(code,context,{filename:src||'mathverse.html'});
  function press(key,flags={}){
      let handled=false;
      const event={key,target:{matches:()=>false,closest:()=>null},preventDefault(){handled=true;},...flags};
      for(const fn of documentEvents.keydown)fn(event);
      return handled;
  }
  return {child,$,receive,heading,location,motion,document,press,slash:flags=>press('/',flags),
    frames(n){for(let i=0;i<n;i++)frame(time+=50);},
    hide(){document.hidden=true;for(const fn of documentEvents.visibilitychange)fn();document.hidden=false;}
  };
}

function exercise(hall){
  const {heading,$,motion}=hall;
  const btn=id=>$('arrow-'+id),read=id=>btn(id).textContent,click=id=>btn(id).onclick();
  const key=key=>btn('window').onkeydown({key,target:hall.document.activeElement,preventDefault(){}});
  assert.equal(heading.textContent,'双曲几何城市');
  assert.ok(btn('window').open);
  assert.ok(hall.document.activeElement===btn('map'),'进图后空格应控制播放，方向键应移动图形');
  assert.equal(btn('launch').hidden,false);
  assert.equal(read('angle'),'0.00°');
  assert.equal(read('defect'),'33.86°');
  assert.equal(read('sum'),'146.14°');
  assert.equal(read('area'),'0.5909');
  key(' ');hall.frames(16);
  assert.equal(read('run'),'暂停');
  assert.notEqual(read('angle'),'0.00°');
  click('run');const paused=read('angle');hall.frames(6);assert.equal(read('angle'),paused);
  key('.');assert.equal(read('angle'),'-90.00°');
  click('step');click('step');
  assert.equal(read('angle'),'-33.86°');assert.equal(read('state'),'闭路转角');
  click('reverse');assert.equal(read('angle'),'+33.86°');assert.equal(read('route'),'A → C → B → A');
  click('flat');assert.equal(read('angle'),'0.00°');assert.equal(read('sum'),'180.00°');
  click('hyperbolic');click('square');assert.equal(read('angle'),'-53.13°');
  click('back');assert.equal(read('angle'),'0.00°');assert.equal(read('sum'),'—');
  click('triangle');btn('height').value='2';btn('height').oninput();assert.equal(read('angle'),'-15.28°');
  btn('size').value='1.5';btn('size').oninput();assert.ok(Number(read('area'))>.27);
  click('default');click('finish');
  key('ArrowLeft');assert.equal(read('angle'),'-33.86°');
  key('ArrowRight');assert.equal(read('area'),'0.5909');
  const map=btn('map'),drag={isPrimary:true,pointerId:7,button:0,clientX:20,clientY:120};
  map.onpointerdown(drag);map.onpointermove({...drag,clientX:80,clientY:0});map.onpointerup(drag);
  assert.equal(read('height-value'),'2.0');
  btn('window').onkeydown({key:'ArrowDown',target:map,preventDefault(){}});
  assert.equal(read('height-value'),'1.9');
  click('default');click('run');hall.frames(10);hall.hide();const hidden=read('angle');
  hall.frames(5);assert.equal(read('angle'),hidden);assert.equal(read('run'),'继续');
  click('run');motion.matches=true;motion.onchange();hall.frames(6);
  assert.equal(read('angle'),hidden);assert.equal(read('run'),'到终点');
  click('run');assert.equal(read('angle'),'-33.86°');
  click('reset');click('step');assert.equal(read('angle'),'-90.00°');
  btn('time').value='1000';btn('time').oninput();assert.equal(read('angle'),'-33.86°');
  motion.matches=false;motion.onchange();click('run');hall.frames(125);
  assert.equal(read('angle'),'-33.86°');assert.equal(read('run'),'重走一圈');
  click('close');assert.equal(btn('window').open,false);
  $('space').onclick();click('launch');assert.ok(btn('window').open,'经典版同样可以开图');
  click('close');
}
module.exports={museum,exercise};

// 在同一实例中往返，核对 DOM 事件、实际展馆消息和时间游标。布局由 access-flows 复核。
module.exports.roundTrips=function({hall,app,$,box,receive,shortcut,handlers,Element}){
  const dialog=$('challenge-window'),body=new Element(),input=$('find-any');
  const query=dialog.querySelector;
  dialog.querySelector=key=>key==='.challenge-body'?body:query.call(dialog,key);
  const event=(key,target)=>({key,target,preventDefault(){this.defaultPrevented=true;}});
  const testSearch=text=>{input.value=text;input.oninput();};
  const cancel={preventDefault(){}};
  $('challenge-close').onclick();
  const initial=app.lab.study.export();
  for(const width of [320,390,667,820,1440]){
    box.window.innerWidth=width;
    for(const flags of [{isComposing:true},{keyCode:229},{ctrlKey:true},{defaultPrevented:true}]){
      shortcut({...event('/',box.document.body),...flags});
      handlers.keydown({...event('ArrowRight',box.document.body),...flags});
      assert.ok(!$('explore').open);
      assert.equal(app.lab.study.export(),initial);
    }
    body.scrollTop=99;
    shortcut(event('/',box.document.body));
    assert.equal(box.document.activeElement,input);
    for(const text of ['同步','没有这样的条目','双曲 平行移动'])testSearch(text);
    input.onkeydown(event('ArrowDown',input));
    assert.equal(input['aria-activedescendant'],'hit-c-arrow-turn');
    input.onkeydown(event('Enter',input));
    assert.ok(dialog.open&&!app.challenges.locked);
    assert.equal($('challenge-picker').value,'arrow-turn');
    assert.equal(box.document.activeElement,$(width<=980?'challenge-picker':'challenge-guess-number'));
    if(width<=980){
      assert.equal(body.scrollTop,0);
      for(const id of ['life-split','arrow-turn']){
        $('challenge-picker').value=id;
        $('challenge-picker').onchange({target:$('challenge-picker')});
        assert.equal(app.challenges.session.id,id);
      }
    }
    assert.equal($('challenge-live-metric').textContent,'');
    const repeated={...event('Enter',$('challenge-guess-number')),repeat:true};
    dialog.onkeydown(repeated);
    assert.ok(repeated.defaultPrevented&&!app.challenges.locked);
    $('challenge-guess-number').value='-34';
    $('challenge-predict-form').onsubmit(cancel);
    assert.equal(box.document.activeElement,$('challenge-clock'));
    assert.equal($('challenge-clock').value,120);
    $('challenge-clock').value=119;$('challenge-clock').oninput();
    $('challenge-step-btn').focus();$('challenge-step-btn').onclick();
    assert.equal(box.document.activeElement,$('challenge-clock'));
    $('challenge-clock').value=20;$('challenge-clock').oninput();
    $('challenge-search').onclick();
    testSearch('角亏 挑战');
    input.onkeydown(event('Escape',input));
    assert.ok($('explore').open&&$('find-panel').hidden);
    $('explore').oncancel(cancel);
    assert.ok(dialog.open&&app.challenges.locked);
    assert.equal(app.challenges.session.t,20);
    $('challenge-open-model').onclick();
    assert.ok(hall.$('arrow-window').open&&!dialog.open);
    assert.equal(hall.document.activeElement,hall.$('arrow-map'));
    assert.equal(hall.$('arrow-angle').textContent,'-33.86°');
    const panel=hall.$('arrow-window');
    for(const flags of [{isComposing:true},{keyCode:229},{metaKey:true},{defaultPrevented:true}]){
      panel.onkeydown({...event('ArrowUp',hall.$('arrow-map')),...flags});
    }
    assert.equal(hall.$('arrow-height-value').textContent,'1.0');
    const slider=event('ArrowLeft',{tagName:'INPUT',type:'range'});
    panel.onkeydown(slider);
    assert.ok(!slider.defaultPrevented);
    panel.onkeydown(event('Escape',hall.$('arrow-map')));
    assert.ok(!panel.open&&$('museum-window').open);
    assert.equal(hall.press('ArrowRight',{target:{tagName:'INPUT',type:'range'}}),false);
    assert.equal(hall.press('Escape',{isComposing:true}),false);
    assert.ok(hall.press('Escape'));receive();
    $('museum-window').onclose();
    assert.ok(!$('museum-window').open);
    assert.equal(box.document.activeElement,$('lab-canvas-'+(app.lab.visible==='b'?'b':'a')));
    assert.equal(app.lab.study.export(),initial);
  }
  delete box.window.innerWidth;
  dialog.querySelector=query;
  console.log('PASS DOM: search → lock → seek → city → return, width branches 320/390/667/820/1440');
};
