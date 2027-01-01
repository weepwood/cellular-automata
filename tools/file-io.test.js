'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'../src/ui/FileIO.js'),'utf8');

function load(extras={}){
  const window={};
  vm.runInNewContext(code,{window,...extras});
  return window.CA;
}

test('文件选择可重复，超限在读取前拒绝，边界文件与解析错误交给对应入口',async()=>{
  const {fileIO}=load(),reader=fileIO.reader(4,'过大');
  const input={value:'sample',files:[{size:4,text:async()=>'good'}]};
  const file=fileIO.takeFile(input);
  assert.equal(file,input.files[0]);
  assert.equal(input.value,'');
  const seen=[],receive=text=>seen.push(text),fail=error=>seen.push(error.message);
  await reader.read(file,receive,fail);
  let read=false;
  await reader.read({size:5,text(){read=true;}},receive,fail);
  assert.equal(read,false);
  await reader.read(file,()=>{throw Error('当前格式错误');},fail);
  assert.deepEqual(seen,['good','过大','当前格式错误']);
});

test('不同面板独立，后选、取消、超限均使迟到的内容和读错提示失效',async()=>{
  const {fileIO}=load(),a=fileIO.reader(1,'A 过大'),b=fileIO.reader(2,'B 过大');
  const log=[],receive=text=>log.push(text),fail=e=>log.push(e.message);
  function slow(){
    let resolve,reject;
    const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
    return {resolve,reject,done:a.read({size:1,text:()=>promise},receive,fail)};
  }
  const first=slow();
  await b.read({size:2,text:async()=>'B'},receive,fail);
  first.resolve('A');await first.done;
  const stale=slow(),newer=slow();
  newer.resolve('新文件');await newer.done;
  stale.reject(Error('旧错误'));await stale.done;
  const cancelled=slow();a.cancel();cancelled.resolve('已取消');await cancelled.done;
  const old=slow();
  await a.read({size:2},receive,fail);
  old.resolve('旧内容');await old.done;
  assert.deepEqual(log,['B','A','新文件','A 过大']);
});

test('只枚举当前前缀并倒排，写后核对不吞掉配额、禁用或内容不符',()=>{
  const rows=new Map([['ca_lab_v1:1','1'],['oc_lab_v1:2','2'],['mathverse.works.1','3']]);
  const storage={
    get length(){return rows.size;},key:i=>[...rows.keys()][i],
    setItem:(k,v)=>rows.set(k,v),getItem:k=>rows.get(k)
  };
  const {fileIO}=load({localStorage:storage});
  fileIO.write('ca_lab_v1:3','3','写入错误');
  assert.deepEqual([...fileIO.keys('ca_lab_v1:')],['ca_lab_v1:3','ca_lab_v1:1']);
  assert.deepEqual([...fileIO.keys('oc_lab_v1:')],['oc_lab_v1:2']);
  storage.setItem=()=>{};
  assert.throws(()=>fileIO.write('ca_lab_v1:3','4','写入错误'),/写入错误/);
  storage.setItem=()=>{throw Error('quota');};
  assert.throws(()=>fileIO.write('oc_lab_v1:4','5','写入错误'),/quota/);
  storage.key=()=>{throw Error('blocked');};
  assert.throws(()=>fileIO.keys('ca_lab_v1:'),/blocked/);
});

test('下载保留文件名、内容和类型，点击失败也安排释放临时地址',async()=>{
  const links=[],timers=[],released=[],blobs=[];
  const {download}=load({Blob,
    URL:{createObjectURL(blob){blobs.push(blob);return 'blob:'+blobs.length;},revokeObjectURL:url=>released.push(url)},
    document:{createElement(type){
      assert.equal(type,'a');
      return {click(){links.push(this);if(links.length>1)throw Error('blocked');}};
    }},
    setTimeout:fn=>timers.push(fn)
  });
  download('测试.json','{}','application/json');
  assert.equal(links[0].download,'测试.json');
  assert.equal(links[0].href,'blob:1');
  assert.equal(blobs[0].type,'application/json');
  assert.equal(await blobs[0].text(),'{}');
  assert.throws(()=>download('图案.rle','!','text/plain'),/blocked/);
  assert.deepEqual(released,[]);
  timers.forEach(fn=>fn());
  assert.deepEqual(released,['blob:1','blob:2']);
});
