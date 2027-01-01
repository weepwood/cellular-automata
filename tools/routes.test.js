'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window={};
require('../src/lab/Routes');
const {list,progress,fromHash}=window.CA.firstRoutes;
const ids=['growth','change','space'];
const prefix='oc-first-routes:v1:';
function storage(){
  const files=new Map([['art:example','keep'],['oc-follow-up:v1:sand-loss/default','1']]);
  const data={getItem:k=>files.get(k)??null,setItem:(k,v)=>files.set(k,v),removeItem:k=>files.delete(k)};
  return {files,open:()=>progress(()=>data)};
}

test('三条短线每站一个任务，站点复用现有入口',()=>{
  assert.deepEqual(list.map(r=>r.id),ids);
  assert.deepEqual(list.map(r=>r.name),['看生长','猜变化','走空间']);
  assert.deepEqual(list.map(r=>r.steps.map(s=>s.entry)),[
    ['eca','c:eca-difference','t:atlas'],['sand','c:sand-loss','sand'],['m:city','c:arrow-turn','t:arrow']
  ]);
  for(const route of list){
    assert.ok(route.steps.length>0&&route.steps.length<=3&&route.summary&&route.search&&route.suggestion);
    for(const s of route.steps){
      assert.ok(s.name&&s.hint);
      assert.equal(s.hint.match(/[。？！]/g)?.length,1);
      assert.ok(s.entry.startsWith('c:')||s.action);
    }
  }
});

test('路线深链只匹配已知名称，未知路线回列表，原深链不受影响',()=>{
  assert.equal(fromHash('#routes'),'');
  for(const id of ids)assert.equal(fromHash('#routes/'+id),id);
  for(const bad of ['','__proto__','space/2','%','change?done=3','constructor'])
    assert.equal(fromHash('#routes/'+bad),'');
  for(const other of ['','#route','#search','#challenges','#mathverse/city','#routes-extra','#eca/atlas'])
    assert.equal(fromHash(other),null);
});

test('开始与完成分开，逐站保存、刷新续走，重复操作不能越站',()=>{
  const {files,open}=storage();
  for(const id of ids){
    assert.equal(open().read(id).started,false);
    assert.equal(open().finish(id,0).started,false);
    assert.equal(open().start(id).count,0);
    assert.equal(open().read(id).started,true);
    assert.equal(open().finish(id,1).count,0);
    for(let i=0;i<3;i++){
      assert.equal(open().start(id).count,i);
      assert.equal(open().finish(id,i).count,i+1);
      assert.equal(open().finish(id,i).count,i+1);
      assert.equal(files.get(prefix+id),String(i+1));
    }
    assert.ok(open().finish(id,3).complete);
  }
  assert.equal(open().reset('change').started,false);
  assert.ok(!files.has(prefix+'change'));
  assert.ok(open().read('growth').complete&&open().read('space').complete);
  assert.equal(files.get('art:example'),'keep');
  assert.equal(files.get('oc-follow-up:v1:sand-loss/default'),'1');
  assert.throws(()=>open().reset('unknown'));
});

test('损坏或超出范围的数据按未开始显示，读取不改写本地数据',()=>{
  const {files,open}=storage();
  for(const value of ['','3.0','-1','03','4','undefined','true','{}','0e0',' ']){
    files.set(prefix+'growth',value);
    assert.equal(open().read('growth').started,false);
    assert.equal(files.get(prefix+'growth'),value);
  }
  assert.equal(open().start('growth').count,0);
});

test('浏览器禁用存储或仅写入失败时，三线仍能独立完成与重置',()=>{
  const denied=()=>{throw Error('blocked');};
  for(const getStore of [denied,()=>({getItem:()=>null,setItem:denied,removeItem:denied}),
    ()=>({getItem:denied,setItem(){},removeItem(){}}),()=>({getItem:()=>null,setItem(){},removeItem(){}})]){
    const s=progress(getStore);
    for(const id of ids){
      assert.ok(s.start(id).temporary);
      for(let i=0;i<3;i++)s.finish(id,i);
      assert.ok(s.read(id).complete);
    }
    s.reset('space');
    assert.equal(s.read('space').started,false);
    assert.ok(s.read('growth').complete&&s.read('change').complete);
  }
});
