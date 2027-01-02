'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');

module.exports=async function scanFlows(page,url){
  const clickControl=require('./controls')(page,'click');
  const tapControl=require('./controls')(page,'tap');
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
  await clickControl('lab-scan');await done();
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
  await tapControl('lab-files');await page.tap('#lab-map-files');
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
  async function checkWidths(){
    for(const width of [320,390,667,768,820,1024,1440]){
      await page.setViewportSize({width,height:width===667?375:760});
      const fits=await page.evaluate(()=>{
        const dialog=document.getElementById('lab-dialog'),map=document.getElementById('lab-map');
        const scroll=map.querySelector('.scan-scroll');
        const buttons=map.querySelectorAll('.scan-row button,#scan-samples button,#scan-grid button');
        return [dialog,map].every(el=>el.scrollWidth<=el.clientWidth+1)&&
          scroll.clientWidth<=map.clientWidth+8&&
          [...buttons].every(el=>!el.clientWidth||el.scrollWidth<=el.clientWidth+1);
      });
      assert.ok(fits,'参数地图操作区宽度 '+width+'px');
    }
  }
  await checkWidths();
  await page.click('#scan-open');
  await page.waitForFunction(()=>app.lab.study.id==='eca'&&app.lab.target==null);
  assert.deepEqual(JSON.parse(await recipe()),file.samples[14].recipe);
  await page.goto('about:blank');
  await page.goto(url+'/index.html#rd/stability');
  await page.waitForSelector('#scan-repeat');
  assert.equal(await page.inputValue('#scan-seeds'),'42, 43, 44, 45, 46');
  await page.click('#scan-stop');
  await page.fill('#scan-seeds','1,2,3,4,4');
  await page.press('#scan-seeds','Enter');
  assert.match(await page.textContent('#scan-note'),/不同的整数/);
  const walk=require('./fixtures/oc-scan-random-walk-b64-to-16384-t4-seeds-4-5-6-7-8.json');
  await upload(walk);
  await page.click('#scan-guess-stable');
  const cells=page.locator('#scan-grid button');
  assert.ok(await page.isHidden('#scan-legend')&&await page.isDisabled('#scan-json'));
  assert.equal(await page.locator('#scan-grid [data-tone]').count(),0);
  for(let i=0;i<4;i++)await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await cells.nth(4).getAttribute('aria-pressed'),'true');
  await page.click('#scan-lock');await done();
  assert.match(await page.textContent('#scan-verdict'),/猜中了.*第 5 格/);
  assert.equal(await page.locator('#scan-grid [data-state=match]').count(),15);
  await checkWidths();
  await page.setViewportSize({width:390,height:844});
  await page.tap('#scan-try-median');
  await cells.nth(1).tap();
  await page.tap('#scan-lock');await done();
  assert.match(await page.textContent('#scan-verdict'),/猜中了.*第 2 格/);
  const [multi]=await Promise.all([page.waitForEvent('download'),page.tap('#scan-json')]);
  assert.deepEqual(JSON.parse(fs.readFileSync(await multi.path(),'utf8')),walk);
  await page.locator('#scan-samples button').nth(3).tap();
  await page.tap('#scan-open');
  await page.waitForFunction(()=>app.lab.study.id==='random-walk'&&app.lab.target==null);
  const {config,step}=JSON.parse(await recipe());
  assert.deepEqual([config.dimension,config.b,config.seed,step],[1,256,7,4]);
  await page.setViewportSize({width:1440,height:900});
  await page.goto('about:blank');
  console.log('PASS scan: legacy and multi-seed maps, download, mobile import, predictions, mismatch, layout and cross-model replay');
};
