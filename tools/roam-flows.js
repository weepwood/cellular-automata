'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');

module.exports=async function roamFlows(page,url){
  const b=id=>page.locator('#'+id),click=id=>b(id).click();
  const wait=(pattern,id='measure')=>b(id).filter({hasText:pattern}).waitFor();
  const tune=(id,v)=>b(id).evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'));},v);
  const save=async id=>{
    const [d]=await Promise.all([page.waitForEvent('download'),click(id)]);
    return fs.readFileSync(await d.path());
  };
  await page.goto(url+'/index.html#pendulum');
  await click('lab-list');await click('lab-museum');
  const frame=page.frameLocator('#museum-frame');
  await frame.locator('.rooms button').first().waitFor();
  await frame.getByRole('button',{name:'3D 漫游',exact:true}).click();
  assert.equal(await frame.locator('.rooms button').count(),4);
  await frame.locator('.rooms button').first().click();
  await frame.locator('#measure').filter({hasText:'距主树'}).waitFor();
  await frame.locator('#lab').click();
  await b('museum-window').waitFor({state:'hidden'});
  await b('lab-go-pendulum').focus();await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'lab-go-flow');
  await page.goto(url+'/mathverse.html#forest');
  await wait(/距主树 13.0/);
  await click('trace');await click('cancel-capture');
  await b('stage').focus();
  await page.keyboard.down('w');
  try{await wait(/距主树 12/);}finally{await page.keyboard.up('w');}
  await page.keyboard.press('v');await wait(/主树 13/);await page.keyboard.press('v');await wait(/距主树/);
  await click('to-city');await wait(/187 座塔/);await tune('range',6);await wait(/379 座塔/);
  await b('stage').focus();
  await page.keyboard.press('d');await wait(/距原点 (?!0[.]00)/);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const distance=(await b('measure').textContent()).match(/距原点 [0-9.]+/)[0];
  await click('perspective');
  await page.waitForFunction(()=>!document.getElementById('measure').textContent.includes('足迹'));
  assert.ok((await b('measure').textContent()).includes(distance));
  await click('perspective');await click('action');await wait(/距原点 0[.]00/);
  await click('to-maze');await wait(/站点 00/);
  await page.keyboard.press('e');await wait(/站点 01/);
  await click('action');await wait(/站点 00/);
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const i of [3,10,23]){
    await page.locator('#directions button').filter({hasText:String(i).padStart(2,'0')}).click();
  }
  await wait(/抵达出口 11/);
  await click('perspective');await wait(/抵达出口 11/);await click('perspective');
  console.log('PASS desktop catalog, 3D filter, keyboard navigation, forest, city, maze gates and reduced motion');

  await click('trace');await click('to-drawing');await tune('range',24);
  await click('next');await click('copies-6');await click('rule-1');await tune('margin',11);
  await click('to-garden');await wait(/第 0 代/);await click('step');await wait(/第 1 代/);await click('next');
  const saved=await save('art-json'),json=JSON.parse(saved);
  assert.deepEqual([json.version,json.source.kind,json.rule,json.copies,json.generation],[2,'maze','B36/S23',6,1]);
  await click('art-park');await wait(/林间路线 0%/);
  const original=await b('measure').textContent();
  await click('run');await wait(/林间路线 [1-9]/);await click('run');
  await click('perspective');await wait(/金线为原路线/,'gesture');
  await click('next');await click('art-leave');await wait(/抵达出口 11/);
  await page.reload();await click('journey');
  await b('open-work').setInputFiles({name:'maze.json',mimeType:'application/json',buffer:saved});
  await wait(/第 1 代/);await click('next');await click('art-park');await wait(/林间路线 0%/);
  assert.equal(await b('measure').textContent(),original);
  await click('leave-work');await page.goto(url+'/mathverse.html#fourier');
  await wait(/均方根误差/);
  const box=await b('stage').boundingBox();
  const move=(x,y)=>page.mouse.move(box.x+box.width*x,box.y+box.height*y,{steps:5});
  await move(.4,.34);await page.mouse.down();await move(.69,.29);await move(.62,.71);await move(.4,.34);await page.mouse.up();
  await click('trace');await click('to-drawing');await click('next');await click('rule-2');await click('to-garden');await click('next');
  const ink=JSON.parse(await save('art-json'));
  assert.equal(ink.source.kind,'fourier');assert.equal(ink.source.points.length,192);
  assert.equal(ink.rule,'B2/S');
  await page.emulateMedia({reducedMotion:'no-preference'});
  console.log('PASS trail and freehand to Fourier, symmetry, alternative rules, forest journey and v2 restore');
};
