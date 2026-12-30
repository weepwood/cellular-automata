'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async function kinetic(page){
  await page.setViewportSize({width:1440,height:900});await page.reload();
  const click=require('./controls')(page),read=()=>page.evaluate(()=>app.lab.study.export());
  const done=()=>page.waitForFunction(()=>app.lab.active&&app.lab.target==null,null,{timeout:45000});
  const open=async id=>{await click('lab-go-'+id);await done();};
  for(const id of ['traffic','particles']){
    await open(id);
    const before=await read(),layers=page.locator('#field-layers button');
    await layers.nth(1).click();await click('lab-canvas-a');
    assert.match(await page.textContent('#lab-data-b'),id==='traffic'?/速度.*前方/:/速率/);
    await layers.nth(2).click();assert.equal(before,await read());
    await click('field-seed');await click('lab-canvas-b');await done();
    const saved=await read();assert.equal(JSON.parse(saved).config.events.length,1);
    await click('lab-files');
    const [file]=await Promise.all([page.waitForEvent('download'),click('lab-export')]);
    const buffer=fs.readFileSync(await file.path());assert.equal(buffer.toString(),saved);await click('lab-close');
    await click('field-undo');await done();assert.equal(JSON.parse(await read()).config.events.length,0);
    await click('lab-files');await page.setInputFiles('#lab-upload',{name:id+'.json',mimeType:'application/json',buffer});
    await click('lab-accept');await done();assert.equal(await read(),saved);
    await click('lab-scan');await page.waitForFunction(()=>!app.lab.scan.run.running,null,{timeout:45000});
    assert.equal(await page.locator('#scan-grid button:enabled').count(),15);
    const recipe=await page.evaluate(()=>app.lab.scan.run.batch[7].recipe);
    await page.locator('#scan-grid button').nth(7).click();await done();
    assert.equal(await read(),recipe);
  }
  for(const id of ['snow','dla','rd','map','eca']){
    await open(id);const before=await read();
    if(id==='map'||id==='eca')await click('lab-alternate');
    else await page.locator('#field-layers button').nth(id==='dla'?3:4).click();
    assert.equal(await read(),before);
    if(id==='map')assert.match(await page.textContent('#lab-data-b'),/x = .*r =/);
  }
  await click('lab-loop');await click('lab-loop-clear');assert.equal(await page.isVisible('#lab-loop-clear'),false);
  await click('lab-loop');await page.locator('#lab-clock').press('End');await click('lab-loop');
  assert.equal(await page.getAttribute('#lab-loop','aria-pressed'),'true');
  await click('btn-play');await page.waitForFunction(()=>app.lab.study.t>=120&&app.lab.study.t<=124&&app.running);
  await page.waitForFunction(()=>app.lab.study.t>=126&&app.running);
  await page.waitForFunction(()=>app.lab.study.t<=122&&app.running);
  await click('btn-play');assert(await page.evaluate(()=>!app.running&&app.lab.study.t>=120));
  await click('lab-loop');await click('restart');assert.equal(JSON.parse(await read()).step,0);
  await click('lab-home');
  console.log('PASS traffic, particles, two maps, intervention, replay, growth fronts, difference field, cobweb and interval playback');
};
