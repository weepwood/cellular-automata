'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async function nature(page){
  await page.setViewportSize({width:1440,height:900});await page.reload();
  const click=require('./controls')(page);
  const done=()=>page.waitForFunction(()=>app.lab.active&&app.lab.target==null,null,{timeout:45000});
  const read=()=>page.evaluate(()=>app.lab.study.export());
  const active=async id=>{await click('lab-go-'+id);await done();};
  await click('lab-list');
  const paths=page.locator('#lab-paths button');
  const cards=page.locator('#lab-catalog button');
  assert.equal(await cards.count(),await page.evaluate(()=>CA.catalog.labOrder.length+1));
  for(const i of [2,3,4,5,1]){
    await paths.nth(i).click();
    const groups=[[],['fish','birds','fire','traffic','particles'],['snow','dla','sand'],['grid','eca','brain','rd','particles'],['eca','brain','map','sand','traffic'],['lorenz','pendulum','flow','magnet']];
    assert.deepEqual(await cards.evaluateAll(a=>a.map(b=>b.dataset.model)),groups[i]);
    assert.equal(await paths.nth(i).getAttribute('aria-pressed'),'true');
  }
  await page.click('[data-model=fire]');await done();
  assert.equal(JSON.parse(await read()).step,115);
  for(const id of ['fire','sand']){
    if(id==='sand')await active(id);
    assert.equal(JSON.parse(await read()).model,id);
    const before=await read();
    for(const i of [2,1,0])await page.locator('#field-layers button').nth(i).click();
    await click('field-plus');await click('field-fit');await click('lab-canvas-a');
    assert.match(await page.textContent('#lab-data-b'),id==='fire'?/相位.*邻居/:/沙粒.*累计/);
    assert.equal(await read(),before);
    await click('field-seed');await click('lab-canvas-b');await done();
    const saved=await read(),recipe=JSON.parse(saved);
    assert.equal(recipe.config.events.length,1);
    assert.equal(recipe.config.events[0].at,recipe.step-1);
    await click('lab-files');
    const [file]=await Promise.all([page.waitForEvent('download'),click('lab-export')]);
    const buffer=fs.readFileSync(await file.path());assert.equal(buffer.toString(),saved);
    await click('lab-close');await click('field-undo');await done();
    assert.deepEqual(JSON.parse(await read()).config.events,[]);
    await click('lab-files');await page.setInputFiles('#lab-upload',{name:id+'.json',mimeType:'application/json',buffer});
    await click('lab-accept');await done();assert.equal(await read(),saved);
    await click('lab-scan');
    await page.waitForFunction(()=>!app.lab.scan.run.running,null,{timeout:45000});
    assert.equal(await page.locator('#scan-grid button:enabled').count(),15);
    await click('lab-close');
    await click('field-origin');await done();
    assert.notEqual(JSON.parse(await read()).config.start,recipe.config.start);
  }
  for(const id of ['fish','birds']){
    await active(id);await click('herd-detail');await click('herd-follow');
    for(const action of ['btn-step','herd-next']){
      await click(action);await done();
      const offsets=await page.evaluate(()=>{
        const lab=app.lab,s=lab.study,j=lab.flocks.view.id;
        return lab.views.map(({canvas},i)=>{
          const {x,y}=CA.flock.unpack(s.frames[i][s.t].data);
          const [a,b]=canvas.projection.screen(x[j],y[j]);
          return Math.hypot(a-canvas.clientWidth/2,b-canvas.clientHeight/2);
        });
      });
      assert(offsets.every(x=>x<.01));
    }
    await click('herd-unselect');
    assert(await page.evaluate(()=>!app.lab.flocks.view.follow&&app.lab.flocks.view.zoom===1));
  }
  for(const id of ['snow','dla']){
    await active(id);const before=await read();
    await page.locator('#field-layers button').last().click();await click('field-plus');
    assert.equal(await read(),before);
  }
  await active('eca');
  const last=page.locator('#lab-bits button').last(),b=JSON.parse(await read()).config.b;
  await last.click();await done();assert.equal(JSON.parse(await read()).config.b,b^1);
  await click('lab-home');
  console.log('PASS five gallery routes, firefly and sandpile probes, interventions, JSON, scan, follow camera, lattice, ECA controls');
};
