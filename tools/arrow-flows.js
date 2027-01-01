'use strict';
const assert=require('node:assert/strict');
module.exports=async function arrowFlows(page,url){
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(url+'/mathverse.html#arrow');
  await page.waitForSelector('#arrow-window[open]');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'arrow-map');
  await page.keyboard.press('.');
  assert.equal(await page.textContent('#arrow-leg'),'到达 B');
  await page.keyboard.press('Space');
  assert.equal(await page.textContent('#arrow-angle'),'-33.86°');
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.textContent('#arrow-height-value'),'1.1');
  await page.tap('#arrow-default');
  for(const [width,height] of [[320,568],[390,844],[667,375],[820,900],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{
      const map=document.getElementById('arrow-map');
      return map.clientHeight>=160&&map.clientWidth>=250&&
        Math.abs(map.width/map.height-map.clientWidth/map.clientHeight)<.02;
    });
    assert.ok(await page.locator('#arrow-window').evaluate(el=>el.scrollWidth<=el.clientWidth+1),
      '闭路面板不应横向溢出 '+width+' × '+height);
  }
  await page.setViewportSize({width:390,height:844});
  await page.tap('#arrow-step');
  assert.equal(await page.textContent('#arrow-angle'),'-90.00°');
  await page.tap('#arrow-run');
  assert.equal(await page.textContent('#arrow-angle'),'-33.86°');
  await page.tap('#arrow-reverse');
  assert.equal(await page.textContent('#arrow-angle'),'+33.86°');
  await page.tap('#arrow-flat');
  assert.equal(await page.textContent('#arrow-angle'),'0.00°');
  await page.tap('#arrow-close');await page.tap('#arrow-launch');
  await page.tap('#arrow-default');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>document.getElementById('arrow-run').textContent==='播放');
  await page.tap('#arrow-run');
  await page.waitForFunction(()=>Number(document.getElementById('arrow-time').value)>10);
  await page.tap('#arrow-run');
  assert.equal(await page.textContent('#arrow-run'),'继续');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(url+'/index.html#challenges/arrow-turn');
  await page.waitForSelector('#challenge-picker');
  assert.equal(await page.inputValue('#challenge-picker'),'arrow-turn');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  await page.fill('#challenge-guess-number','34');
  await page.tap('#challenge-cw');
  assert.equal(await page.inputValue('#challenge-guess-number'),'-34');
  await page.tap('#challenge-lock');
  assert.match(await page.textContent('#challenge-verdict'),/精确命中/);
  await page.tap('#challenge-open-model');
  const f=page.frameLocator('#museum-frame');
  await f.locator('#arrow-window[open]').waitFor();
  assert.equal(await f.locator('#arrow-angle').textContent(),'-33.86°');
  await f.locator('#arrow-challenge').tap();
  await page.waitForSelector('#challenge-window[open]');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:1440,height:900});
  console.log('PASS parallel transport, responsive layout, signed predictions and city round trip');
};
