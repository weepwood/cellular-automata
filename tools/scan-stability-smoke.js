'use strict';
// 源码、构建站点、单文件使用相同的直达入口、导入面板、定时器和导出事件。
const assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
const {inspect}=require('./startup'),fixture=require('./dom-fixture');

module.exports=async function stability(entry){
  const {html,boot}=inspect(entry);
  const {box,$,handlers,Element,ctx}=fixture.explore(html);
  const el=k=>$('scan-'+k),click=k=>el(k).click(),queue=new Map();
  let seq=0,file;
  box.setTimeout=cb=>{queue.set(++seq,cb);return seq;};
  box.clearTimeout=id=>queue.delete(id);
  box.location.hash='#rd/stability';
  for(const k of ['a','b']){
    $('lab-side-'+k).append(new Element());
    Object.assign($('lab-canvas-'+k),{clientWidth:480,clientHeight:300});
  }
  for(const {code,src} of boot)vm.runInContext(code,box,{filename:src||entry});
  handlers.DOMContentLoaded();
  const {app,CA}=box.window,lab=app.lab,panel=lab.scan;
  CA.download=(name,text)=>{file={name,text};};
  const tick=()=>{
    assert.equal(queue.size,1);
    const [key,callback]=queue.entries().next().value;
    queue.delete(key);callback();
  };
  const finish=()=>{
    let ticks=0;
    while(queue.size){assert.ok(++ticks<=76);tick();}
    assert.equal(panel.run.running,false);
  };
  const choose=i=>panel.cards[i].button.click();
  const submit=()=>el('seed-form').onsubmit({preventDefault(){}});
  const upload=text=>el('upload').onchange({target:{files:[{size:Buffer.byteLength(text),text:async()=>text}]}});
  const blank=()=>{
    assert.ok(panel.blind&&el('hist').hidden&&el('leaders').hidden&&el('samples').hidden);
    assert.equal(el('leaders').textContent,'');
    assert.equal(el('scale').textContent,'');
    assert.equal(el('cell').textContent,'');
    assert.ok(el('json').disabled&&el('csv').disabled&&el('image').disabled&&el('open').hidden);
    assert.equal(queue.size,0);
    assert.ok(panel.cards.every(c=>!c.button.dataset.tone&&c.bar.hidden&&!c.painted&&
      !/中位数|范围|极差|一致|稳/.test(c.button.title)));
    assert.doesNotMatch(el('detail').textContent,/文件原值|本机值/);
    assert.equal(el('verdict').textContent,'');
  };

  assert.equal(lab.modal,'map');assert.equal(lab.study.id,'rd');
  assert.equal(panel.run.total,75);assert.equal(panel.run.target,120);
  assert.equal(el('seeds').value,'42, 43, 44, 45, 46');
  assert.equal(CA.catalog.search(CA.catalog.entries(CA.models,box.window.MV,[]).all,'参数地图 稳定性')[0].id,'rd');
  const now=box.performance.now;
  let ms=0;box.performance.now=()=>ms+=10;
  tick();
  assert.equal(panel.run.batch[0].step,1);
  assert.equal(panel.run.batch[0].status,'running');
  box.performance.now=now;click('stop');
  assert.equal(queue.size,0);assert.equal(panel.run.study,null);
  assert.ok(panel.run.batch.every(r=>r.status==='cancelled'));
  click('json');const partial=file.text;
  assert.equal(JSON.parse(partial).samples.length,75);
  await upload(partial);
  assert.ok(el('guess').hidden&&el('guess-stable').hidden&&el('guess-median').hidden);
  click('accept');assert.ok(el('all').disabled&&el('open').disabled);
  assert.match(el('cell').textContent,/有效 0/);
  $('lab-close').click();
  lab.open('random-walk');lab.seek(4);
  const original=lab.study.export();
  $('lab-scan').click();
  assert.equal(panel.run.total,15);assert.ok(!el('repeat').hidden);
  const pending=panel.run.export();
  for(const bad of ['4,5,6,7,4','4,5,6,7','4,5,6,7,NaN','4,5,-1,7,8','4 5 6 7 4294967296']){
    el('seeds').value=bad;submit();
    assert.equal(el('seeds')['aria-invalid'],'true');
    assert.equal(panel.run.export(),pending);
    assert.equal(queue.size,1,'坏输入不能停止原来的扫描');
  }
  el('seeds').value='4，5 6, 7、8';submit();
  assert.equal(panel.run.total,75);assert.equal(panel.cards.length,15);
  assert.equal(el('seeds')['aria-invalid'],undefined);
  for(let i=0;i<7;i++)tick();
  click('stop');choose(1);
  assert.match(panel.cards[1].stamp.textContent,/2\/5/);
  assert.equal(panel.cards[1].button.dataset.tone,'pending');
  assert.match(el('cell').textContent,/有效 2 \/ 5/);
  assert.ok(el('leaders').hidden&&!el('open').disabled);
  el('samples').children[4].click();
  assert.ok(el('open').disabled);
  click('json');await upload(file.text);click('accept');choose(1);click('one');
  assert.equal(panel.run.queue.length,2);finish();
  assert.match(el('result').textContent,/一致 2 .*跳过 68/);
  assert.match(el('cell').textContent,/第 2 格.*文件.*有效 2 \/ 5.*本机.*有效 2 \/ 5/);
  assert.match(el('scale').textContent,/文件原值/);
  assert.match(el('samples').children[0].textContent,/种子 4.*文件.*一致/);
  assert.equal(panel.run.export(),file.text);

  click('try-stable');blank();
  assert.equal(panel.run.cursor,0);
  assert.ok(el('lock').disabled);
  const key=(i,key,flags={})=>{
    let consumed=false;
    panel.cards[i].button.onkeydown({key,...flags,preventDefault(){consumed=true;}});
    return consumed;
  };
  assert.ok(!key(0,'End',{isComposing:true}));
  assert.ok(key(0,'ArrowDown'));assert.equal(box.document.activeElement,panel.cards[5].button);
  assert.ok(key(5,'End'));assert.equal(box.document.activeElement,panel.cards[14].button);
  choose(4);blank();click('lock');finish();
  assert.match(el('verdict').textContent,/猜中了.*最小极差.*第 5 格/);
  assert.match(el('leaders').textContent,/最稳.*第 5 格.*中位数最高.*第 2 格/);
  assert.ok(!el('legend').hidden);
  assert.equal(panel.cards[4].button.dataset.tone,'steady');
  assert.match(panel.cards[4].stamp.textContent,/第 5 格.*较稳.*5\/5/);
  assert.equal(panel.cards[5].button.dataset.tone,'variable');
  assert.match(panel.cards[1].button['aria-label'],/中位数.*范围.*极差.*有效 5/);
  click('json');
  const saved=fs.readFileSync(path.join(__dirname,'fixtures',file.name),'utf8');
  assert.equal(file.text,saved);
  assert.match(el('note').textContent,/75 次/);
  assert.equal(lab.study.export(),original);

  const create=box.document.createElement,labels=[];
  let png;
  box.document.createElement=tag=>{
    const node=create(tag);
    if(tag==='canvas'){
      node.getContext=()=>({...ctx,fillText:text=>labels.push(text)});
      node.toDataURL=()=>{assert.deepEqual([node.width,node.height],[1920,1080]);return 'data:image/png,';};
    }else if(tag==='a')node.click=()=>{png=node.download;};
    return node;
  };
  click('image');box.document.createElement=create;
  assert.equal(png,'random-walk-stability.png');
  assert.equal(labels.filter(x=>x.includes('5/5')).length,15);
  assert.ok(labels.some(x=>x.includes('4 / 5 / 6 / 7 / 8')));

  await upload(saved);
  assert.ok(el('guess').hidden&&!el('guess-stable').hidden&&!el('guess-median').hidden);
  click('guess-median');blank();choose(1);click('lock');tick();click('stop');
  assert.match(el('verdict').textContent,/尚未全部成功/);
  assert.doesNotMatch(el('verdict').textContent,/猜中了/);
  click('all');finish();
  assert.match(el('verdict').textContent,/猜中了.*最高中位数.*第 2 格/);
  assert.match(el('result').textContent,/一致 75 · 不一致 0/);
  const changed=JSON.parse(saved);changed.samples[23].value=99;
  const bad=JSON.stringify(changed);
  await upload(bad);click('guess-stable');blank();choose(4);click('lock');finish();
  assert.match(el('verdict').textContent,/猜中了.*第 5 格/);
  assert.match(el('result').textContent,/一致 74 · 不一致 1/);
  assert.equal(panel.cards[4].button.dataset.state,'mismatch');
  choose(2);click('find');
  assert.equal(panel.selected,4);assert.equal(panel.sample,3);
  assert.match(el('detail').textContent,/种子 7.*原值 99.*不一致.*差值/);
  assert.match(el('cell').textContent,/文件.*本机/);
  click('sample-check');assert.equal(panel.run.queue.length,1);finish();
  click('one');assert.equal(panel.run.queue.length,5);finish();
  click('json');assert.equal(file.text,bad);
  click('csv');assert.equal(file.text.split('\r\n').length,76);
  const equal=JSON.parse(saved);
  for(const r of equal.samples)r.value=0;
  await upload(JSON.stringify(equal));click('accept');
  assert.match(el('scale').textContent,/极差相同.*等幅/);
  assert.match(el('cell').textContent,/文件.*有效 5 \/ 5.*本机.*有效 0 \/ 5/);
  assert.ok(panel.cards.every(c=>c.button.dataset.tone==='equal'));
  await upload(saved);click('guess-median');click('skip');
  assert.equal(queue.size,0);
  assert.equal(el('verdict').textContent,'');
  choose(6);el('samples').children[4].click();
  const expected=panel.run.batch[34].recipe;
  click('open');assert.equal(lab.modal,null);
  assert.equal(lab.study.export(),expected);
  assert.equal(lab.study.config.seed,8);
  assert.equal(lab.study.config.dimension,2);
  $('lab-scan').click();click('try-median');blank();click('skip');
  tick();click('single');assert.equal(panel.run.total,15);assert.equal(queue.size,1);
  $('lab-close').click();assert.equal(queue.size,0);
  lab.open('traffic',2);$('lab-scan').click();submit();
  assert.match(el('seed-help').textContent,/重复行/);
  assert.deepEqual(Array.from(panel.run.rows,r=>r.t),[1,2,2]);
  $('lab-close').click();assert.equal(queue.size,0);
  lab.open('l-system');$('lab-scan').click();assert.ok(el('repeat').hidden);
  $('lab-close').click();assert.equal(queue.size,0);
  console.log('PASS DOM: 5-seed scan, 75 samples, cancellation, keyboard, two predictions, differences, JSON, CSV, PNG and replay');
};
