'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
module.exports=async function exploreFlows(page,url){
  const f=page.frameLocator('#museum-frame'),b=id=>f.locator('#'+id),click=id=>b(id).click();
  const tune=(id,v)=>b(id).evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'));},v);
  const wait=(id,text)=>b(id).filter({hasText:text}).waitFor();
  const restore=async(quick=false)=>{
    await page.reload();
    if(quick)await page.click('#last-art');
    else{await page.click('#open-art');await click('resume-work');}
  };
  await page.goto(url+'/index.html');
  await page.waitForSelector('#explore[open]');
  const select=async(key,count)=>{
    await page.click(key==='walk'?'[data-topic="walk"]':'[data-section="'+key+'"]');
    assert.equal(await page.locator('[data-entry]').count(),count);
  };
  for(const [q,id] of [['兰顿蚂蚁','grid'],['gray–scott','rd'],['同图异规','eca'],['不应期','brain'],['听见同步','fire'],['沿路带回一支箭','m:city'],['三磁体摆','magnet']]){
    await page.fill('#find-any',q);
    assert.equal(await page.locator('[data-entry]').count(),1);
    assert.equal(await page.locator('[data-entry]').getAttribute('data-entry'),id);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('[data-entry]').first().evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.fill('#find-any','no-such-exhibit');
  assert.ok(await page.locator('#no-results').isVisible());
  await page.click('#clear-filters');
  const totals=await page.evaluate(()=>({all:CA.catalog.labOrder.length+1+MV.halls.length,
    lab:CA.catalog.labOrder.length+1,museum:MV.halls.length,walk:MV.worlds.length}));
  assert.equal(await page.locator('[data-entry]').count(),totals.all);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'find-any');
  await page.click('#open-art');
  await b('source-cube').waitFor();
  assert.equal(await f.locator('.process figcaption').count(),3);
  assert.equal(await f.locator('.traces button').count(),7);
  await click('close');await click('home');
  await select('walk',totals.walk);await select('lab',totals.lab);await select('museum',totals.museum);
  await page.fill('#find-any','双曲');assert.equal(await page.locator('[data-entry]').count(),2);
  await page.fill('#find-any','非欧');
  await page.locator('[data-entry="m:maze"]').waitFor();
  await page.press('#find-any','Enter');
  await page.locator('#museum-window[open]').waitFor();
  await f.locator('h1').filter({hasText:'非欧几何迷宫'}).waitFor();
  await wait('measure','无限迷宫');
  await page.emulateMedia({reducedMotion:'reduce'});
  for(let i=0;i<8;i++)await f.locator('#directions button').nth(2).click();
  await wait('measure','归途 8 站');
  await click('home');await page.click('#return-scene');await wait('measure','归途 8 站');
  await click('trace');await click('to-drawing');await tune('range',27);
  await wait('autosave','已自动保存');await restore(true);
  // The iframe initially exposes a native range at 50 before the resume message arrives.
  await wait('workstage','02 / 03');
  await wait('measure','均方根误差');
  assert.equal(await b('range').inputValue(),'27');
  await click('home');await page.click('[data-entry="m:cube"]');await click('trace');await click('mix-source');
  await tune('weight',42);await tune('offset',25);await click('reverse');await click('mix-accept');
  await click('next');await click('copies-3');await click('rule-1');await tune('margin',15);
  await restore();await b('margin').waitFor();
  assert.equal(await b('margin').inputValue(),'15');
  assert.equal(await b('copies-3').getAttribute('aria-pressed'),'true');
  await click('to-garden');await click('step');await click('step');await wait('measure','第 2 代');
  const expected=await b('measure').textContent();await restore();await wait('measure',expected);
  await click('next');
  const [download]=await Promise.all([page.waitForEvent('download'),click('art-json')]);
  const doc=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  const {a,b:second,weight,offset,reverse}=doc.source;
  assert.deepEqual([doc.version,doc.generation,doc.rule,a.kind,second.kind,weight,offset,reverse],[3,2,'B36/S23','maze','cube',42,25,true]);
  await click('art-park');await click('step');await tune('range',34);await click('perspective');
  await restore();await wait('measure','林间路线');
  assert.equal(await b('range').inputValue(),'34');
  assert.equal(await b('perspective').textContent(),'第一人称');
  await click('journey');await click('remix');
  assert.equal(await b('weight').inputValue(),'42');assert.equal(await b('offset').inputValue(),'25');
  await page.emulateMedia({reducedMotion:'no-preference'});
  console.log('PASS unified gallery, infinite gates, weave v3, auto-restore drawing, seed options, garden, forest and remix');

  // Exercise the first frame of a direct entry, including a clock earlier than the resume event.
  await page.addInitScript(()=>{
    const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=callback=>{
      window.requestAnimationFrame=raf;
      return raf(()=>callback(0));
    };
    Object.defineProperty(window,'localStorage',{configurable:true,get(){throw Error('storage disabled');}});
  });
  await page.goto(url+'/mathverse.html#post');
  await page.locator('#measure').filter({hasText:'少传'}).waitFor();
  await page.click('#trace');await page.click('#to-drawing');
  await page.locator('#autosave').filter({hasText:'本地保存失败'}).waitFor();
  await page.click('#next');await page.click('#to-garden');await page.click('#step');await page.click('#next');
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#art-json')]);
  const record=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.deepEqual([record.version,record.source.kind,record.generation],[3,'post',1]);
  console.log('PASS early animation timestamp, postal route, disabled storage warning and JSON fallback');
};
