'use strict';
// 在新浏览器上下文中打开本地入口。双 rAF 表示页面有一次绘制机会，不推断像素上屏时间。
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {stats}=require('./perf-baseline');
const samples=20;
const columns=['fcp','gallery','cover','search','longTasks'];

// 由 Playwright 注入页面，不能依赖 Node 侧的闭包变量。
function observe(){
  const marks=window.ocBaseline={longTasks:null};
  let observer;
  function count(entries){
    marks.longTasks+=entries.filter(t=>t.duration>50).length;
  }
  if(window.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
    marks.longTasks=0;
    observer=new PerformanceObserver(list=>count(list.getEntries()));
    observer.observe({type:'longtask',buffered:true});
  }
  const afterFrame=fn=>requestAnimationFrame(()=>requestAnimationFrame(()=>fn(performance.now())));
  window.addEventListener('DOMContentLoaded',()=>{
    const cover=MV.cover;
    MV.cover=function(...args){
      const result=cover.apply(this,args);
      MV.cover=cover;
      afterFrame(time=>{marks.cover=time;});
      return result;
    };
    afterFrame(time=>{
      if(document.querySelector('#explore[open]')&&document.querySelectorAll('[data-entry]').length===CA.catalog.labOrder.length+1+MV.halls.length)
        marks.gallery=time;
    });
  },{once:true});
  document.addEventListener('keydown',e=>{
    if(e.target.id!=='find-any'||e.key!=='Backspace')return;
    const start=performance.now();
    afterFrame(time=>{
      const rows=document.querySelectorAll('[data-hit]');
      if(rows.length!==1||rows[0].dataset.hit!=='c:arrow-turn')return;
      marks.search=time-start;
      // 截止到同一次绘制机会，收齐尚未送达回调的记录，排除后续自动化等待。
      if(observer){
        count(observer.takeRecords());
        observer.disconnect();
      }
    });
  },true);
}

async function sample(browser,url){
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  try{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.addInitScript(observe);
    await page.goto(url);
    await page.waitForFunction(()=>ocBaseline.gallery&&ocBaseline.cover);
    const resources=[];
    page.on('request',req=>resources.push(req.url()));
    await page.keyboard.press('/');
    for(const text of ['双曲','同步','角亏 挑战x']){
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.insertText(text);
    }
    await page.keyboard.press('Backspace');
    await page.waitForFunction(()=>ocBaseline.search>0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(resources,[],'搜索期间不应再请求封面或其他资源');
    return await page.evaluate(()=>({...ocBaseline,
      fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null}));
  }finally{await page.close();}
}
function summarize(rows){
  return Object.fromEntries(columns.map(key=>{
    const values=rows.map(row=>row[key]);
    return [key,values.includes(null)?null:stats(values)];
  }));
}
async function main(files){
  const engine=process.env.BROWSER||'chromium';
  const csv=files[0]==='--csv';
  if(csv)files.shift();
  const report=csv?console.error:console.log;
  const browser=await require('playwright-core')[engine].launch({executablePath:process.env.BROWSER_PATH});
  try{
    const runs=(files.length?files:['.']).map(name=>{
      const file=fs.statSync(name).isDirectory()?path.join(name,'index.html'):name;
      return {name,url:pathToFileURL(path.resolve(file)).href,rows:[]};
    });
    report(engine,browser.version(),'1440×900, reduced motion,',samples,'samples, [median, P95]');
    if(csv)console.log(['entry','round',...columns].join(','));
    for(let i=0;i<samples;i++)for(let j=0;j<runs.length;j++){
      const k=(i+j)%runs.length,run=runs[k];
      const row=await sample(browser,run.url);
      run.rows.push(row);
      if(csv)console.log([k+1,i+1,...columns.map(key=>row[key])].join(','));
    }
    for(const {name,rows} of runs)report(name,JSON.stringify(summarize(rows)));
  }finally{await browser.close();}
}
if(require.main===module)main(process.argv.slice(2)).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={observe,summarize};
