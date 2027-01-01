'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');

module.exports=async function scanFlows(page,url){
  const done=()=>page.waitForFunction(()=>!app.lab.scan.run.running,null,{timeout:45000});
  const recipe=()=>page.evaluate(()=>app.lab.study.export());
  const upload=async data=>{
    await page.setInputFiles('#scan-upload',{name:'scan.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(data))});
    await page.waitForSelector('#scan-preview');
  };
  await page.goto('about:blank');
  await page.goto(url+'/index.html#eca');
  await page.waitForFunction(()=>window.app?.lab.study?.id==='eca'&&app.lab.target==null);
  await page.click('#lab-scan');await done();
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#scan-json')]);
  assert.match(download.suggestedFilename(),/eca-b30-to-184-t120\.json$/);
  const file=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(file.samples.length,15);
  await page.click('#lab-close');
  await page.goto('about:blank');
  await page.setViewportSize({width:390,height:844});
  await page.goto(url+'/index.html#sand');
  await page.waitForFunction(()=>window.app?.lab.study?.id==='sand'&&app.lab.target==null);
  const original=await recipe();
  await page.tap('#lab-files');await page.tap('#lab-map-files');
  await upload(file);
  assert.equal(await recipe(),original);
  await page.tap('#scan-guess');
  assert.ok(await page.isHidden('#scan-hist'));
  await page.tap('#scan-skip');
  assert.match(await page.textContent('#scan-detail'),/第 1 格.*文件原值/);
  await page.tap('#scan-one');await done();
  assert.equal(await page.locator('#scan-grid [data-state=match]').count(),1);
  await upload(file);await page.tap('#scan-guess');
  const best=file.samples.map(s=>s.value).indexOf(Math.max(...file.samples.map(s=>s.value)));
  await page.locator('#scan-grid button').nth(best).tap();
  await page.tap('#scan-lock');await done();
  assert.match(await page.textContent('#scan-verdict'),/猜中了/);
  assert.equal(await page.locator('#scan-grid [data-state=match]').count(),15);
  file.samples[14].value+=1;
  await upload(file);await page.tap('#scan-accept');
  await page.tap('#scan-all');await done();
  assert.equal(await page.locator('#scan-grid [data-state=mismatch]').count(),1);
  await page.tap('#scan-find');
  assert.match(await page.textContent('#scan-detail'),/差值 -1/);
  const [saved]=await Promise.all([page.waitForEvent('download'),page.tap('#scan-json')]);
  assert.deepEqual(JSON.parse(fs.readFileSync(await saved.path(),'utf8')),file);
  assert.equal(await recipe(),original);
  for(const width of [320,390,768,1024]){
    await page.setViewportSize({width,height:760});
    const fits=await page.evaluate(()=>{
      const dialog=document.getElementById('lab-dialog'),map=document.getElementById('lab-map');
      const scroll=map.querySelector('.scan-scroll');
      return [dialog,map].every(el=>el.scrollWidth<=el.clientWidth+1)&&
        scroll.clientWidth<=map.clientWidth+8&&
        [...map.querySelectorAll('.scan-row button')].every(el=>!el.clientWidth||el.scrollWidth<=el.clientWidth+1);
    });
    assert.ok(fits,'参数地图操作区宽度 '+width+'px');
  }
  await page.click('#scan-open');
  await page.waitForFunction(()=>app.lab.study.id==='eca'&&app.lab.target==null);
  assert.deepEqual(JSON.parse(await recipe()),file.samples[14].recipe);
  await page.setViewportSize({width:1440,height:900});
  await page.goto('about:blank');
  console.log('PASS scan: download, mobile import, skip, single check, blind guess, mismatch, re-export, layout and cross-model replay');
};
