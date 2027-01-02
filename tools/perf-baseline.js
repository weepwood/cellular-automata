'use strict';
// 本地 CPU 基线。每一份入口都在独立 Worker 和全新的全局对象中启动。
// 计时包含实际计算和绘图指令，不含磁盘、布局、像素栅格化或帧间等待。
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const vm=require('node:vm');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {inspect}=require('./startup');
const fixture=require('./dom-fixture');
const reference=require('./fixtures/oc-scan-rd-b0.055-to-0.068-t120-seed42.json');
const now=()=>performance.now();
const warmups=3,samples=21;

function stats(values){
  const sorted=values.slice().sort((a,b)=>a-b),n=sorted.length;
  assert.ok(n&&sorted.every(Number.isFinite));
  return [(sorted[(n-1)>>1]+sorted[n>>1])/2,sorted[Math.ceil(.95*n)-1]];
}

function workload(metrics,name,init,advance){
  let longest=0,over=0,slices=0;
  const start=now();
  let since=start;
  function mark(){
    const end=now(),duration=end-since;
    longest=Math.max(longest,duration);
    if(duration>50)over++;
    slices++;since=end;
  }
  const state=init();
  mark();
  let more;
  do{
    more=advance(state);
    mark();
  }while(more);
  metrics[name]=since-start;
  metrics[name+'Max']=longest;
  metrics[name+'Over50']=over;
  metrics[name+'Slices']=slices;
  return state;
}

function measure(file){
  const entry=inspect(file),metrics={};
  const {box,handlers,$,ctx}=fixture.explore(entry.html);
  // 代理全局对象会给 Math 等内置函数增加跨上下文取值开销。
  if(!vm.constants?.DONT_CONTEXTIFY)throw Error('此基线需要 Node.js 22.8 或更新版本。');
  const page=Object.assign(vm.createContext(vm.constants.DONT_CONTEXTIFY),box,{performance});
  function execute(scripts){
    for(const {code} of scripts)new vm.Script(code).runInContext(page);
  }
  const start=now();
  execute(entry.boot);
  metrics.boot=now()-start;
  handlers.DOMContentLoaded();
  metrics.gallery=now()-start;
  const {CA,MV}=page.window;
  const cards=$('exhibits').children,canvas=cards[0].firstElementChild;
  assert.equal(cards.length,34);
  assert.equal(canvas.item.id,'m:forest');
  assert.equal(Object.keys(MV.makers).length,0);
  const load=now();
  execute(entry.covers.length?entry.covers:[{code:page.window.embeddedCovers}]);
  const draw=now();
  MV.cover(canvas,canvas.item.h);
  const painted=now();
  metrics.coverDraw=painted-draw;
  metrics.cover=painted-load;
  metrics.firstCover=painted-start;
  const input=$('find-any'),list=$('find-list');
  const search=now();
  input.onclick();
  metrics.openSearch=now()-search;
  assert.equal(list.children.length,57);
  const typing=now();
  for(const text of ['双曲','同步','角亏 挑战']){
    input.value=text;input.oninput();
  }
  metrics.threeInputs=now()-typing;
  assert.deepEqual(list.children.map(el=>el.dataset.hit),['c:arrow-turn']);

  const scan=workload(metrics,'scan',()=>{
    const s=new CA.Scan(new CA.Study('rd',{seed:42}),120);
    s.start();return s;
  },s=>{s.step(8);return s.running;});
  assert.deepEqual(Array.from(scan.batch,r=>r.value),reference.samples.map(r=>r.value));
  assert.ok(scan.batch.every(r=>r.status==='done'&&r.step===120));
  const walk=workload(metrics,'walk',()=>new CA.Study('random-walk',{dimension:3,seed:1234,b:32768}),
    s=>!s.seek(256,8));
  assert.equal(walk.frames[1][256].returned,10556);
  const area={g:ctx,w:640,h:448};
  const spiral=workload(metrics,'spiral',()=>new CA.Study('prime-spiral',{upper:66049,seed:42}),s=>{
    s.seek(s.t+1);
    const n=s.frames[0][s.t].n;
    for(let side=0;side<2;side++)CA.spiralPlot.paint(area,n,s.config,side);
    return s.t<128;
  });
  assert.equal(spiral.frames[0][128].count,6595);
  assert.equal(spiral.frames[1][128].count,6595);
  return metrics;
}

function sample(file){
  return new Promise((resolve,reject)=>{
    const thread=new Worker(__filename,{workerData:{file}});
    let result;
    thread.once('message',row=>{result=row;});
    thread.once('error',reject);
    thread.once('exit',code=>{
      if(code||!result)reject(Error('测量线程异常退出 '+code));
      else resolve(result);
    });
  });
}

async function main(files){
  if(!files.length)files.push('.');
  const data=files.map(()=>[]);
  console.error(process.version,'warmups',warmups,'samples',samples,'ms [median, P95]');
  for(let i=0;i<warmups+samples;i++)for(let j=0;j<files.length;j++){
    const k=(i+j)%files.length;
    const row=await sample(files[k]);
    if(i>=warmups){
      if(i===warmups&&!j)console.log(['entry','round',...Object.keys(row)].join(','));
      // 表格和控制台统一从 CSV 精度的读数复算。
      const sampleRow=Object.fromEntries(Object.entries(row).map(([key,v])=>[key,+v.toFixed(3)]));
      console.log([k+1,i-warmups+1,...Object.values(sampleRow)].join(','));
      data[k].push(sampleRow);
    }
    if(j===files.length-1)console.error('round',i+1,'/',warmups+samples);
  }
  for(const [i,rows] of data.entries()){
    const summary={};
    for(const key of Object.keys(rows[0]))summary[key]=stats(rows.map(r=>r[key])).map(x=>+x.toFixed(3));
    console.error(i+1,files[i],JSON.stringify(summary));
  }
}

if(require.main===module){
  if(isMainThread)main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1;});
  else parentPort.postMessage(measure(workerData.file));
}
module.exports={measure,stats,workload};
