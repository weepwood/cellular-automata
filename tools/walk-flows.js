'use strict';
const assert=require('node:assert/strict');

module.exports=async function walkFlows(page,entry){
  const waitStep=t=>page.waitForFunction(t=>{
    const lab=window.app?.lab;
    return lab?.study?.id==='random-walk'&&lab.target==null&&lab.study.t===t;
  },t);
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(entry+'#random-walk');
  await waitStep(32);
  await page.fill('#walk-steps','257');
  await page.press('#walk-steps','Enter');
  await page.waitForSelector('#walk-error');
  assert.equal(await page.evaluate(()=>app.lab.study.t),32);
  await page.tap('#walk-four');
  await waitStep(4);
  assert.equal(await page.locator('#walk-paths li').count(),16);
  assert.equal(await page.locator('#walk-paths .first').count(),2);
  assert.equal(await page.locator('#walk-paths .again').count(),4);
  assert.deepEqual(await page.locator('#walk-results td:last-child').allTextContents(),['12.50%','37.50%','62.50%']);
  for(const [width,height] of [[320,568],[390,844],[667,375],[820,900],[1440,900]]){
    await page.setViewportSize({width,height});
    const overflow=await page.evaluate(()=>['walk-tools','walk-settings','walk-results','walk-paths'].filter(id=>{
      const el=document.getElementById(id);
      return el.scrollWidth>el.clientWidth+1||el.getBoundingClientRect().right>innerWidth+1;
    }));
    assert.deepEqual(overflow,[],width+'px 随机游走布局');
  }
  await page.tap('#walk-home');
  assert.match(await page.textContent('#lab-cap-b'),/此刻在原点/);
  await page.tap('#walk-challenge');
  await page.waitForSelector('#challenge-window[open]');
  assert.equal(await page.textContent('#challenge-heading'),'第四步才回家');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  await page.fill('#challenge-guess-number','2');
  await page.tap('#challenge-lock');
  assert.match(await page.textContent('#challenge-live-metric'),/首次回家 2 \/ 16/);
  await page.goto('about:blank');
  await page.setViewportSize({width:390,height:844});
  await page.goto(entry+'#challenges/walk-return');
  await page.selectOption('#challenge-variant','counter');
  assert.equal(await page.textContent('#challenge-summary'),'');
  await page.fill('#challenge-guess-number','0');
  await page.tap('#challenge-lock');
  assert.equal(await page.textContent('#challenge-verdict'),'精确命中');
  await page.tap('#challenge-open-model');
  await waitStep(3);
  assert.equal(await page.getAttribute('#walk-first','aria-pressed'),'true');
  assert.match(await page.textContent('#walk-counts'),/8 条.*首次回家 0 条/);
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:1440,height:900});
  console.log('PASS random walk, four-step enumeration, small screens and challenge return');
};
