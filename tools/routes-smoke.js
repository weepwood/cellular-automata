'use strict';
// 每次装挂都使用新的脚本上下文，只共享浏览器存储。内嵌展馆也执行实际的 Visit 和带箭面板。
const vm=require('node:vm'),assert=require('node:assert/strict');
const {inspect}=require('./startup'),fixture=require('./dom-fixture'),{museum}=require('./arrow-smoke');

function check(entry){
  const {html,boot}=inspect(entry);
  const scripts=boot.map(({code,src})=>new vm.Script(code,{filename:src||entry}));
  function page(hash,storage,width=1440,reduced=true){
    const {box,$,handlers,Element,runFrames}=fixture.explore(html);
    const keys=[],listen=box.document.addEventListener;
    box.document.addEventListener=(name,callback)=>name==='keydown'?keys.push(callback):listen(name,callback);
    box.window.innerWidth=width;box.window.innerHeight=width===667?375:844;
    box.location.hash=hash;
    box.matchMedia=box.window.matchMedia=query=>({
      matches:query.includes('prefers-reduced-motion')&&reduced||query.includes('min-width: 980')&&width>=980||
        query.includes('max-width: 540')&&(width<=540||width<=700&&box.window.innerHeight>=481),
      addEventListener(name,fn){if(name==='change')this.change=fn;}
    });
    if(storage)box.localStorage=storage;
    box.window.localStorage=box.localStorage;
    const body=new Element();
    for(const k of ['a','b']){
      $('lab-side-'+k).append(new Element());
      Object.assign($('lab-canvas-'+k),{clientWidth:480,clientHeight:300});
    }
    $('challenge-window').querySelector=()=>body;
    for(const [,id] of html.matchAll(/<[^>]+\bid="([\w-]+)"[^>]*\shidden(?:\s|>)/g))$(id).hidden=true;
    for(const script of scripts)script.runInContext(box);
    handlers.DOMContentLoaded();
    const app=box.window.app,click=id=>$(id).click(),route=id=>$('route-'+id);
    const next=()=>click('route-next'),start=()=>click('route-start'),exit=()=>click('route-exit');
    function press(key,flags={}){
      const event={key,target:box.document.activeElement,preventDefault(){this.defaultPrevented=true;},...flags};
      for(const fn of keys)fn(event);
      return !!event.defaultPrevented;
    }
    const rows=()=>route('stations').children.map(s=>s.dataset.state);
    const done=()=>{
      assert.match(route('mark').textContent,/本站已完成/);
      assert.equal(route('next').disabled,false);
    };
    function predict(id,value){
      assert.ok($('challenge-window').open&&!app.challenges.locked);
      assert.equal(app.challenges.session.id,id);
      assert.ok(route('next').disabled&&!route('guide').hidden);
      assert.ok(!route('locate').hidden);
      click('route-locate');
      assert.equal(box.document.activeElement,$('challenge-guess-number'));
      assert.equal($('challenge-guess-number').getAttribute('aria-describedby'),'challenge-zero-label');
      $('challenge-guess-number').value='';click('challenge-lock');
      assert.ok(route('next').disabled&&!app.challenges.locked);
      $('challenge-guess-number').value=value;click('challenge-lock');
      assert.ok(app.challenges.locked);
      assert.ok(route('locate').hidden,'揭晓后不再指向隐藏的预测框');
      assert.equal(app.challenges.session.t,app.challenges.session.revealStep());
      done();
    }
    function timeline(){
      assert.equal(box.document.activeElement,$('lab-clock'));
      $('lab-clock').value='3';$('lab-clock').oninput();
      $('lab-clock').value='4';$('lab-clock').oninput();
      assert.equal(app.lab.study.t,4);done();
    }
    function summary(name){
      assert.ok($('explore').open&&route('guide').hidden);
      assert.equal(route('title').textContent,name+' · 路线完成');
      assert.deepEqual(rows(),['done','done','done']);
      assert.ok(route('start').hidden&&!route('search').hidden&&!route('suggestion').hidden);
      assert.ok(route('intro').textContent&&route('suggestion').textContent);
      assert.equal(box.document.activeElement,route('title'));
    }
    function connect(){
      const messages=[];
      const hall=museum({entry,embedded:box.window.embeddedMuseum,Element,send:m=>messages.push(m)});
      hall.motion.matches=true;
      const source=$('museum-frame').contentWindow={postMessage:data=>hall.receive(data)};
      const receive=()=>handlers.message({source,data:messages.shift()});
      const panel=$('museum-window');
      panel.close=()=>{panel.open=false;panel.onclose();};
      return {hall,receive,messages};
    }
    return {box,$,handlers,click,route,rows,done,start,next,exit,predict,timeline,summary,connect,app,press,runFrames};
  }

  const first=page(''),storage=first.box.localStorage;
  const prefix='oc-first-routes:v1:',key=id=>prefix+id;
  const board=storage.getItem('ca_lab_v1:sample');
  const labFile=new first.box.window.CA.Study('eca',{b:94}).export();
  storage.setItem('oc_lab_v1:route',labFile);
  storage.setItem('oc-follow-up:v1:sand-loss/default','1');
  const original=storage.length;
  assert.ok(first.$('explore').open&&first.$('first-routes').hidden);
  first.click('open-routes');
  assert.ok(!first.$('first-routes').hidden&&first.route('detail').hidden);
  assert.equal(first.$('exhibits').children.length,34);
  first.click('route-growth');
  assert.deepEqual(first.rows(),['current','later','later']);
  assert.equal(storage.length,original,'浏览路线不应写入进度');
  first.start();
  assert.ok(first.app.lab.active&&first.app.lab.study.id==='eca');
  assert.equal(first.app.lab.visible,'both');
  assert.equal(first.app.lab.study.t,8);
  assert.equal(first.$('lab-clock').getAttribute('aria-describedby'),'route-task');
  assert.ok(first.route('next').disabled);
  assert.equal(first.press('n'),false);
  first.next();assert.equal(storage.getItem(key('growth')),'0');
  first.exit();
  assert.ok(!first.$('lab-clock').hasAttribute('aria-describedby'));
  assert.match(first.route('start').textContent,/继续第 1 站/);
  first.start();first.timeline();
  assert.equal(storage.getItem(key('growth')),'1','重复移动不越站');
  first.click('lab-quick-search');
  assert.ok(first.$('explore').open&&!first.$('find-panel').hidden);
  assert.equal(first.press('n'),false);
  first.click('return-scene');first.done();
  first.$('lab-nav').matches=selector=>selector===':popover-open';
  assert.equal(first.press('n'),false,'实验切换菜单打开时不抢快捷键');
  first.$('lab-nav').matches=()=>false;
  for(const flag of ['repeat','ctrlKey','shiftKey','altKey','isComposing','metaKey'])
    assert.equal(first.press('n',{[flag]:true}),false);
  assert.equal(first.press('n',{target:{tagName:'INPUT',type:'number'}}),false);
  assert.ok(first.press('n',{target:{tagName:'INPUT',type:'range'}}));
  assert.equal(first.app.challenges.session.id,'eca-difference');
  first.$('challenge-guess-number').value='17';
  first.click('challenge-search');first.click('return-scene');
  assert.ok(!first.route('guide').hidden&&first.route('next').disabled);
  assert.equal(first.$('challenge-guess-number').value,'17');
  first.exit();
  assert.deepEqual(first.rows(),['done','current','later']);

  const growth=page('#routes/growth',storage,390);
  assert.match(growth.route('start').textContent,/继续第 2 站/);
  growth.$('lab-dialog').getBoundingClientRect=()=>({top:42,bottom:802});
  growth.$('atlas-overlay').getBoundingClientRect=()=>({top:780,bottom:824});
  growth.start();growth.predict('eca-difference',31);growth.next();
  assert.equal(growth.box.document.activeElement,growth.route('locate'));
  growth.click('route-locate');
  assert.equal(growth.app.lab.modal,'atlas');
  assert.equal(growth.$('atlas-number').value,122);
  assert.equal(growth.box.document.activeElement,growth.$('atlas-overlay'));
  assert.ok(growth.route('next').disabled);
  growth.click('atlas-overlay');growth.done();
  assert.equal(growth.$('atlas-overlay')['aria-pressed'],'true');
  growth.next();growth.summary('看生长');
  growth.click('route-search');
  assert.equal(growth.$('find-any').value,'找证人');
  assert.equal(growth.box.document.activeElement,growth.$('find-any'));
  assert.ok(growth.$('find-list').children.some(e=>e.dataset.hit==='t:witness'));
  growth.click('find-back');growth.click('route-free');
  assert.ok(growth.route('detail').hidden&&!growth.$('explore-browse').hidden);
  assert.equal(growth.box.document.activeElement,growth.route('growth'));

  const sand=page('#routes/change',storage,320);
  sand.start();assert.equal(sand.app.lab.study.id,'sand');sand.timeline();
  const recipe=sand.app.lab.study.export();
  sand.next();sand.predict('sand-loss',4757);
  sand.exit();assert.deepEqual(sand.rows(),['done','done','current']);
  sand.start();
  assert.equal(sand.box.document.activeElement,sand.$('sand-toggle'));
  assert.equal(sand.$('sand-rows').children[1].hidden,false,'账本应能看到提示中的 B 侧');
  assert.ok(sand.$('sand-rows').hidden&&sand.route('next').disabled);
  sand.click('sand-toggle');sand.done();
  assert.equal(sand.$('sand-toggle')['aria-expanded'],'true');
  sand.next();sand.summary('猜变化');
  assert.equal(sand.app.lab.study.export(),recipe);

  const space=page('#routes/space',storage,667);
  const {hall,receive,messages}=space.connect();
  const M=hall.child.MV,shelf=M.shelf(()=>storage);
  const art=new M.Artwork(M.create(M.halls.find(h=>h.key==='post')).ink());
  shelf.begin();shelf.save(art,'drawing');
  const draft=storage.getItem('mathverse.works.1');
  assert.ok(draft);
  space.start();receive();
  assert.equal(hall.heading.textContent,'双曲几何城市');
  assert.ok(space.route('next').disabled);
  space.handlers.message({source:{},data:'mv:city-map'});
  assert.ok(space.route('next').disabled,'忽略其他窗口的消息');
  function browseAndReturn(deferClose=false){
    const panel=space.$('museum-window'),close=panel.close;
    // 浏览器在后续任务中触发 close。也覆盖其晚于搜索框获焦的情况。
    if(deferClose)panel.close=()=>{panel.open=false;};
    assert.ok(hall.slash());receive();
    assert.ok(space.$('explore').open&&!space.$('find-panel').hidden);
    if(deferClose){panel.onclose();panel.close=close;}
    assert.equal(space.press('n'),false);
    space.click('return-scene');
    assert.ok(space.$('museum-window').open&&!space.route('guide').hidden,'临时搜索返回城市后仍有引导');
  }
  browseAndReturn();
  assert.equal(storage.getItem(key('space')),'0');
  hall.press('v');assert.equal(messages[0],'mv:city-map');receive();
  space.done();assert.equal(space.box.document.activeElement,space.route('next'));
  browseAndReturn(true);space.done();
  assert.equal(hall.$('perspective').textContent,'第一人称','搜索不改变已切换的视角');
  space.next();space.predict('arrow-turn',-34);space.next();
  assert.ok(hall.$('arrow-window').open&&space.route('next').disabled);
  // 未闭合时退出，随后从搜索自由打开带箭工具。自由实验不应替第三站打勾。
  space.exit();
  space.click('route-free');
  space.$('find-any').value='带箭走一圈';space.$('find-any').oninput();
  space.$('find-list').children.find(row=>row.dataset.hit==='t:arrow').click();
  hall.$('arrow-finish').click();
  assert.equal(messages.length,0);
  assert.equal(storage.getItem(key('space')),'2');
  hall.$('arrow-close').click();hall.$('home').click();receive();
  space.click('route-space');space.start();
  hall.$('arrow-close').click();hall.$('arrow-launch').click();
  assert.equal(hall.$('arrow-progress').textContent,'0%');
  hall.$('arrow-step').click();assert.equal(messages.length,0);
  hall.$('arrow-finish').click();
  assert.equal(hall.$('arrow-angle').textContent,'-33.86°');
  assert.equal(messages[0],'mv:closed-loop');receive();
  space.done();space.next();space.summary('走空间');
  assert.equal(storage.length,original+4,'三条路线和一份作品');

  const saved=page('#routes/growth',storage,820);
  saved.summary('看生长');
  saved.click('route-reset');
  assert.deepEqual(saved.rows(),['current','later','later']);
  assert.equal(storage.getItem(key('growth')),null);
  for(const id of ['space','change'])assert.equal(storage.getItem(key(id)),'3');
  assert.equal(storage.getItem('ca_lab_v1:sample'),board);
  assert.equal(storage.getItem('oc_lab_v1:route'),labFile);
  assert.equal(storage.getItem('mathverse.works.1'),draft);
  assert.ok(!saved.$('last-art').hidden);
  assert.equal(shelf.restore(shelf.rows()[0]).art.encode(true),art.encode(true));
  assert.equal(storage.getItem('oc-follow-up:v1:sand-loss/default'),'1');
  saved.start();
  saved.app.lab.open('sand');
  assert.ok(saved.route('guide').hidden,'另选实验后收起路线');
  saved.$('lab-clock').oninput();
  assert.equal(storage.getItem(key('growth')),'0');

  // 自行换馆与临时浏览不同，不能在另一座展馆继续提示「俯瞰全景」或「直接闭合」。
  for(const index of [0,2]){
    const free=page('#routes/space');
    free.box.localStorage.setItem(key('space'),String(index));
    const {hall,receive,messages}=free.connect();
    free.start();receive();
    if(index===2)hall.$('arrow-close').click();
    hall.$('next').click();
    assert.equal(messages[0],'mv:leave-city');receive();
    assert.ok(free.route('guide').hidden);
    assert.equal(free.box.localStorage.getItem(key('space')),String(index));
  }

  // 小屏默认只显示一侧。路线应展示提示指定的那一侧，不能替换已有的实验配方。
  const narrow=page('#routes/growth',null,390);
  narrow.start();
  assert.equal(narrow.app.lab.visible,'a');
  assert.equal(narrow.app.lab.study.params[0],90);
  narrow.app.lab.narrow.matches=false;narrow.app.lab.narrow.change();
  assert.equal(narrow.app.lab.visible,'both');
  narrow.app.lab.narrow.matches=true;narrow.app.lab.narrow.change();
  assert.equal(narrow.app.lab.visible,'a');
  narrow.timeline();narrow.exit();
  narrow.click('route-change');narrow.start();
  assert.equal(narrow.app.lab.visible,'b');
  narrow.app.lab.update({b:42,closed:true},6);
  narrow.app.lab.layout('a');
  narrow.timeline();
  const custom=narrow.app.lab.study.export();
  narrow.next();narrow.predict('sand-loss',0);narrow.next();
  assert.equal(narrow.app.lab.study.export(),custom);
  assert.equal(narrow.app.lab.visible,'b');
  assert.equal(narrow.$('sand-rows').children[1].hidden,false);
  narrow.click('sand-toggle');narrow.done();
  // 从临时搜索退到目录重置本路线，再回到实验时不能留着旧的「查看总结」。
  narrow.click('lab-quick-search');narrow.click('find-back');narrow.click('open-routes');
  narrow.click('route-change');narrow.click('route-reset');narrow.click('return-scene');
  assert.equal(narrow.route('guide').hidden,true);
  assert.equal(narrow.press('n'),false);
  assert.equal(narrow.box.localStorage.getItem(key('change')),null);
  assert.equal(narrow.box.localStorage.getItem(key('growth')),'1');

  for(const hash of ['#routes','#routes/missing']){
    const p=page(hash,storage);
    assert.ok(p.$('explore').open&&p.route('detail').hidden);
    assert.equal(p.box.document.activeElement,p.route('growth'));
  }
  const direct=page('#routes/growth');
  function follow(hash){
    direct.box.location.hash=hash;
    direct.handlers.hashchange();
  }
  direct.start();direct.timeline();
  follow('#routes/change');
  assert.equal(direct.app.routes.selected,'change','同页深链优先于上一条路线');
  assert.equal(direct.box.localStorage.getItem(key('change')),null);
  follow('#routes/growth');
  assert.match(direct.route('start').textContent,/继续第 2 站/);
  direct.start();direct.predict('eca-difference',1);direct.next();
  assert.equal(direct.app.lab.modal,'atlas');
  follow('#routes/space');
  assert.ok(!direct.$('lab-dialog').open&&direct.route('guide').hidden);
  assert.equal(direct.app.routes.selected,'space');
  follow('#routes/unknown');
  assert.equal(direct.route('detail').hidden,true);
  assert.equal(direct.box.document.activeElement,direct.route('growth'));
  follow('#search');
  assert.equal(direct.app.routes.selected,'');

  const animated=page('#routes/growth',null,1440,false);
  animated.start();animated.click('btn-play');
  animated.runFrames(0);animated.runFrames(100);
  assert.ok(animated.app.lab.study.t>8&&animated.route('next').disabled,'自动播放不代替手动观察');
  animated.click('btn-step');animated.done();animated.next();
  animated.$('challenge-guess-number').value='0';animated.click('challenge-lock');
  assert.equal(animated.app.challenges.session.t,0);
  animated.done();animated.next();
  animated.box.performance.now=()=>3000;animated.runFrames(3000);
  assert.ok(animated.route('next').disabled,'上站揭晓动画不影响当前站');
  animated.click('atlas-overlay');animated.next();animated.summary('看生长');
  const denied=()=>{throw Error('storage disabled');};
  const offline=page('#routes/change',{getItem:denied,setItem:denied,removeItem:denied},390);
  assert.match(offline.route('status').textContent,/仅本页|只在本页/);
  offline.start();offline.timeline();offline.exit();offline.start();offline.predict('sand-loss',0);
  offline.next();offline.click('sand-toggle');offline.next();offline.summary('猜变化');
  offline.click('route-reset');assert.deepEqual(offline.rows(),['current','later','later']);
  offline.click('route-growth');offline.start();offline.timeline();offline.exit();
  offline.start();offline.predict('eca-difference',0);offline.next();
  offline.click('atlas-overlay');offline.next();offline.summary('看生长');
  const localHall=offline.connect();
  offline.click('route-space');offline.start();localHall.receive();
  localHall.hall.press('v');localHall.receive();offline.next();offline.predict('arrow-turn',0);
  offline.next();localHall.hall.$('arrow-finish').click();localHall.receive();
  offline.next();offline.summary('走空间');
  assert.match(offline.route('status').textContent,/仅本页|只在本页/);
  offline.click('route-growth');offline.summary('看生长');
  offline.click('route-change');assert.deepEqual(offline.rows(),['current','later','later']);
  console.log('PASS DOM: 3 routes / 9 stations, direct links, reload, exit, isolated reset, disabled storage, museum messages and summaries');
}
if(require.main===module)check(process.argv[2]||process.cwd());
module.exports=check;
