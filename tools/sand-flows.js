'use strict';
const assert=require('node:assert/strict');

module.exports=async function sandFlows(page,url){
  const settled=t=>page.waitForFunction(step=>window.app?.lab.study?.id==='sand'&&
    app.lab.target==null&&app.lab.study.t===step,t,{timeout:30000});
  const row='#sand-rows [data-side="B"] ';
  const numbers=()=>page.locator(row+'.sand-term b').evaluateAll(terms=>terms.map(el=>Number(el.textContent)));
  await page.goto(url+'/index.html#sand');
  await settled(120);
  assert.deepEqual(await numbers(),[44402,0,32687,11715]);
  await page.press(row+'.sand-peak[data-step="16"]','Enter');
  await settled(16);
  assert.deepEqual(await numbers(),[44402,0,43997,405]);
  assert.match(await page.textContent(row+'.sand-loss'),/79 粒/);
  await page.click(row+'.sand-first');
  await settled(9);
  await page.click('#sand-boundary');
  await settled(9);
  assert.ok(await page.isDisabled(row+'.sand-first'));
  assert.deepEqual(await numbers(),[44402,0,44402,0]);
  await page.click('#sand-challenge');
  await page.waitForSelector('#challenge-tab-sand-loss[aria-pressed="true"]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#challenge-window',{state:'hidden'});
  assert.equal(await page.evaluate(()=>app.lab.study.config.closed),true);
  await settled(9);

  await page.goto('about:blank');
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(url+'/index.html#challenges/sand-loss');
  await page.waitForSelector('#challenge-window[open]');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  assert.ok(await page.isHidden('#challenge-open-model'));
  await page.fill('#challenge-guess-number','4757');
  await page.tap('#challenge-lock');
  assert.match(await page.textContent('#challenge-live-metric'),/存量 39645.*流失 4757/);
  await page.tap('#challenge-open-model');
  await settled(8);
  assert.deepEqual(await numbers(),[44402,0,39645,4757]);
  assert.ok(await page.isHidden('#sand-rows [data-side="A"]'));
  await page.tap(row+'.sand-first');
  await settled(1);
  assert.deepEqual(await numbers(),[44402,0,44399,3]);
  for(const width of [320,390,768,1024]){
    await page.setViewportSize({width,height:760});
    await page.waitForFunction(()=>app.lab.visible===(app.lab.narrow.matches?'b':'both'));
    const fits=await page.evaluate(()=>{
      const ledger=document.getElementById('sand-ledger');
      return ledger.scrollWidth<=ledger.clientWidth+1&&[...ledger.querySelectorAll('button')]
        .every(el=>!el.clientWidth||el.scrollWidth<=el.clientWidth+1);
    });
    assert.ok(fits,'账本和按钮宽度 '+width+'px');
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:1440,height:900});
  await page.goto('about:blank');
  console.log('PASS sand: ledger, peaks, boundaries, challenge deep link, keyboard, touch and narrow layout');
};
