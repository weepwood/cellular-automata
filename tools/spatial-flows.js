'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');

module.exports=async function spatial(page) {
  const click=id=>page.click('#'+id);
  const snap=()=>page.evaluate(()=>CA.Experiment.snapshot(app.session.auto));
  const restart=async()=>{
    await page.reload();
    await page.waitForFunction(()=>!!window.app);
  };
  const range=(id,v)=>page.locator('#'+id).evaluate((e,v)=>{
    e.value=v;
    e.dispatchEvent(new Event('input'));
  },v);

  await page.setViewportSize({width:1280,height:720});
  await page.evaluate(()=>localStorage.clear());
  await restart();
  await click('mode-space');
  const origin=await snap();
  await click('view-trail');
  assert.deepEqual(await snap(),origin);
  await click('grow-trail');
  const plane=await snap();
  assert.equal(plane.generation,16);
  assert.equal(await page.textContent('#trail-span'),'0 → 16 代');
  await range('trail-depth',8);
  assert.equal(await page.textContent('#trail-span'),'9 → 16 代');
  await click('back');
  assert.equal(await page.textContent('#trail-span'),'8 → 15 代');
  await click('btn-step');
  await click('center-live');
  await click('spin');
  const yaw=await page.evaluate(()=>app.space.yaw);
  await page.waitForFunction(y=>app.space.yaw!==y,yaw);
  await click('spin');
  await click('overhead');
  assert.equal(await page.evaluate(()=>app.space.pitch),Math.PI/2);
  await click('apply-size');
  assert.deepEqual(await snap(),plane);
  console.log('PASS timeline layers, 16 steps, history cursor, focus, orbit and overhead');

  await click('view-volume');
  const original=await snap();
  assert.equal(original.depth,25);
  assert.equal(original.cells.length,25**3);
  await page.focus('#ca-canvas');
  const priorYaw=await page.evaluate(()=>app.space.yaw);
  await page.keyboard.press('d');
  assert.ok(await page.evaluate(y=>app.space.yaw>y,priorYaw));
  await click('center-live');
  assert.ok(await page.evaluate(()=>app.space.scale>1));
  await click('apply-size');
  assert.deepEqual(await snap(),original);
  await click('patterns-toggle');
  assert.equal(await page.locator('[data-pattern]').count(),12);
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('[data-pattern] canvas')].every(c=>
    c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>0))));
  await page.click('[data-pattern="b:sphere"]');
  assert.equal((await snap()).cells.reduce((a,b)=>a+b),762);
  await click('btn-step');
  await click('mode-flat');
  assert.deepEqual(await snap(),plane);
  await click('mode-space');
  assert.equal((await snap()).generation,1);
  await click('view-trail');
  assert.deepEqual(await snap(),plane);
  await click('view-volume');
  await click('panel-toggle');
  await page.fill('#volume-rule','B27/S4');
  const before=await snap();
  await click('apply-volume');
  assert.match(await page.textContent('#volume-error'),/0–26/);
  assert.deepEqual(await snap(),before);
  await page.fill('#volume-rule','B1/S');
  await page.check('#volume-wrap');
  await click('apply-volume');
  await click('btn-clear');
  await click('slice-toggle');
  await range('slice',0);
  await page.mouse.move(450,295);
  await page.mouse.down();
  await page.mouse.move(539,312,{steps:4});
  await page.mouse.up();
  await click('plus');
  assert.equal(await page.textContent('#stat-pop'),'0');
  const pos=await page.evaluate(()=>{
    const {size,c,s,p,cx,cy}=app.space.camera;
    const rect=app.renderer.canvas.getBoundingClientRect();
    return [rect.left+cx+(2*c+s)*size,rect.top+cy+(2*s-c)*p*size];
  });
  await page.mouse.click(...pos);
  assert.equal(await page.evaluate(()=>app.session.auto.grid.get(14,11,0)),1);
  await click('slice-toggle');
  await click('btn-step');
  assert.equal(await page.textContent('#stat-pop'),'26');
  assert.equal(await page.evaluate(()=>app.session.auto.grid.get(14,11,24)),1);
  await click('back');
  assert.equal(await page.textContent('#stat-pop'),'1');
  await click('btn-step');
  console.log('PASS independent volume, 12 voxel thumbnails, invalid rule, rotated slice picking, Z wrapping');

  await click('patterns-toggle');
  await page.click('[data-pattern="b:trefoil"]');
  await click('panel-toggle');
  await page.selectOption('#volume-preset','B4,5/S3,4,5');
  await click('apply-volume');
  await page.evaluate(()=>{ for(let n=0;n<8;n++)app.advance();app.render(); });
  const current=await snap();
  await click('files-toggle');
  assert.ok(await page.isDisabled('#export-rle'));
  await page.fill('#exp-name','三维回归');
  await click('save-experiment');
  const [download]=await Promise.all([page.waitForEvent('download'),click('export-json')]);
  const bytes=fs.readFileSync(await download.path());
  assert.deepEqual(JSON.parse(bytes).current,current);
  const control=await page.evaluate(()=>Array.from({length:100},()=>{
    app.advance();
    return JSON.stringify(CA.Experiment.snapshot(app.session.auto));
  }));
  await restart();
  const freshPlane=await snap();
  await click('files-toggle');
  await click('read-experiment');
  await click('accept-open');
  assert.deepEqual(await snap(),current);
  await click('mode-flat');
  assert.deepEqual(await snap(),freshPlane);
  await click('files-toggle');
  const corrupt=JSON.parse(bytes);
  corrupt.current.depth++;
  await page.setInputFiles('#import-file',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(corrupt))});
  await page.waitForSelector('#file-note.error');
  assert.deepEqual(await snap(),freshPlane);
  await page.setInputFiles('#import-file',{name:'ok.json',mimeType:'application/json',buffer:bytes});
  await page.waitForSelector('#preview');
  assert.match(await page.textContent('#preview-summary'),/25 × 25 × 25/);
  await click('accept-open');
  assert.deepEqual(await snap(),current);
  assert.equal(await page.evaluate(frames=>{
    for(let i=0;i<frames.length;i++){
      app.advance();
      if (JSON.stringify(CA.Experiment.snapshot(app.session.auto))!==frames[i]) return i+1;
    }
    app.render();
    return 0;
  },control),0);
  await click('restart');
  assert.deepEqual(await snap(),JSON.parse(bytes).initial);
  console.log('PASS 3D local save, JSON download, reload, corrupt guard, independent 100-frame continuation');

  await click('panel-toggle');
  await page.selectOption('#volume-size','61');
  page.once('dialog',d=>d.accept());
  await click('new-volume');
  await click('panel-toggle');
  await range('volume-density',100);
  await click('close-panel');
  await click('btn-random');
  assert.equal(await page.textContent('#stat-pop'),String(61**3));
  assert.match(await page.textContent('#aggregate'),/合并显示/);
  await click('btn-clear');
  for (const [width,height] of [[320,568],[390,844],[667,375],[844,390],[1024,768],[1440,900]]) {
    await page.setViewportSize({width,height});
    await page.tap('#view-volume');
    await page.tap('#slice-toggle');
    await page.tap('#overhead');
    assert.ok(await page.evaluate(()=>{
      const controls=['view-relief','view-trail','view-volume','slice','slice-toggle','center-live','spin','overhead'];
      return controls.every(id=>{
        const e=document.getElementById(id);
        const b=e.getBoundingClientRect();
        return b.width>0 && e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
      });
    }),width+' spatial controls');
    await page.tap('#slice-toggle');
    await page.tap('#view-trail');
    await page.tap('#view-relief');
  }
  await click('mode-flat');
  assert.deepEqual(await snap(),freshPlane);
  console.log('PASS large 61³ volume aggregation, 6 layouts, touch targets and main experiment isolation');
};
