'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async function texture(page){
  const click=require('./controls')(page);
  const done=()=>page.waitForFunction(()=>app.lab.active&&app.lab.target==null,null,{timeout:30000});
  const read=()=>page.evaluate(()=>app.lab.study.export());
  const download=async id=>{
    const [file]=await Promise.all([page.waitForEvent('download'),click(id)]);
    return fs.readFileSync(await file.path());
  };
  await click('lab-go-rd');await done();
  for(const width of [980,1024,1180,1440]){
    await page.setViewportSize({width,height:width===980?615:800});
    const bad=await page.evaluate(()=>[...document.querySelectorAll('.studio button,.lab-control-row button,#field-actions button,#field-tools button,#field-feed')]
      .filter(b=>b.clientWidth&& (b.getBoundingClientRect().left<0||b.getBoundingClientRect().right>innerWidth+1||b.scrollWidth>b.clientWidth+2))
      .map(b=>[b.id||b.textContent,b.scrollWidth,b.clientWidth,b.getBoundingClientRect().right]));
    assert.deepEqual(bad,[],width+'px '+JSON.stringify(bad));
  }
  assert.match(await page.textContent('#lab-cap-a'),/斑马/);
  assert.match(await page.textContent('#lab-cap-b'),/豹纹/);
  await click('field-probe');await click('lab-canvas-b');
  assert.match(await page.textContent('#lab-data-b'),/U .*V /);
  const before=await read();
  for(let i=1;i<4;i++)await page.locator('#field-layers button').nth(i).click();
  assert.equal(before,await read());
  await page.locator('#field-layers button').first().click();
  await page.locator('#lab-clock').press('Home');await done();
  for(let i=0;i<5;i++){
    await page.locator('#lab-presets button').nth(i).click();await done();
    assert.equal(await page.locator('#lab-presets button[aria-pressed=true]').count(),1);
  }
  await click('field-pin');await page.locator('#field-feed').press('ArrowRight');await done();
  await click('lab-guide');await page.locator('#field-bias').press('End');await click('field-apply');
  await done();assert.equal(JSON.parse(await read()).config.bias,.18);
  await click('field-seed');
  const rect=await page.locator('#lab-canvas-b').boundingBox();
  await page.mouse.move(rect.x+130,rect.y+120);await page.mouse.down();
  await page.mouse.move(rect.x+241,rect.y+160,{steps:6});await page.mouse.up();
  const stroke=JSON.parse(await read()).config.events;
  assert(stroke.length>2&&stroke.every(e=>e.r===4));
  await click('field-brush');await page.tap('#lab-canvas-b');
  assert.equal(JSON.parse(await read()).config.events.length,stroke.length+1,'一次触摸只提交一个点');
  assert.equal(JSON.parse(await read()).config.events.at(-1).r,5);
  await click('field-undo');await done();
  assert.deepEqual(JSON.parse(await read()).config.events,stroke);
  const saved=await read();
  await click('lab-files');const bytes=await download('lab-export');
  assert.equal(bytes.toString(),saved);
  await click('lab-close');await click('lab-go-snow');await done();await click('lab-files');
  await page.setInputFiles('#lab-upload',{name:'texture.json',mimeType:'application/json',buffer:bytes});
  await click('lab-accept');await done();assert.equal(await read(),saved);
  await click('lab-scan');
  await page.waitForFunction(()=>!app.lab.scan.run.running,null,{timeout:30000});
  assert.equal(await page.locator('#scan-grid button:enabled').count(),15);
  const pick=await page.evaluate(()=>app.lab.scan.run.batch[8].recipe);
  const csv=(await download('scan-csv')).toString();
  assert.equal(csv.split(/\r?\n/).length,16);assert.match(csv,/repeatOf.*status/);
  assert.equal((await download('scan-image')).readUInt32BE(16),1920);
  await page.locator('#scan-grid button').nth(8).click();await done();
  assert.equal(await read(),pick);
  await click('lab-120');await done();
  await click('lab-scan');await click('scan-stop');
  assert(await page.evaluate(()=>app.lab.scan.run.batch.some(x=>x.status==='cancelled')));
  await page.keyboard.press('Escape');await page.waitForSelector('#lab-dialog',{state:'hidden'});
  await click('lab-home');
  console.log('PASS Gray-Scott textures, layers, desktop sizing, drag seeding, undo, JSON, scan, replay, CSV, PNG and stop');
};
