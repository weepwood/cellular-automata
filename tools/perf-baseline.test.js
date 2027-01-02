'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const {stats,workload}=require('./perf-baseline');
const {observe,summarize}=require('./browser-baseline');

test('计时统计采用中位数与最近秩 P95，不舍弃慢样本，也不改动原始顺序',()=>{
  const values=Array.from({length:21},(_,i)=>21-i);
  assert.deepEqual(stats(values),[11,20]);
  assert.deepEqual(stats(values.slice(1)),[10.5,19]);
  assert.equal(values[0],21);
  assert.throws(()=>stats([]));
  assert.throws(()=>stats([0,NaN]));
});

test('分片包含初始化和最后一次计算，严格超过 50 毫秒才计数',t=>{
  const times=[0,51,101,103,155];
  t.mock.method(performance,'now',()=>times.shift());
  const metrics={};
  const item=workload(metrics,'demo',()=>({t:0}),s=>++s.t<3);
  assert.equal(item.t,3);
  assert.deepEqual(metrics,{demo:155,demoMax:52,demoOver50:2,demoSlices:4});
  assert.equal(times.length,0);
});

test('浏览器计时在第二帧核对最终结果，收齐严格超过 50 ms 的任务，缺测保留 null',()=>{
  const events={},frames=[];
  let clock=0,hit='c:other',observer,disconnected=false;
  const context={
    performance:{now:()=>clock},
    requestAnimationFrame:fn=>frames.push(fn),
    addEventListener:(type,fn)=>{events[type]=fn;},
    document:{
      addEventListener:(type,fn)=>{events[type]=fn;},
      querySelector:q=>q==='#explore[open]',
      querySelectorAll:q=>q==='[data-entry]'?Array(34):[{dataset:{hit}}]
    },
    PerformanceObserver:class{
      static supportedEntryTypes=['longtask'];
      constructor(cb){observer=cb;}
      observe(options){assert.equal(options.type,'longtask');assert.ok(options.buffered);}
      takeRecords(){return [{duration:51}];}
      disconnect(){disconnected=true;}
    },
    MV:{halls:Array(12),cover:()=>42},CA:{catalog:{labOrder:Array(21)}}
  };
  context.window=context;
  vm.runInNewContext('('+observe+')()',context);
  const marks=context.ocBaseline,frame=()=>{clock+=16;for(const fn of frames.splice(0))fn();};
  const press=()=>events.keydown({target:{id:'find-any'},key:'Backspace'});
  events.DOMContentLoaded();
  frame();
  assert.equal(marks.gallery,undefined);
  assert.equal(context.MV.cover(),42);
  frame();
  assert.equal(marks.gallery,32);
  assert.equal(marks.cover,undefined);
  frame();
  assert.equal(marks.cover,48);
  press();frame();frame();
  assert.equal(marks.search,undefined);
  assert.equal(disconnected,false);
  observer({getEntries:()=>[{duration:50},{duration:50.1}]});
  press();frame();hit='c:arrow-turn';frame();
  assert.equal(marks.search,32);
  assert.equal(marks.longTasks,2);
  assert.equal(disconnected,true);
  const rows=Array.from({length:20},(_,i)=>({...marks,search:i+1,fcp:i===0?null:45}));
  assert.deepEqual(summarize(rows),{fcp:null,gallery:[32,32],cover:[48,48],search:[10.5,19],longTasks:[2,2]});
  delete context.PerformanceObserver;
  vm.runInNewContext('('+observe+')()',context);
  assert.equal(context.ocBaseline.longTasks,null,'引擎不支持长任务时不可计作零次');
  assert.equal(summarize([...rows,{...rows[1],longTasks:null}]).longTasks,null);
});

test('v0.42.0 的对照原始记录覆盖两版、三入口、各 21 轮并可复算汇总',()=>{
  const read=file=>fs.readFileSync(path.join(__dirname,'../docs',file),'utf8');
  const [header,...lines]=read('perf-v0.42.0.csv').trim().split(/\r?\n/);
  const keys=header.split(',');
  const groups=Array.from({length:6},()=>[]);
  assert.equal(lines.length,6*21);
  for(const [index,line] of lines.entries()){
    const data=line.split(',').map(v=>v.trim()?Number(v):NaN);
    assert.equal(data.length,keys.length);
    assert.ok(data.every(v=>Number.isFinite(v)&&v>=0));
    const row=Object.fromEntries(keys.map((k,i)=>[k,data[i]]));
    const round=Math.floor(index/6);
    assert.equal(row.entry,(3+round+index%6)%6+1,'预热三轮后继续轮换入口');
    const group=groups[row.entry-1];
    assert.equal(row.round,round+1);
    assert.ok(row.boot<=row.gallery&&row.gallery<row.firstCover);
    assert.ok(row.coverDraw<=row.cover&&row.gallery+row.cover<=row.firstCover+.002);
    assert.equal(row.spiralSlices,129);
    for(const k of ['scan','walk','spiral']){
      assert.ok(row[k]>0&&row[k]>=row[k+'Max']);
      assert.ok(Number.isInteger(row[k+'Slices'])&&row[k+'Slices']>=2);
      assert.ok(Number.isInteger(row[k+'Over50']));
      if(row[k+'Max']!==50)assert.equal(row[k+'Over50']>0,row[k+'Max']>50);
      assert.ok(row[k+'Slices']>=row[k+'Over50']);
    }
    group.push(row);
  }
  const doc=read('polish-plan.md').split('## v0.42.0 · 首屏与长任务实测')[1];
  const table=doc.split('\n').filter(line=>line.startsWith('|')).map(line=>line.split('|').slice(1,-1).map(v=>v.trim()));
  const pair=(rows,key,places=2)=>stats(rows.map(r=>r[key])).map(v=>v.toFixed(places)).join(' / ');
  const median=(rows,key)=>stats(rows.map(r=>r[key]))[0];
  const total=(rows,key)=>rows.reduce((sum,r)=>sum+r[key],0);
  for(const [i,entry] of ['源码','目录','单文件'].entries()){
    const [before,after]=groups.slice(i*2,i*2+2);
    for(const rows of [before,after]){
      const version=rows===before?'v0.41.0':'v0.42.0';
      assert.equal(rows.length,21);
      const startup=table.find(r=>r[0]===entry&&r[1]===version);
      const keys=['boot','gallery','coverDraw','cover','firstCover','openSearch','threeInputs'];
      assert.deepEqual(startup?.slice(2),keys.map(k=>pair(rows,k)),entry+' '+version);
    }
    for(const [key,label] of Object.entries({scan:'反应扩散地图',walk:'三维随机游走',spiral:'乌拉姆螺旋'})){
      const change=(100*(1-median(after,key)/median(before,key))).toFixed(1)+'%';
      const duration=table.find(r=>r[0]===label&&r[1]===entry);
      assert.deepEqual(duration?.slice(2),[pair(before,key),pair(after,key),change],label+' '+entry);
      const slices=table.find(r=>r[0]===entry&&r[1]===label);
      const counts=rows=>total(rows,key+'Over50')+' / '+total(rows,key+'Slices');
      assert.deepEqual(slices?.slice(2),[pair(before,key+'Max'),pair(after,key+'Max'),
        pair(before,key+'Over50',0),pair(after,key+'Over50',0),counts(before),counts(after)],entry+' '+label);
    }
  }
});
