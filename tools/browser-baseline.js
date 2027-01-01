'use strict';
// 在新浏览器上下文中打开本地入口。双 rAF 表示页面有一次绘制机会，不推断像素上屏时间。
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
function observe(){
  const marks=window.ocBaseline={longTasks:null};
  if(window.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
    marks.longTasks=0;
    new PerformanceObserver(list=>{marks.longTasks+=list.getEntries().filter(t=>t.duration>50).length;})
      .observe({type:'longtask',buffered:true});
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
      if(rows.length===1&&rows[0].dataset.hit==='c:arrow-turn')marks.search=time-start;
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
    await page.keyboard.insertText('角亏 挑战x');
    await page.keyboard.press('Backspace');
    await page.waitForFunction(()=>ocBaseline.search>0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(resources,[],'搜索期间不应再请求封面或其他资源');
    return await page.evaluate(()=>({...ocBaseline,
      fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null}));
  }finally{await page.close();}
}
async function main(files){
  const engine=process.env.BROWSER||'chromium';
  const browser=await require('playwright-core')[engine].launch({executablePath:process.env.BROWSER_PATH});
  try{
    const runs=(files.length?files:['.']).map(name=>{
      const file=fs.statSync(name).isDirectory()?path.join(name,'index.html'):name;
      return {name,url:pathToFileURL(path.resolve(file)).href,rows:[]};
    });
    console.log(engine,browser.version(),'1440×900, reduced motion, 20 samples, [median, P95]');
    for(let i=0;i<20;i++)for(let j=0;j<runs.length;j++){
      const run=runs[(i+j)%runs.length];
      run.rows.push(await sample(browser,run.url));
    }
    for(const {name,rows} of runs){
      const stats={};
      for(const key of Object.keys(rows[0])){
        const values=rows.map(row=>row[key]);
        values.sort((a,b)=>a-b);
        stats[key]=values.includes(null)?null:[(values[9]+values[10])/2,values[18]];
      }
      console.log(name,JSON.stringify(stats));
    }
  }finally{await browser.close();}
}
main(process.argv.slice(2)).catch(error=>{console.error(error);process.exitCode=1;});
