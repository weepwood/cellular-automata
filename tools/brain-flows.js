'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async function brainFlows(page,url){
  const tapControl=require('./controls')(page,'tap');
  const ready=()=>page.waitForFunction(()=>window.app?.lab.study?.id==='brain'&&app.lab.target==null);
  const read=()=>page.evaluate(()=>app.lab.study.export());
  const tapCell=async(x,y)=>{
    const p=await page.evaluate(([x,y])=>{
      const canvas=document.getElementById('lab-canvas-b'),rect=canvas.getBoundingClientRect();
      const [u,v]=canvas.fieldProjection.screen(x,y);
      return [rect.left+u,rect.top+v];
    },[x,y]);
    await page.touchscreen.tap(...p);
  };
  const download=async id=>{
    const [file]=await Promise.all([page.waitForEvent('download'),page.tap('#'+id)]);
    return fs.readFileSync(await file.path());
  };
  await page.goto('about:blank');
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(url+'/index.html#brain');await ready();
  assert.equal(await page.evaluate(()=>app.lab.study.history.current[1].on),116);
  await page.selectOption('#brain-pattern','empty');await ready();
  await page.tap('#brain-on');await tapCell(32,32);await tapCell(32,33);
  await page.tap('#brain-dying');await tapCell(31,32);await tapCell(31,33);
  await page.tap('#brain-off');await tapCell(32,33);
  assert.equal(await page.evaluate(()=>app.lab.study.history.current[1].on),1);
  await page.tap('#field-undo');await ready();
  const saved=await read();
  assert.equal(JSON.parse(saved).step,0);
  assert.deepEqual(JSON.parse(saved).config.events.map(e=>e.state),[1,1,2,2]);
  const png=await download('field-picture');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1920,1080]);
  await tapControl('lab-files');
  const bytes=await download('lab-export');
  assert.equal(bytes.toString(),saved);
  await page.tap('#lab-close');await page.tap('#field-random');await ready();
  await tapControl('lab-files');
  await page.setInputFiles('#lab-upload',{name:'brain.json',mimeType:'application/json',buffer:bytes});
  await page.tap('#lab-accept');await ready();
  assert.equal(await read(),saved);
  for(const [width,height] of [[320,568],[390,844],[667,375],[768,900],[1024,768]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>app.lab.visible===(app.lab.narrow.matches?'b':'both'));
    assert.ok(await page.evaluate(()=>{
      const controls=['brain-tools','brain-pens','field-actions','lab-controls'];
      const rect=selector=>document.querySelector('#lab-side-b '+selector).getBoundingClientRect();
      const board=rect('canvas');
      return controls.every(id=>{
        const el=document.getElementById(id);
        return el.scrollWidth<=el.clientWidth+1;
      })&&board.height>60&&rect('.lab-cap').bottom<=board.top+1&&rect('.lab-data').top>=board.bottom-1
        &&document.getElementById('lab-hint').clientHeight>0;
    }),'三态元胞画布与操作区 '+width+' × '+height);
  }
  await page.setViewportSize({width:390,height:844});
  await page.tap('#brain-challenge');
  assert.ok(await page.isHidden('#challenge-open-model'));
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  await page.fill('#challenge-guess-number','28');await page.tap('#challenge-lock');
  assert.match(await page.textContent('#challenge-live-metric'),/开 28 格.*濒死 22 格/);
  await page.tap('#challenge-counter');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  await page.fill('#challenge-guess-number','0');await page.tap('#challenge-lock');
  assert.match(await page.textContent('#challenge-live-metric'),/开 0 格.*濒死 2 格/);
  await page.tap('#challenge-open-model');await ready();
  const recipe=JSON.parse(await read());
  assert.deepEqual([recipe.config.start,recipe.step],['triple',8]);
  await page.goto('about:blank');
  await page.setViewportSize({width:1440,height:900});
  await page.goto(url+'/index.html#challenges/brain-wave');
  await page.waitForSelector('#challenge-tab-brain-wave[aria-pressed=true]');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('about:blank');
  console.log('PASS Brian’s Brain: touch brushes, restore, PNG, narrow layout, reduced motion, challenge and replay');
};
