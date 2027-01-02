'use strict';
const assert=require('node:assert/strict');
module.exports=function finderChecks({app,$,box,scroll,sections,shortcut,opened,receive,motion}){
  const input=$('find-any'),panel=$('find-panel'),list=$('find-list'),dialog=$('explore');
  const query=q=>{input.value=q;input.oninput();};
  const hits=()=>Array.from(list.children,row=>row.dataset.hit);
  function key(key,flags={}){
    let stopped=false;
    input.onkeydown({key,...flags,preventDefault(){stopped=true;}});
    return stopped;
  }
  function slash(flags={}){
    let stopped=false;
    shortcut({key:'/',target:{matches:()=>false},...flags,preventDefault(){stopped=true;}});
    return stopped;
  }
  const scope=name=>$('find-scopes').children.find(el=>el.dataset.scope===name);
  const active=()=>{
    const choices=list.children.filter(el=>el['aria-selected']==='true');
    assert.equal(choices.length,1);
    assert.equal(choices[0].id,input['aria-activedescendant']);
    return choices[0].dataset.hit;
  };
  const original=app.lab.study.export(),stored=box.localStorage.length;
  const gallery=$('exhibits').children.slice();
  scroll.scrollTop=327;
  for(const flag of ['metaKey','ctrlKey','altKey','repeat','isComposing'])assert.equal(slash({[flag]:true}),false);
  assert.equal(slash({keyCode:229}),false);
  assert.equal(slash({target:{matches:()=>true}}),false);
  assert.equal(slash({target:{isContentEditable:true}}),false);
  assert.ok(slash());
  assert.equal(box.document.activeElement,input);
  assert.equal(input['aria-expanded'],'true');
  assert.equal(hits().length,57);
  assert.deepEqual($('find-scopes').children.map(b=>b.textContent),['全部 57','实验台 22','展馆 12','挑战 15','工具 4','任务 4']);
  assert.equal(active(),'m:forest');
  query('双曲　平行移动');
  assert.deepEqual(hits(),['m:city','c:arrow-turn','t:arrow']);
  assert.ok(key('ArrowUp'));assert.equal(active(),'t:arrow');
  assert.ok(key('ArrowDown'));assert.equal(active(),'m:city');
  assert.ok(key('ArrowDown'));assert.equal(active(),'c:arrow-turn');
  assert.equal(key('Enter',{isComposing:true}),false);
  assert.equal(key('Enter',{keyCode:229}),false);
  assert.equal(key('Enter',{ctrlKey:true}),false);
  key('Enter',{repeat:true});assert.ok(dialog.open);
  scope('lab').onclick();
  assert.equal(hits().length,0);assert.equal(input['aria-activedescendant'],undefined);
  assert.equal($('find-all').hidden,false);
  key('Enter');assert.ok(dialog.open);
  $('find-all').onclick();
  assert.equal(input.value,'双曲　平行移动');
  assert.equal(active(),'m:city');
  query('<b>找不到</b>');
  assert.equal(hits().length,0);
  assert.ok(!$('no-results').hidden&&$('find-all').hidden);
  assert.ok(key('Escape'));
  assert.ok(panel.hidden&&!$('explore-browse').hidden);
  assert.equal(scroll.scrollTop,327);
  assert.equal(input.value,'');
  assert.equal(input['aria-expanded'],'false');
  input.focus();
  assert.ok(panel.hidden,'仅经过输入框仍可访问目录');
  for(const [arrow,index] of [['ArrowDown',0],['ArrowUp',-1]]){
    assert.ok(key(arrow));
    assert.equal(active(),hits().at(index));
    assert.ok(key('Escape'));
  }
  for(const trigger of ['/','Enter']){
    assert.ok(key(trigger)&&dialog.open&&!panel.hidden);
    assert.equal(input.value,'');
    assert.ok(key('Escape'));
  }
  assert.ok(gallery.every((item,i)=>item===$('exhibits').children[i]),'搜索不重建图册与封面');
  assert.equal(app.lab.study.export(),original);
  assert.equal(box.localStorage.length,stored);

  sections[2].onclick();
  const walk=$('categories').children.find(el=>el.dataset.topic==='walk');
  walk.onclick();assert.equal($('exhibits').children.length,4);
  scroll.scrollTop=151;input.onclick();query('双曲');
  assert.deepEqual(hits(),['m:city','m:maze']);
  assert.equal(scope('museum')['aria-pressed'],'true');
  $('find-back').onclick();assert.equal(scroll.scrollTop,151);
  assert.equal(String(walk['aria-pressed']),'true');
  query('三态元胞');$('clear-filters').onclick();
  assert.equal($('exhibits').children.length,34);
  assert.equal(box.document.activeElement,input);
  assert.equal(String(walk['aria-pressed']),'false');
  query('规则图鉴');key('Enter');
  assert.equal(app.lab.modal,'atlas');app.lab.close();
  assert.ok(slash());query('九格证人实验');list.children[0].onclick();
  assert.equal(app.lab.modal,'witness');app.lab.close();
  assert.equal(app.lab.study.export(),original);

  // 逐馆检查真正发往内嵌页的目的地，含两个馆内工具。
  const {CA,MV}=box.window;
  for(const [name,route] of [...MV.halls.map(h=>[h.name,h.key]),['带箭走一圈','arrow'],['一条线的旅行','journey']]){
    assert.ok(slash());query(name);key('Enter');
    assert.ok($('museum-window').open&&!dialog.open);
    if(route===MV.halls[0].key)receive('mv:ready');
    assert.equal(opened.shift(),route);
    assert.equal(list.children.length,0);
    receive('mv:exit');
  }
  for(const card of CA.Challenge.cards){
    assert.ok(slash());query(card.name);key('Enter');
    assert.ok($('challenge-window').open&&!app.challenges.locked);
    assert.equal(app.challenges.session.id,card.id);
    assert.equal($('challenge-live-metric').textContent,'');
    $('challenge-close').onclick();
  }
  assert.ok(slash());query('听见同步');key('Enter');
  assert.ok($('challenge-window').open&&!app.challenges.locked);
  assert.equal(app.challenges.session.id,'fire-sync');
  assert.equal($('challenge-live-metric').textContent,'');
  $('challenge-guess-number').value='42';$('challenge-note').value='我的预测';
  $('challenge-search').onclick();query('萤火同步');$('return-scene').onclick();
  assert.ok(!dialog.open&&$('challenge-window').open);
  assert.equal($('challenge-guess-number').value,'42');
  assert.equal($('challenge-note').value,'我的预测');
  motion.matches=false;
  $('challenge-lock').onclick();
  assert.match($('challenge-status').textContent,/正在/);
  $('challenge-search').onclick();
  assert.match($('challenge-status').textContent,/暂停/);
  assert.ok(key('Escape'));
  dialog.oncancel({preventDefault(){}});
  assert.ok(!dialog.open&&$('challenge-window').open);
  motion.matches=true;
  $('challenge-clock').value='21';$('challenge-clock').oninput();
  const session=app.challenges.session;
  $('challenge-search').onclick();query('听见同步');key('Enter');
  assert.equal(app.challenges.session,session);assert.equal(session.t,21);
  assert.ok(app.challenges.locked&&$('challenge-window').open);
  $('challenge-search').onclick();query('角亏 挑战');key('Enter');
  assert.equal(app.challenges.session.id,'arrow-turn');
  assert.ok(!app.challenges.locked&&$('challenge-window').open);
  assert.equal($('challenge-note').value,'');
  $('challenge-search').onclick();query('一维元胞');key('Enter');
  assert.ok(!dialog.open&&!$('challenge-window').open);
  assert.equal(app.lab.study.export(),original);
  $('panel-toggle').onclick();
  $('board-search').onclick();
  assert.ok(dialog.open&&!panel.hidden&&!app.activeTab);
  $('return-scene').onclick();
  $('lab-list').onclick();
  assert.equal(app.lab.modal,'catalog');
  $('lab-search').onclick();query('元胞棋盘');key('Enter');
  assert.ok(!app.lab.active&&!app.lab.modal&&!dialog.open);
  // 只验证第一帧的目的地。让有时间预算的长演化按真实界面那样分帧。
  const now=box.performance.now;
  let ms=now();
  box.performance.now=()=>ms+=10;
  try{
    for(const [id,model] of CA.models){
      assert.ok(slash());query(model.name);key('Enter');
      assert.ok(app.lab.active&&!app.lab.modal&&!dialog.open);
      assert.equal(app.lab.study.id,id);
    }
  }finally{box.performance.now=now;}
  assert.ok(slash());query('一维元胞');key('Enter');
  assert.ok(app.lab.active);assert.equal(app.lab.study.export(),original);
};
