'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),path=require('node:path');
const box=vm.createContext({window:{addEventListener(){}},TextEncoder});
for(const {src,code} of require('./startup').inspect(path.join(__dirname,'..')).boot)
  vm.runInContext(code,box,{filename:src});
const {CA,MV}=box.window,C=CA.curation;
const plain=value=>JSON.parse(JSON.stringify(value));
const read=value=>C.read(JSON.stringify(value));
const roundTrip=value=>{
  const file=C.serialize(value),copy=C.read(file);
  assert.deepEqual(plain(copy),plain(value));
  assert.equal(C.serialize(copy),file);
  return copy;
};
const lab=(entry,goal='记录第 0 步')=>({entry,goal,recipe:JSON.parse(new CA.Study(entry).export())});

test('50 个站点只来自本地目录，21 份实验配方、全部挑战变体与展馆都能无损往返',()=>{
  const entries=C.directory();
  assert.equal(entries.size,50);
  assert.equal(CA.models.size,21);
  assert.deepEqual([...entries.values()].filter(s=>s.type==='lab').map(s=>s.id).sort(),[...CA.models.keys()].sort());
  roundTrip(C.task('实验册',[...CA.models.keys()].map(entry=>lab(entry))));
  for(const card of CA.Challenge.cards){
    roundTrip(C.task(card.name,card.variants.map(v=>({entry:'c:'+card.id,variant:v.key,goal:card.question}))));
  }
  const keys=Array.from(MV.halls,h=>h.key).reverse();
  const tour=roundTrip(C.fromRoute(keys));
  assert.deepEqual(plain(tour.stations),keys.map(key=>({entry:'m:'+key,goal:MV.halls.find(h=>h.key===key).question})));
  roundTrip(C.task('创作与棋盘',[{entry:'t:journey',goal:'取线'},{entry:'grid',goal:'播种'}]));
  for(const ids of [[],['loop','loop'],['unknown'],[...keys,'extra']])assert.throws(()=>C.fromRoute(ids),/路线/);
});

test('三份示范次序、变体与时间轴可复现，解析不会提前演化或揭晓挑战',()=>{
  const seek=CA.Study.prototype.seek,create=CA.Challenge.create;
  CA.Study.prototype.seek=CA.Challenge.create=()=>assert.fail('预览不应播放或求解');
  try{
    for(const [id,expected] of [
      ['pendulum',['pendulum@240','m:pendulum','c:pendulum-split/closer']],
      ['order',['eca@64','m:garden','c:life-split/six']],
      ['paper',['m:loop','c:mobius-cut/default','mobius@60','c:mobius-cut/counter']]
    ]){
      const task=roundTrip(C.example(id));
      assert.deepEqual(Array.from(task.stations,s=>s.entry+(s.recipe?'@'+s.recipe.step:s.variant?'/'+s.variant:'')),expected);
      assert.equal(task.progress.completed,0);
      assert.doesNotMatch(C.serialize(task),/answer|senderGuess|verdict/);
    }
    assert.throws(()=>C.example('other'),/未知示范/);
  }finally{CA.Study.prototype.seek=seek;CA.Challenge.create=create;}
  assert.equal(C.example('paper').stations[2].recipe.config.cut,'third');
  assert.equal(C.example('order').stations[0].recipe.config.b,90);
});

test('暂停只记录当前实验，回看与改参不覆盖起点，重复或越站回调不推进进度',()=>{
  const value=C.example('pendulum');
  const study=new CA.Study('pendulum',{b:125.5});
  study.seek(257);study.seek(42);
  assert.equal(C.pause(value,new CA.Study('map')),value);
  assert.equal(C.pause(value,study,95).progress.checkpoint.step,95);
  assert.equal(study.t,42);
  const copy=roundTrip(C.pause(value,study));
  assert.equal(copy.progress.checkpoint.step,42);
  assert.equal(copy.progress.checkpoint.config.b,125.5);
  assert.equal(copy.stations[0].recipe.config.b,120.1);
  assert.equal(copy.stations[0].recipe.step,240);
  assert.equal(value.progress.checkpoint,undefined);
  const {study:replay,step}=CA.Study.read(JSON.stringify(copy.progress.checkpoint));
  replay.seek(step);
  assert.deepEqual(replay.history.current[1].q,study.history.current[1].q);
  assert.equal(C.advance(copy,1),copy);
  let next=roundTrip(C.advance(copy,0));
  assert.deepEqual(plain(next.progress),{completed:1});
  assert.equal(C.advance(next,0),next);
  for(let i=1;i<3;i++)next=roundTrip(C.advance(next,i));
  assert.equal(C.advance(next,3),next);
});

test('严格校验格式、字段、模型、步数、变体与进度，指出出错站号',()=>{
  for(const [text,reason] of [['',/非空/],['{',/解析/],['null',/格式/],['[]',/格式/],[new CA.Study('eca').export(),/附加配方/]])
    assert.throws(()=>C.read(text),reason);
  const original=C.example('pendulum'),valid=C.serialize(original);
  const invalid=(change,reason)=>{
    const data=JSON.parse(valid);change(data);
    assert.throws(()=>read(data),reason);
  };
  for(const [patch,reason] of [[{format:'oc-scan'},/格式/],[{version:2},/版本/],[{resource:'extra'},/字段/],
    [{title:'  '},/标题/],[{title:'字'.repeat(81)},/标题/],[{stations:[]},/24/],[{stations:null},/24/],
    [{stations:Array(25).fill(original.stations[1])},/24/],[{progress:null},/进度/]])
    invalid(d=>Object.assign(d,patch),reason);
  for(const [i,patch,reason] of [
    [0,{entry:'foreign'},/第 1 站.*未知站点.*foreign/],[1,{url:'extra'},/第 2 站.*字段/],
    [1,{goal:' '},/第 2 站.*目标/],[1,{goal:'字'.repeat(241)},/240/],
    [0,{variant:'default'},/只有挑战/],[2,{variant:'missing'},/第 3 站.*变体/],
    [1,{recipe:original.stations[0].recipe},/只有实验/],[0,{recipe:lab('eca').recipe},/不匹配/]
  ])invalid(d=>Object.assign(d.stations[i],patch),reason);
  for(const patch of [{version:0},{kernel:2},{step:-1},{step:1201},{step:1.1},{config:{b:180.1}},{extra:1}])
    invalid(d=>Object.assign(d.stations[0].recipe,patch),/第 1 站.*配方/);
  invalid(d=>d.stations[0].recipe.config.events=[{at:9999,x:1,y:1}],/参数/);
  invalid(d=>delete d.stations[2].variant,/变体/);
  for(const completed of [-1,4,0.5,'0',null])invalid(d=>d.progress.completed=completed,/进度/);
  invalid(d=>d.progress.done=true,/进度/);
  invalid(d=>d.progress.checkpoint=lab('map').recipe,/第 1 站.*续走.*不匹配/);
  for(const completed of [1,2,3])invalid(d=>d.progress={completed,checkpoint:d.stations[0].recipe},/暂停位置/);
  assert.equal(C.serialize(original),valid);
});

test('允许重复站、80 字标题与 240 字目标，文件上限按 UTF-8 字节计算',()=>{
  const value=C.task('题'.repeat(80),Array(24).fill({entry:'grid',goal:'读'.repeat(240)}));
  const text=C.serialize(roundTrip(value));
  const padded=text+' '.repeat(C.maxBytes-Buffer.byteLength(text));
  assert.ok(padded.length<C.maxBytes);
  assert.equal(C.read(padded).stations.length,24);
  assert.throws(()=>C.read(padded+' '),/512 KiB/);
  assert.throws(()=>C.read('x'.repeat(C.maxBytes+1)),/512 KiB/);
});

test('本机任务独立保存，禁用、静默丢写、存档损坏时可回退并重新导出',()=>{
  const data=new Map([['oc_lab_v1:old','lab'],['oc-task:v1:broken','{'],['oc-task:v1:bad/key','ignore']]);
  const db={key:i=>[...data.keys()][i],get length(){return data.size;},
    setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null};
  const value=C.example('order'),next=C.advance(value,0);
  const shelf=C.shelf(()=>db);
  assert.equal(shelf.current(),null);
  assert.throws(()=>shelf.save('bad/id',value),/编号/);
  assert.ok(shelf.save('mine',value));
  assert.ok(shelf.save('second',next));
  const restored=C.shelf(()=>db);
  assert.equal(restored.current(),'second');
  assert.equal(restored.list().length,3);
  assert.equal(restored.load('mine').progress.completed,0);
  assert.equal(restored.load('second').progress.completed,1);
  assert.throws(()=>restored.load('broken'),/解析/);
  assert.throws(()=>restored.save('mine',{...value,title:''}),/标题/);
  assert.equal(restored.current(),'second');
  assert.equal(data.get('oc_lab_v1:old'),'lab');
  for(const provider of [()=>{throw Error('blocked');},()=>({...db,setItem(){}}),()=>({...db,setItem(){throw Error('full');}})]){
    const temp=C.shelf(provider);
    assert.equal(temp.save('mine',next),false);
    assert.equal(temp.current(),'mine');
    assert.ok(temp.temporary('mine'));
    assert.equal(C.serialize(temp.load('mine')),C.serialize(next));
    assert.equal(restored.load('mine').progress.completed,0);
  }
});
