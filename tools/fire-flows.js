'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');

module.exports=async function fireFlows(page,url){
  const ready=()=>page.waitForFunction(()=>window.app?.lab.study?.id==='fire'&&app.lab.target==null);
  const button=page.locator('#fire-toggle');
  await page.goto('about:blank');
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(url+'/index.html#fire');await ready();
  assert.equal(await button.getAttribute('aria-pressed'),'false');
  assert.equal(await page.evaluate(()=>app.lab.sound.player.ctx),null);
  await page.tap('#fire-together');await ready();
  assert.equal(await page.textContent('#fire-peak'),'峰值 240 只');
  assert.match(await page.textContent('#fire-reading'),/770 Hz/);
  await page.tap('#fire-opposite');await ready();
  assert.equal(await page.textContent('#fire-peak'),'峰值 120 只');
  assert.match(await page.getAttribute('#fire-bars','aria-label'),/2、14 格.*120/);
  assert.match(await page.textContent('#fire-reading'),/330 Hz/);
  const [file]=await Promise.all([page.waitForEvent('download'),page.tap('#fire-export')]);
  const table=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(table.side,'B');assert.equal(table.recipe.config.start,'opposite');
  assert.equal(table.events.length,1);
  assert.deepEqual(table.events[0].bins.filter(Boolean),[120,120]);
  if(await button.isEnabled()){
    await button.tap();
    await page.waitForFunction(()=>app.lab.sound.player.ready||app.lab.sound.player.failed);
    if(await page.evaluate(()=>app.lab.sound.player.ready)){
      await page.locator('#fire-volume').focus();await page.keyboard.press('ArrowRight');
      assert.equal(await page.textContent('#fire-level'),'31%');
      await page.tap('#btn-play');
      await page.waitForFunction(()=>app.lab.study.t>=15);
      await page.tap('#btn-play');
      assert.equal(await page.evaluate(()=>app.lab.sound.player.voices.size),0);
      await page.keyboard.press('m');
      assert.equal(await button.getAttribute('aria-pressed'),'false');
      await button.tap();
      await page.waitForFunction(()=>app.lab.sound.player.ready);
    }else assert.match(await page.textContent('#fire-status'),/不可用/);
  }
  for(const [width,height] of [[320,568],[390,844],[667,375],[820,900],[1024,768],[1440,900]]){
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(()=>{
      const tools=document.getElementById('fire-tools'),bars=document.getElementById('fire-bars');
      return tools.scrollWidth<=tools.clientWidth+1&&bars.clientWidth>120&&bars.clientHeight>15&&
        document.getElementById('lab-canvas-b').clientHeight>60;
    }),'萤火工具区 '+width+' × '+height);
  }
  await page.tap('#fire-challenge');
  assert.equal(await page.evaluate(()=>app.lab.sound.player.ctx),null);
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  const listen=page.locator('#challenge-listen');
  if(await listen.isEnabled()){
    await listen.tap();
    assert.equal(await page.evaluate(()=>app.challenges.session.t),0);
    assert.equal(await page.textContent('#challenge-live-metric'),'');
    await listen.focus();await page.keyboard.press('m');
    assert.doesNotMatch(await listen.textContent(),/停止试听/);
  }else assert.match(await listen.textContent(),/可看相位图/);
  await page.fill('#challenge-guess-number','56');await page.tap('#challenge-lock');
  assert.match(await page.textContent('#challenge-live-metric'),/第 56 步.*0.948/);
  await page.tap('#challenge-counter');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  await page.fill('#challenge-guess-number','0');await page.tap('#challenge-lock');
  assert.match(await page.textContent('#challenge-verdict'),/精确命中/);
  await page.tap('#challenge-open-model');await ready();
  assert.equal(await page.evaluate(()=>app.lab.study.t),120);
  assert.equal(await button.getAttribute('aria-pressed'),'false');
  await page.goto('about:blank');
  await page.goto(url+'/index.html#challenges/fire-sync');
  await page.waitForSelector('#challenge-tab-fire-sync[aria-pressed=true]');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('about:blank');
  console.log('PASS fire beats: mute, audio or fallback, event export, layout, challenge and replay');
};
