'use strict';
// 使用真实应用、任务引导与内嵌展馆脚本。重开时只保留指定的本机存储或导出文件。
const vm=require('node:vm'),assert=require('node:assert/strict');
const {inspect}=require('./startup'),fixture=require('./dom-fixture'),{museum}=require('./arrow-smoke');
const plain=value=>JSON.parse(JSON.stringify(value));
const find=(el,match)=>match(el)?el:el.children.map(child=>find(child,match)).find(Boolean);

module.exports=async function check(entry){
  const {html,boot}=inspect(entry);
  const scripts=boot.map(s=>new vm.Script(s.code,{filename:s.src||entry}));
  const start=fixture.labStart(html,scripts);
  function page(hash,storage,narrow=false){
    const scene=start(storage?'#grid':hash,narrow),{$,app,box,handlers,Element}=scene;
    const CA=box.window.CA,C=CA.curation,t=id=>$('task-'+id);
    box.TextEncoder=TextEncoder;
    if(storage){
      box.localStorage=storage;box.location.hash=hash;handlers.hashchange();
    }
    const click=id=>t(id).click(),next=()=>$('route-next').click(),exit=()=>$('route-exit').click();
    const set=(id,value)=>{t(id).value=value;t(id).onchange?.();};
    const stage=id=>{assert.equal(app.routes.task?.entry,id);assert.equal($('route-guide').hidden,false);};
    const seek=step=>{$('lab-clock').value=step;$('lab-clock').oninput();assert.equal(app.lab.study.t,step);};
    const predict=(id,variant,guess)=>{
      stage('c:'+id);
      assert.equal(app.challenges.session.variant.key,variant);
      assert.equal(app.challenges.locked,false);
      assert.equal($('route-next').disabled,true);
      next();stage('c:'+id);
      $('challenge-guess-number').value=guess;$('challenge-lock').click();
      assert.equal(app.challenges.locked,true);
      if(id!=='eca-witness')assert.equal($('route-next').disabled,false);
    };
    let download;
    CA.download=(name,text,type)=>{assert.equal(type,'application/json');download={name,text};};
    const dump=()=>{
      download=null;click('export');
      assert.ok(download,t('status').textContent);
      return download.text;
    };
    const upload=(value,input='file')=>{
      const el=t(input);
      const text=typeof value==='string'?value:JSON.stringify(value);
      el.files=[value?.text?value:{size:Buffer.byteLength(text),text:async()=>text}];
      el.value='sample.json';
      const pending=el.onchange();
      assert.equal(el.value,'');
      return pending;
    };
    const connect=()=>{
      const messages=[];
      class Child extends Element {
        constructor(){super();this.classList.remove=()=>{};}
        querySelectorAll(){return this.children;}
      }
      const hall=museum({entry,embedded:box.window.embeddedMuseum,Element:Child,Path2D:box.Path2D,send:m=>messages.push(m)});
      const source=$('museum-frame').contentWindow={postMessage:data=>hall.receive(data)};
      const panel=$('museum-window');
      panel.close=()=>{panel.open=false;panel.onclose();};
      assert.equal(messages[0],'mv:ready');
      handlers.message({source,data:messages.shift()});
      return hall;
    };
    return {...scene,t,C,click,set,next,exit,stage,seek,predict,dump,upload,connect};
  }

  // 双摆从首页进入，带着自己的回看位置导出，另一页面导入后续走。
  const a=page(''),s=a.box.localStorage;
  assert.equal(a.$('exhibits').children.length,34);
  a.$('open-tasks').click();
  a.t('examples').children[0].click();
  assert.ok(!a.t('preview').hidden&&a.t('editor').hidden);
  a.click('accept');
  const original=a.dump();
  assert.deepEqual(JSON.parse(original),plain(a.C.example('pendulum')));
  a.click('start');a.stage('pendulum');assert.equal(a.app.lab.study.t,240);
  a.seek(42);a.exit();
  const paused=a.dump();
  assert.equal(JSON.parse(paused).progress.checkpoint.step,42);
  assert.deepEqual(JSON.parse(paused).stations,JSON.parse(original).stations);
  const reopened=page('#tasks',s);
  assert.equal(reopened.dump(),paused);
  reopened.click('restart');assert.equal(reopened.app.lab.study.t,240);
  reopened.exit();

  const b=page('#tasks',undefined,true);
  await b.upload(paused);
  assert.equal(b.t('preview-list').children.length,3);
  assert.equal(b.app.lab.active,false);
  b.click('accept');
  assert.equal(b.dump(),paused);
  assert.equal(b.app.lab.active,false);
  b.click('start');b.stage('pendulum');
  assert.equal(b.app.lab.study.t,42);
  b.next();b.stage('m:pendulum');b.exit();
  const second=b.dump();
  assert.deepEqual(JSON.parse(second).progress,{completed:1});
  const c=page('#tasks');
  await c.upload(second);c.click('accept');c.click('start');
  c.stage('m:pendulum');
  const hall=c.connect(),trace=hall.child.MV.labTrace;
  assert.equal(hall.heading.textContent,'混沌摆装置');
  assert.equal(trace.angle,120.1);assert.equal(trace.end,9.6);
  assert.equal(trace.points.length,801);
  hall.$('journey').click();
  const button=id=>find(hall.$('content'),e=>e.id===id);
  button('from-lab').click();
  assert.ok(!button('to-drawing').disabled);
  assert.ok(find(hall.$('content'),e=>/实验台 B.*4\.00 秒.*401 点/.test(e.textContent)));
  c.next();c.predict('pendulum-split','closer',100);c.next();
  assert.equal(c.t('window').open,true);
  assert.equal(JSON.parse(c.dump()).progress.completed,3);
  assert.match(c.t('status').textContent,/导出/);
  c.click('restart');c.stage('pendulum');assert.equal(c.app.lab.study.t,240);

  // 其余示范包含同一张卡的两个变体，每次都要独立预测。
  const d=page('#tasks/order',undefined,true);
  d.click('start');d.stage('eca');
  assert.equal(d.app.lab.study.config.b,90);assert.equal(d.app.lab.study.t,64);
  d.next();d.stage('m:garden');assert.equal(d.connect().heading.textContent,'元胞自动机花园');
  d.next();d.predict('life-split','six',1);d.next();
  assert.match(d.t('status').textContent,/任务完成/);
  const e=page('#tasks/paper');
  e.click('start');e.stage('m:loop');assert.equal(e.connect().heading.textContent,'莫比乌斯回廊');
  e.next();e.predict('mobius-cut','default',1);e.next();e.stage('mobius');
  assert.equal(e.app.lab.study.config.cut,'third');assert.equal(e.app.lab.study.t,60);
  e.next();e.predict('mobius-cut','counter',2);e.next();
  assert.equal(JSON.parse(e.dump()).progress.completed,4);
  assert.ok(e.t('start').disabled&&!e.t('restart').hidden);

  // 实验台带配方进入。重排、重复、编辑、移除与导出包含纯文本目标。
  const f=page('#eca');
  f.seek(31);f.app.lab.dialog('storage');f.$('lab-task').click();
  assert.equal(f.t('entry').value,'eca');
  const title='初态与后续',goal='<b>检查第 31 行</b>';
  f.t('title').value=title;f.t('title').oninput();
  f.set('goal',goal);f.click('add');
  f.set('entry','eca');f.set('goal','再来一次');
  await f.upload(f.app.lab.study.export(),'recipe-file');
  assert.equal(f.t('detach').hidden,false);f.click('add');
  const rows=()=>f.t('stations').children;
  const action=(i,j)=>rows()[i].lastChild.children[j].click();
  assert.equal(rows()[0].children[1].textContent,goal);
  assert.equal(rows()[0].children[1].children.length,0);
  action(1,1);assert.equal(rows()[0].children[1].textContent,'再来一次');
  action(0,2);action(1,0);f.click('detach');f.set('goal','修改');f.click('add');
  assert.equal(JSON.parse(f.dump()).stations[1].recipe,undefined);
  action(1,3);f.set('kind','museum');f.set('entry','m:city');f.set('goal','在街区散步');f.click('add');
  f.set('kind','challenge');f.set('entry','c:eca-witness');f.set('variant','empty');f.set('goal','试空盘');f.click('add');
  f.click('save');const saved=f.dump();
  assert.equal(JSON.parse(saved).title,title);
  assert.equal(JSON.parse(saved).stations[0].recipe.step,31);

  // 预览、取消和失败不得改变原来的配方、进度、未提交表单、其他存档或打开的窗口。
  const before=Array.from(f.localFiles),study=f.app.lab.study,recipe=study.export();
  action(0,0);f.set('goal','还没写完');
  const preserved=()=>{
    assert.equal(f.dump(),saved);
    assert.equal(f.t('goal').value,'还没写完');
    assert.equal(f.app.lab.study,study);assert.equal(study.export(),recipe);
    assert.equal(f.app.lab.modal,'storage');assert.deepEqual(Array.from(f.localFiles),before);
  };
  for(const value of ['{',original.replace('"pendulum"','"unknown"'),original.replace('"step":240','"step":9999'),
    {size:f.C.maxBytes+1,text(){throw Error('大文件不应读取');}}]){
    await f.upload(value);
    assert.equal(f.t('status').dataset.error,'true');
    assert.match(f.t('status').textContent,/保留/);preserved();
  }
  for(const cancel of [()=>f.click('cancel'),()=>f.t('window').oncancel({preventDefault(){}})]){
    await f.upload(second);assert.equal(f.t('preview').hidden,false);
    assert.equal(f.app.lab.study,study);assert.deepEqual(Array.from(f.localFiles),before);
    cancel();assert.equal(f.t('preview').hidden,true);preserved();
  }
  await f.upload(JSON.parse(original).stations[0].recipe,'recipe-file');
  assert.match(f.t('status').textContent,/不匹配/);preserved();
  let resolve;
  const late=f.upload({size:10,text:()=>new Promise(done=>{resolve=done;})});
  f.click('close');resolve(original);await late;
  assert.equal(f.t('window').open,false);assert.equal(f.t('preview').hidden,true);
  assert.equal(f.app.lab.modal,'storage');
  f.app.tasks.open();preserved();f.click('abort');
  f.click('start');f.stage('eca');f.next();f.stage('m:city');f.next();
  f.predict('eca-witness','empty',0);
  assert.ok(f.$('route-next').disabled);
  assert.ok(f.$('route-locate').hidden);
  assert.match(f.$('route-mark').textContent,/构造/);
  find(f.$('challenge-witness'),el=>el.className==='witness-clear').click();
  assert.ok(!f.$('route-next').disabled);f.next();
  assert.equal(JSON.parse(f.dump()).progress.completed,3);
  action(2,1);assert.equal(JSON.parse(f.dump()).progress.completed,1);
  action(0,3);assert.equal(JSON.parse(f.dump()).progress.completed,0);
  action(0,3);action(0,3);
  assert.equal(rows().length,0);assert.ok(f.t('start').disabled&&f.t('export').disabled);
  f.click('load');f.click('accept');assert.equal(JSON.parse(f.dump()).progress.completed,3);

  const g=page('#tasks/route/sync,waves,post');
  assert.deepEqual(JSON.parse(g.dump()).stations.map(s=>s.entry),['m:sync','m:waves','m:post']);
  const old=g.dump();g.box.location.hash='#tasks/route/sync,other';g.handlers.hashchange();
  assert.match(g.t('status').textContent,/未知展馆/);assert.equal(g.dump(),old);
  const h=page('#tasks/order',{get length(){throw Error('blocked');}});
  h.click('start');h.seek(10);h.exit();
  assert.match(h.t('status').textContent,/仅在本页/);
  assert.equal(JSON.parse(h.dump()).progress.checkpoint.step,10);
  h.click('start');assert.equal(h.app.lab.study.t,10);
  h.next();h.next();h.predict('life-split','six',1);h.next();
  assert.equal(JSON.parse(h.dump()).progress.completed,3);

  // 页面离开、在当前站追加实验和同页切换旧路线，各自保存正确的游标。
  const live=page('#tasks/order');
  live.click('start');live.seek(21);
  for(const fn of live.pageHideHandlers)fn();
  assert.equal(JSON.parse(page('#tasks',live.box.localStorage).dump()).progress.checkpoint.step,21);
  live.seek(23);live.app.lab.dialog('storage');live.$('lab-task').click();
  live.set('goal','同一实验再走一遍');live.click('add');
  const changed=JSON.parse(live.dump());
  assert.equal(changed.progress.checkpoint.step,23);
  assert.equal(changed.stations[3].recipe.step,23);
  assert.equal(changed.stations[0].recipe.step,64);
  live.click('save');
  assert.equal(JSON.parse(live.localFiles.get('oc-task:v1:demo-order')).stations.length,3);
  live.box.location.hash='#routes/growth';live.handlers.hashchange();
  assert.ok(!live.t('window').open&&live.$('explore').open);
  assert.equal(live.app.routes.selected,'growth');

  // 从目录生成任务逐站进入，把同一张卡的变体排在相邻位置以发现旧的揭晓状态泄漏。
  const all=page('#tasks'),steps=[];
  for(const item of all.C.directory().values()){
    const station={entry:item.id,goal:item.name};
    if(item.type==='lab')station.recipe=JSON.parse(new all.box.window.CA.Study(item.id).export());
    if(item.variants)for(const v of item.variants)steps.push({...station,variant:v.key});
    else steps.push(station);
  }
  for(let i=0;i<steps.length;i+=all.C.maxStations){
    const group=steps.slice(i,i+all.C.maxStations);
    await all.upload(all.C.task('逐站巡检',group));all.click('accept');all.click('start');
    for(const {entry,variant,recipe} of group){
      all.stage(entry);
      if(recipe)assert.deepEqual(JSON.parse(all.app.lab.study.export()),recipe);
      if(variant)all.predict(entry.slice(2),variant,1);
      if(entry==='c:eca-witness'){
        const hint=find(all.$('challenge-witness'),el=>el.className==='witness-hint');
        for(let j=0;j<3;j++)hint.click();
      }
      assert.equal(all.$('route-next').disabled,false);
      all.next();
    }
    assert.match(all.t('status').textContent,/任务完成/);
  }
  console.log('PASS DOM: curation, 3 tasks / 10 stations, '+steps.length+' visits, transfer, checkpoints, lab trace, editing, preview, invalid files, witness gate, planner and storage fallback');
};
