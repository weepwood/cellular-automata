'use strict';
// 默认测脚本装载至 DOMContentLoaded 回调注册。--ui 加测 DOM 桩初始化与搜索。
// 文件读取、创建 VM、浏览器布局及像素绘制均不计时。
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');

function inspect(entry){
  const file=fs.statSync(entry).isDirectory()?path.join(entry,'index.html'):entry;
  const html=fs.readFileSync(file,'utf8');
  const read=src=>fs.readFileSync(path.join(path.dirname(file),src),'utf8');
  const scripts=text=>Array.from(text.matchAll(/<script(?: src="([^"]+)"( defer)?)?>([\s\S]*?)<\/script>/g),
    m=>({src:m[1],defer:!!m[2],index:m.index,code:m[1]?read(m[1]):m[3]}));
  const template=/<template id="museum-covers">([\s\S]*?)<\/template>/;
  const active=html.replace(template,'');
  const boot=scripts(active),covers=scripts(html.match(template)?.[1]||'');
  const css=Array.from(active.matchAll(/<link rel="stylesheet" href="([^"]+)">|<style>([\s\S]*?)<\/style>/g),
    ([,src,code])=>({src,code:src?read(src):code}));
  const bytes=list=>list.reduce((n,{code})=>n+Buffer.byteLength(code),0);
  const external=[...boot,...css].filter(s=>s.src);
  const explore=active.indexOf('<dialog id="explore"');
  return {html,boot,covers,css,stats:{
    scripts:boot.length,jsBytes:bytes(boot),coverScripts:covers.length,coverBytes:bytes(covers),
    totalJsBytes:bytes(boot)+bytes(covers),styles:css.length,cssBytes:bytes(css),
    initialRequests:1+external.length,initialBytes:Buffer.byteLength(html)+bytes(external),
    beforeExplore:boot.filter(s=>!s.defer&&s.index<explore).length
  }};
}

function prepareUI(html){
  const {box,Element,$,handlers,boardReads}=require('./dom-fixture')(html);
  const dialog=$('explore'),scroll=new Element(),feature=new Element();
  dialog.querySelector=name=>name==='.portal-scroll'?scroll:feature;
  dialog.querySelectorAll=()=>[];
  $('ribbon').parentElement=feature;
  $('lab-name').parentElement=new Element();
  $('pick-study').append(new Element());
  box.document.getElementById=id=>id.startsWith('lab-go-')?$('lab-nav').children.find(b=>b.id===id):$(id);
  box.document.createElementNS=()=>new Element();
  box.location=box.window.location={hash:'',protocol:'file:'};
  box.matchMedia=box.window.matchMedia=query=>({matches:/min-width:\s*980px/.test(query),addEventListener(){}});
  // 不触发异步相交或动画。首屏指标到同步创建目录为止，不包括延迟加载的封面。
  box.IntersectionObserver=class {observe(){} disconnect(){}};
  return {box,run(start){
    handlers.DOMContentLoaded();
    const gallery=performance.now()-start;
    const {CA,MV}=box.window;
    const expected=CA.catalog.entries(CA.models,MV,CA.Challenge.cards);
    if(!dialog.open||$('exhibits').children.length!==expected.gallery.length||boardReads())throw Error('图册初始化异常');
    const input=$('find-any'),list=$('find-list');
    const openStart=performance.now();
    (input.onclick||input.onfocus)();
    const openSearch=performance.now()-openStart;
    if(list.children.length!==expected.all.length)throw Error('搜索入口数异常');
    const searchStart=performance.now();
    for(const word of ['双曲','同步','角亏 挑战']){
      input.value=word;input.oninput();
    }
    const threeInputs=performance.now()-searchStart;
    if(list.children.length!==1||list.children[0].dataset.hit!=='c:arrow-turn')throw Error('搜索结果异常');
    return {gallery,openSearch,threeInputs};
  }};
}

function measure(entry,index,ui=false){
  const fixture=ui?prepareUI(entry.html):null;
  const globals=fixture?.box||{window:{addEventListener(type,fn){if(type==='DOMContentLoaded')globals.ready=fn;}}};
  const context=fixture?.box||vm.createContext(globals);
  const codes=entry.boot.map(({code},n)=>code+'\n// fresh '+index+'-'+n);
  const start=performance.now();
  const compiled=codes.map(code=>new vm.Script(code));
  const parsed=performance.now();
  for(const script of compiled)script.runInContext(context);
  const end=performance.now();
  // 同一轮可以包含旧版站点，每份产物按自己的实验目录检查脚本是否注册完整。
  const {CA,MV}=globals.window,order=CA?.studio?.order;
  if((!fixture&&!globals.ready)||!order?.length||CA.models.size!==order.length||
    !order.every(id=>CA.models.has(id))||MV.halls.length!==12)
    throw Error('启动脚本未正常注册');
  return {compile:parsed-start,execute:end-parsed,total:end-start,...fixture?.run(start)};
}

// 每轮使用一个短生命周期的线程，避免重复编译时积累大量独立的 VM 上下文。
function round(paths,i,ui){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{paths,i,ui}});
    worker.once('message',resolve);
    worker.once('error',reject);
    worker.once('exit',code=>{if(code)reject(Error('测量线程退出 '+code));});
  });
}
async function main(paths){
  const ui=paths[0]==='--ui';
  if(ui)paths.shift();
  if(!paths.length)paths.push('.');
  const warmups=5,count=31,times=paths.map(()=>[]);
  for(let i=0;i<warmups+count;i++){
    const samples=await round(paths,i,ui);
    if(i>=warmups)samples.forEach((sample,k)=>times[k].push(sample));
  }
  console.log(process.version,warmups,'warmups,',count,'samples, median / P95 ms',ui?'(DOM stub)':'');
  paths.forEach((file,k)=>{
    const stats=inspect(file).stats;
    for(const key of Object.keys(times[k][0])){
      const sorted=times[k].map(row=>row[key]).sort((a,b)=>a-b);
      stats[key]=Number(sorted[Math.floor(count/2)].toFixed(3));
      stats[key+'P95']=Number(sorted[Math.ceil(count*.95)-1].toFixed(3));
    }
    console.log(file,JSON.stringify(stats));
  });
}
if(require.main===module){
  if(isMainThread)main(process.argv.slice(2)).catch(err=>{console.error(err);process.exitCode=1;});
  else{
    const {paths,i,ui}=workerData,samples=[];
    for(let j=0;j<paths.length;j++){
      const k=(i+j)%paths.length;
      samples[k]=measure(inspect(paths[k]),i*paths.length+k,ui);
    }
    parentPort.postMessage(samples);
  }
}
module.exports={inspect,measure};
