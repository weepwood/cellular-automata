'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
global.window={};
for(const id of ['experiments/Comparison','lab/Experiments','fields/History','fields/Diffusion',
  'fields/Sand','lab/Flocks','lab/Scan'])require('../src/'+id);
const {Study,Scan}=window.CA;
function begin(id='eca',step=7,config={}){
  const s=new Study(id,config);
  s.seek(step);
  const run=new Scan(s);
  run.start();
  return run;
}
function finish(run){
  let count=0;
  while(run.running){
    assert.ok(++count<=15);
    run.step(Infinity);
  }
  return run;
}

test('分享样例在第 120 步逐格重算，独立计数 V ≥ 0.18 的格点并验证并列最高格',()=>{
  const file='oc-scan-rd-b0.055-to-0.068-t120-seed42.json';
  const text=fs.readFileSync(path.join(__dirname,'fixtures',file),'utf8');
  const run=Scan.read(text);
  assert.equal(run.filename(),file);
  assert.equal(run.verify(),true);
  const counts=[];
  while(run.running)run.step(Infinity,s=>{
    const {v}=s.history.current[1];
    counts.push(v.reduce((n,x)=>n+(x>=.18),0));
  });
  assert.deepEqual(counts,[16384,11039,5567,2008,311,16384,16384,7737,4088,1435,16384,16384,8903,4750,2027]);
  assert.deepEqual(run.batch.map(s=>s.value),counts.map(n=>n/(128*128)));
  assert.ok(run.checks.every(c=>c.status==='match'));
  assert.equal(run.export(),text);
});

test('反应扩散 3 × 5 离线往返，保留双轴、精确数值、种子、干预和计算边界',()=>{
  const source=new Study('rd',{seed:123456,events:[{at:0,x:64,y:64,r:3},{at:2,x:0,y:1,r:1}]});
  source.seek(5);
  const before=source.export(),scan=new Scan(source);
  scan.start();finish(scan);
  assert.match(scan.filename(),/rd-b0\.055-to-0\.068-t5-seed123456\.json$/);
  const text=scan.export(),file=JSON.parse(text);
  assert.deepEqual([file.format,file.version,file.kernel,file.model,file.seed,file.target],['oc-scan',1,1,'rd',123456,5]);
  assert.deepEqual(file.axes.columns.values,[.055,.058,.062,.0649,.068]);
  assert.deepEqual(file.axes.rows.map(r=>r.patch.feed),[.0367,.045,.0545]);
  assert.deepEqual(file.metric,{key:'value',side:'B',label:'覆盖率'});
  assert.equal(file.samples.length,15);
  assert.ok(Buffer.byteLength(text)<Scan.maxBytes);
  for(const [i,r] of file.samples.entries()){
    const {recipe}=r;
    assert.deepEqual([r.row,r.column],[Math.floor(i/5),i%5]);
    assert.equal(recipe.config.feed,file.axes.rows[r.row].patch.feed);
    assert.equal(recipe.config.b,file.axes.columns.values[r.column]);
    assert.deepEqual(recipe.config.events,source.config.events);
    assert.equal(recipe.config.seed,r.seed);
    assert.equal(recipe.step,r.target);
    assert.equal(r.step,5);
    assert.equal(r.value,scan.batch[i].value);
    assert.deepEqual(Study.read(JSON.stringify(recipe)).study.config,recipe.config);
  }
  const imported=Scan.read(text);
  assert.equal(imported.running,false);
  assert.equal(imported.export(),text);
  assert.deepEqual(imported.distribution(),scan.distribution());
  assert.equal(imported.verify(),true);
  finish(imported);
  assert.ok(imported.checks.every(c=>c.status==='match'));
  assert.equal(imported.export(),text);
  assert.equal(imported.csv(),scan.csv());
  assert.equal(source.export(),before);
});

test('保存计算中、待计算、取消和失败的样本，核对跳过空格并保留实际进度',()=>{
  const run=begin('sand',5,{closed:true});
  run.step(Infinity);
  run.step(Infinity,()=>{throw Error('样本错误');});
  run.step(0);
  const file=run.export(),saved=Scan.read(file);
  assert.deepEqual(saved.batch.slice(0,4).map(r=>[r.status,r.step]),
    [['done',5],['failed',5],['running',1],['pending',0]]);
  assert.equal(saved.batch[1].error,'样本错误');
  assert.ok(JSON.parse(file).samples.slice(1).every(r=>r.value===null));
  assert.equal(saved.running,false);
  assert.equal(saved.verify(1),false);
  assert.equal(saved.verify(3),false);
  assert.equal(saved.verify(),true);
  finish(saved);
  assert.deepEqual(saved.checks.map(c=>c.status),['match']);
  assert.equal(saved.export(),file);
  assert.equal(run.running,true,'导出不停止原来的计算');
  run.stop();
  const stopped=Scan.read(run.export());
  assert.equal(stopped.batch[2].step,1);
  assert.ok(stopped.batch.slice(2).every(r=>r.status==='cancelled'));
  stopped.verify();finish(stopped);
  assert.equal(stopped.export(),run.export());
  stopped.start();finish(stopped);
  assert.equal(stopped.records.length,30);
  assert.equal(stopped.csv().split('\r\n').length,31);
  assert.equal(JSON.parse(stopped.export()).samples.length,15);
  assert.equal(stopped.checks.length,0);
  assert.ok(stopped.batch.every(r=>r.status==='done'&&r.repeatOf));
});

test('单格复算定位改动值，核对中止和重试不覆盖原值或 CSV',()=>{
  const original=finish(begin('eca',12)),data=JSON.parse(original.export());
  data.samples[7].value+=1;
  const saved=JSON.stringify(data),run=Scan.read(saved),csv=run.csv();
  assert.equal(run.verify(15),false);
  assert.equal(run.verify(7),true);
  assert.equal(run.activeIndex,7);
  assert.equal(run.verify(1),false);
  run.step(0);
  assert.equal(run.checks[7].step,1);
  run.stop();
  assert.equal(run.checks[7].status,'cancelled');
  assert.equal(run.study,null);
  run.verify(7);finish(run);
  assert.equal(run.checks[7].status,'mismatch');
  assert.equal(run.checks[7].value,original.batch[7].value);
  assert.equal(run.checks.filter(Boolean).length,1);
  run.verify();
  run.step(Infinity,()=>{throw Error('无法绘制');});
  finish(run);
  assert.equal(run.checks[0].status,'failed');
  assert.equal(run.checks.filter(c=>c.status==='match').length,13);
  run.verify(0);finish(run);
  assert.equal(run.checks.filter(c=>c.status==='match').length,14);
  assert.equal(run.checks[7].status,'mismatch');
  assert.equal(run.export(),saved);
  assert.equal(run.csv(),csv);
});

test('浮点核对允许微小误差，整数指标精确比较，行步数与种子按原规则生成',()=>{
  const file=JSON.parse(finish(begin('map',7)).export());
  assert.deepEqual(file.axes.rows.map(r=>r.t),[3,5,7]);
  assert.ok(file.samples.every(r=>r.seed===null));
  file.samples[0].value+=1e-12;
  file.samples[1].value+=1e-5;
  const run=Scan.read(JSON.stringify(file));
  run.verify();finish(run);
  assert.deepEqual(run.checks.slice(0,2).map(c=>c.status),['match','mismatch']);
  const integer=JSON.parse(finish(begin('eca',1)).export());
  integer.samples[0].value+=1e-12;
  const compare=Scan.read(JSON.stringify(integer));
  compare.verify(0);finish(compare);
  assert.equal(compare.checks[0].status,'mismatch');
  const birds=begin('birds',0,{seed:4294967295});
  const saved=Scan.read(birds.export());
  assert.equal(saved.target,120);
  assert.deepEqual([0,5,10].map(i=>saved.batch[i].seed),[4294967295,0,1]);
  assert.equal(saved.verify(),false);
  assert.equal(saved.distribution(),undefined);
});

test('旧群体配方的额外干预字段不会随地图传出，原实验保持原样',()=>{
  for(const id of ['fish','birds']){
    const source=new Study(id,{events:[{at:0,x:80,y:90,extra:'旧字段'}]});
    source.seek(2);
    const before=source.export(),run=new Scan(source);
    run.start();finish(run);
    const text=run.export(),data=JSON.parse(text);
    assert.deepEqual(data.config.events,[{at:0,x:80,y:90}]);
    assert.doesNotMatch(text,/旧字段/);
    const restored=Scan.read(text);
    restored.verify();finish(restored);
    assert.ok(restored.checks.every(c=>c.status==='match'));
    assert.equal(source.export(),before);
    for(const config of [data.config,...data.samples.map(s=>s.recipe.config)])config.events[0].extra=true;
    assert.throws(()=>Scan.read(JSON.stringify(data)));
  }
});

test('扫描一次只推进一格，导入拒绝相互矛盾的进度',()=>{
  const run=begin('eca',12);
  run.step(Infinity);run.step(0);
  const running=run.export();
  assert.equal(Scan.read(running).export(),running);
  run.stop();
  const stopped=run.export();
  assert.equal(Scan.read(stopped).export(),stopped);
  for(const [text,index,patch] of [
    [running,1,{step:0}],[running,2,{status:'running',step:1}],
    [running,4,{status:'done',step:4,value:7}],[running,3,{status:'cancelled'}],
    [stopped,2,{step:1}],[stopped,3,{status:'pending'}]
  ]){
    const data=JSON.parse(text);
    Object.assign(data.samples[index],patch);
    assert.throws(()=>Scan.read(JSON.stringify(data)),/进度/);
  }
});

test('超限、坏版本、坏轴、跨模型配方、伪造坐标或状态都拒绝，不污染当前扫描',()=>{
  const original=finish(begin('sand',4,{events:[{at:0,x:6,y:8}]})),before=original.export();
  const mutations=[
    d=>d.version++,d=>d.kernel++,d=>d.format='oc-experiment',d=>d.model='missing',d=>d.extra=true,
    d=>d.target=0,d=>d.target=361,d=>d.target=4.1,d=>d.seed++,d=>d.config.seed=-1,
    d=>delete d.config.seed,d=>d.config.closed=1,d=>d.config.events[0].x=101,
    d=>d.samples.pop(),d=>d.samples.push(d.samples[0]),d=>d.samples[1]=d.samples[0],
    d=>d.samples[0]=null,d=>d.axes.rows.reverse(),d=>d.axes.rows[0].t++,
    d=>d.axes.columns.values[0]++,d=>d.axes.columns.key='a',d=>d.metric.side='A',
    d=>d.metric.key='lost',d=>d.metric.label='<b>改变</b>',d=>d.samples[0].row++,
    d=>d.samples[0].column++,d=>d.samples[1].target++,d=>d.samples[2].step--,
    d=>d.samples[3].seed++,d=>d.samples[4].value=null,d=>d.samples[4].value='0',
    d=>d.samples[5].error='多余错误',d=>d.samples[6].status='verified',
    d=>d.samples[7].status='pending',d=>d.samples[8].extra=1,
    d=>d.samples[9].recipe.config.events=[],d=>d.samples[10].recipe.config.b++,
    d=>d.samples[11].recipe.model='rd',d=>d.samples[12].recipe.step++,
    d=>d.samples[13].recipe.kernel++,d=>d.samples[14].recipe.config.closed=false,
    d=>Object.assign(d.samples[0],{value:null,status:'failed',error:'a'.repeat(241)}),
    d=>Object.assign(d.samples[1],{value:null,status:'pending',step:2})
  ];
  for(const change of mutations){
    const data=JSON.parse(before);change(data);
    assert.throws(()=>Scan.read(JSON.stringify(data)),undefined,String(change));
  }
  for(const file of [null,{},'',' ','{bad','null','[]',before.replace(/"value":\d+/,'"value":1e999')])
    assert.throws(()=>Scan.read(file));
  assert.throws(()=>Scan.read(before.padEnd(Scan.maxBytes+1)),/512 KiB/);
  assert.throws(()=>Scan.read('沙'.repeat(Scan.maxBytes/3+1)),/512 KiB/);
  assert.equal(Scan.read(before+' '.repeat(Scan.maxBytes-Buffer.byteLength(before))).export(),before);
  assert.equal(original.export(),before);
  const reordered=JSON.parse(before);
  reordered.samples[0].recipe.config=Object.fromEntries(Object.entries(reordered.samples[0].recipe.config).reverse());
  assert.equal(Scan.read(JSON.stringify(reordered)).export(),before);
});

test('完整干预记录能分享，失败文本按纯文本处理，导入 CSV 时不解释为公式',()=>{
  const events=Array.from({length:96},(_,i)=>({at:i,x:127,y:i,r:5}));
  const run=begin('rd',1,{events});
  run.step(Infinity,()=>{throw Error('=1+1');});
  run.stop();
  const text=run.export(),restored=Scan.read(text);
  assert.ok(Buffer.byteLength(text)<Scan.maxBytes);
  assert.equal(restored.export(),text);
  assert.equal(restored.batch[0].error,'=1+1');
  assert.match(restored.csv(),/"'=1\+1"/);
});

test('反应扩散地图只算 B 时，边界笔刷、跨检查点分片、预览与完整双场逐值一致',()=>{
  const source=new Study('rd',{seed:0,brush:2,bias:.18,events:[{at:0,x:0,y:127},{at:16,x:127,y:0,r:5}]});
  const scan=new Scan(source,18);
  scan.start();
  const recipe=scan.batch[0].recipe,{study:both}=Study.read(recipe);
  for(let t=1;t<18;t++){
    scan.step(0);
    both.seek(t);
    assert.equal(scan.study.t,t);
    assert.equal(scan.study.history.current[0],null);
    assert.deepEqual(scan.study.history.current[1],both.history.current[1]);
    assert.deepEqual(scan.study.frames[1],both.frames[1]);
  }
  let seen=false;
  scan.step(0,s=>{
    both.seek(18);
    assert.deepEqual(s.history.current[1],both.history.current[1]);
    assert.deepEqual(s.frames[1],both.frames[1]);
    seen=true;
  },{onlyB:true});
  assert.ok(seen,scan.batch[0].error);
  assert.equal(scan.batch[0].recipe,recipe);
  assert.equal(scan.batch[0].value,both.frames[1][18].value);
  assert.equal(source.t,0);
  scan.step(0);scan.stop();
  assert.equal(scan.study,null);
  assert.equal(scan.batch[1].step,1);
  assert.equal(scan.batch[1].status,'cancelled');
  const copy=Scan.read(scan.export());
  copy.verify(0);copy.step(0);
  copy.step(Infinity,s=>assert.deepEqual(s.history.current,both.history.current));
  assert.equal(copy.checks[0].status,'match',copy.checks[0].error);
  assert.equal(copy.export(),scan.export());
});
