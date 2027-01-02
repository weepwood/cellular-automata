'use strict';
const assert=require('node:assert/strict');

module.exports=async function atlasFlows(page,url){
  const tapControl=require('./controls')(page,'tap');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(url+'/index.html#eca/atlas');
  await page.waitForSelector('#lab-dialog[open] #lab-atlas');
  const state=()=>page.evaluate(()=>app.lab.study.export());
  const before=await state();
  const jump=async n=>{
    await page.fill('#atlas-number',String(n));
    await page.press('#atlas-number','Enter');
  };
  assert.equal(await page.locator('#atlas-grid button').count(),16);
  assert.equal(await page.inputValue('#atlas-number'),'30');
  await page.click('#atlas-mirror');
  assert.equal(await page.inputValue('#atlas-number'),'86');
  await page.click('#atlas-next');
  await page.click('#atlas-prev');
  assert.equal(await page.inputValue('#atlas-number'),'80');
  await page.selectOption('#atlas-filter','same');
  assert.equal(await page.locator('#atlas-grid button').count(),7);
  await page.locator('#atlas-grid button').last().click();
  assert.equal(await page.inputValue('#atlas-number'),'218');
  assert.match(await page.textContent('#atlas-reading'),/逐格相同/);
  await page.locator('#atlas-bits button').first().click();
  assert.equal(await page.inputValue('#atlas-number'),'90');
  assert.equal(await page.inputValue('#atlas-filter'),'all');
  await jump(256);
  assert.ok(await page.isVisible('#atlas-error'));
  await jump(122);
  await page.click('#atlas-overlay');
  assert.ok(await page.isVisible('#atlas-legend'));
  assert.match(await page.textContent('#atlas-reading'),/第 2 步.*101/);
  const pixel=await page.locator('#atlas-preview').evaluate(c=>Array.from(c.getContext('2d').getImageData(128,2,1,1).data));
  assert.deepEqual(pixel,[255,178,107,255],'首次分歧的中心点仅在 B 亮起');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#lab-dialog',{state:'hidden'});
  assert.equal(await state(),before,'退出图鉴保留原配方与游标');

  for(const [width,height] of [[320,568],[844,390],[390,844]]){
    await page.setViewportSize({width,height});
    await tapControl('lab-atlas-open');
    await page.waitForSelector('#lab-atlas');
    const fits=await page.evaluate(()=>{
      const d=document.getElementById('lab-dialog');
      return d.scrollWidth<=d.clientWidth+1&&['atlas-number','atlas-grid','atlas-bits','atlas-apply','lab-close']
        .every(id=>{
          const box=document.getElementById(id).getBoundingClientRect();
          return box.width>0&&box.left>=0&&box.right<=innerWidth+1;
        });
    });
    assert.ok(fits,'图鉴控件应可达且无横向溢出 '+width+'×'+height);
    await page.tap('#lab-close');
  }
  await tapControl('lab-atlas-open');
  await jump(122);
  await page.tap('#atlas-apply');
  await page.waitForFunction(()=>app.lab.target===null);
  assert.equal(JSON.parse(await state()).config.b,122);
  assert.equal(JSON.parse(await state()).step,JSON.parse(before).step);
  await page.tap('#lab-find');
  assert.match(await page.textContent('#lab-data-b'),/101 → 1/);
  await tapControl('lab-atlas-open');
  await page.tap('#atlas-challenge');
  await page.waitForSelector('#challenge-window[open]');
  assert.ok(await page.isHidden('#challenge-result'));
  assert.ok(await page.isDisabled('#challenge-clock'));
  await page.fill('#challenge-guess-number','31');
  await page.tap('#challenge-lock');
  assert.equal(await page.inputValue('#challenge-clock'),'32');
  assert.match(await page.textContent('#challenge-live-metric'),/31 格不同/);
  await page.tap('#challenge-counter');
  assert.ok(await page.isHidden('#challenge-result'));
  assert.equal(await page.inputValue('#challenge-clock'),'0');
  await page.fill('#challenge-guess-number','0');
  await page.tap('#challenge-lock');
  assert.equal(await page.inputValue('#challenge-clock'),'31');
  assert.match(await page.textContent('#challenge-verdict'),/精确命中/);
  await page.tap('#challenge-step-btn');
  assert.match(await page.textContent('#challenge-live-metric'),/31 格不同/);
  await page.tap('#challenge-open-model');
  await page.waitForFunction(()=>app.lab.target===null);
  assert.equal(JSON.parse(await state()).step,31);
  assert.equal(JSON.parse(await state()).config.b,122);

  await page.goto('about:blank');
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(url+'/index.html#challenges/eca-difference');
  await page.waitForSelector('#challenge-tab-eca-difference[aria-pressed=true]');
  await page.click('#challenge-lock');
  await page.waitForFunction(()=>document.getElementById('challenge-clock').value==='32');
  assert.match(await page.textContent('#challenge-live-metric'),/31 格不同/);
  await page.goto('about:blank');
  console.log('PASS rule atlas: thumbnails, mirror, overlay, apply, touch, blind prediction, replay and lab comparison');
};
