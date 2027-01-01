'use strict';
// 只测脚本装载至 DOMContentLoaded 回调注册。文件读取、创建 VM、布局及绘图均不计时。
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

function measure(entry,index){
  const globals={window:{addEventListener(type,fn){if(type==='DOMContentLoaded')globals.ready=fn;}}};
  const context=vm.createContext(globals);
  const codes=entry.boot.map(({code},n)=>code+'\n// fresh '+index+'-'+n);
  const start=performance.now();
  const compiled=codes.map(code=>new vm.Script(code));
  const parsed=performance.now();
  for(const script of compiled)script.runInContext(context);
  const end=performance.now();
  // 同一轮可以包含旧版站点，每份产物按自己的实验目录检查脚本是否注册完整。
  const {CA,MV}=globals.window,order=CA?.studio?.order;
  if(!globals.ready||!order?.length||CA.models.size!==order.length||
    !order.every(id=>CA.models.has(id))||MV.halls.length!==12)
    throw Error('启动脚本未正常注册');
  return {compile:parsed-start,execute:end-parsed,total:end-start};
}

// 每轮使用一个短生命周期的线程，避免重复编译时积累大量独立的 VM 上下文。
function round(paths,i){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{paths,i}});
    worker.once('message',resolve);
    worker.once('error',reject);
    worker.once('exit',code=>{if(code)reject(Error('测量线程退出 '+code));});
  });
}
async function main(paths){
  if(!paths.length)paths.push('.');
  const warmups=5,count=31,times=paths.map(()=>[]);
  for(let i=0;i<warmups+count;i++){
    const samples=await round(paths,i);
    if(i>=warmups)samples.forEach((sample,k)=>times[k].push(sample));
  }
  console.log(process.version,warmups,'warmups,',count,'samples, median ms');
  paths.forEach((file,k)=>{
    const median=key=>Number(times[k].map(row=>row[key]).sort((a,b)=>a-b)[Math.floor(count/2)].toFixed(3));
    console.log(file,JSON.stringify({...inspect(file).stats,compile:median('compile'),execute:median('execute'),total:median('total')}));
  });
}
if(require.main===module){
  if(isMainThread)main(process.argv.slice(2)).catch(err=>{console.error(err);process.exitCode=1;});
  else{
    const {paths,i}=workerData,samples=[];
    for(let j=0;j<paths.length;j++){
      const k=(i+j)%paths.length;
      samples[k]=measure(inspect(paths[k]),i*paths.length+k);
    }
    parentPort.postMessage(samples);
  }
}
module.exports={inspect,measure};
