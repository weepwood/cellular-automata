'use strict';
const assert=require('node:assert/strict');

module.exports=async function witnessFlows(page,url){
  const launch=async hash=>{
    await page.goto('about:blank');
    await page.goto(url+'/index.html#'+hash);
  };
  const free='#witness-free ',card='#challenge-witness ';
  const submit=async (a,b)=>{
    await page.fill('#witness-a',String(a));
    await page.fill('#witness-b',String(b));
    await page.press('#witness-b','Enter');
  };
  const predict=async n=>{
    await page.fill('#challenge-guess-number',String(n));
    await page.tap('#challenge-lock');
    await page.waitForSelector('#challenge-witness');
    assert.ok(await page.isHidden('#challenge-result'));
    assert.ok(await page.isHidden('#challenge-transport'));
  };
  const fits=async id=>{
    const fitsViewport=await page.evaluate(id=>{
      const host=document.getElementById(id);
      const cells=host.querySelectorAll('.witness-seed button');
      return cells.length===9&&host.scrollWidth<=host.clientWidth+1&&
        [...host.querySelectorAll('button,canvas')].every(el=>{
          const box=el.getBoundingClientRect();
          return el.hidden||(box.left>=-1&&box.right<=innerWidth+1&&box.width>=24&&box.height>=24);
        });
    },id);
    assert.ok(fitsViewport,'证人棋盘与所有控件都应可达 '+id+' '+JSON.stringify(page.viewportSize()));
  };

  await launch('eca/atlas');
  await page.waitForSelector('#atlas-witness');
  const original=await page.evaluate(()=>app.lab.study.export());
  await page.selectOption('#atlas-filter','same');
  await page.locator('#atlas-grid button').last().click();
  await page.click('#atlas-witness');
  await page.waitForSelector('#lab-witness');
  assert.equal(await page.inputValue('#witness-b'),'218');
  assert.match(await page.textContent(free+'.witness-verdict'),/仍然相同/);
  await page.click(free+'.witness-double');
  assert.match(await page.textContent(free+'.witness-detail'),/第 2 步.*111/);
  await page.click('#witness-later');
  assert.match(await page.textContent(free+'.witness-verdict'),/最小证人.*2 格/);
  await page.click('#witness-first');
  await page.locator(free+'.witness-seed button').nth(3).press('Space');
  assert.match(await page.textContent(free+'.witness-detail'),/第 1 步.*第 5 列.*111/);
  const colors=await page.locator(free+'canvas').evaluate(canvas=>{
    const g=canvas.getContext('2d');
    return [190,650].map(x=>Array.from(g.getImageData(x,70,1,1).data));
  });
  assert.deepEqual(colors,[[20,40,57,255],[255,178,107,255]]);
  await submit(12,12);
  assert.ok(await page.isHidden(free+'.witness-hint'));
  assert.match(await page.textContent(free+'.witness-verdict'),/无证人/);
  await submit(10,256);
  assert.ok(await page.isVisible('#witness-error'));
  await submit(90,218);
  await page.click(free+'.witness-clear');
  await page.click(free+'.witness-hint');
  assert.doesNotMatch(await page.textContent(free+'.witness-clue'),/111/);
  await page.click(free+'.witness-hint');
  assert.match(await page.textContent(free+'.witness-clue'),/111/);
  await page.click(free+'.witness-hint');
  assert.match(await page.textContent(free+'.witness-verdict'),/演示/);
  assert.equal(await page.evaluate(()=>app.lab.study.export()),original);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#lab-atlas');
  assert.equal(await page.inputValue('#atlas-filter'),'same');
  assert.equal(await page.inputValue('#atlas-number'),'218');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'atlas-witness');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#lab-dialog',{state:'hidden'});

  await page.emulateMedia({reducedMotion:'reduce'});
  await launch('eca/witness');
  await page.waitForSelector('#witness-free');
  for(const [width,height] of [[320,568],[844,390],[390,844]]){
    await page.setViewportSize({width,height});
    await fits('lab-witness');
  }
  await page.tap('#witness-challenge');
  await page.waitForSelector('#challenge-picker');
  assert.equal(await page.inputValue('#challenge-picker'),'eca-witness');
  assert.ok(await page.isHidden('#challenge-witness'));
  assert.ok(await page.isHidden('#challenge-open-model'));
  await predict(3);
  await fits('challenge-witness');
  await page.tap(card+'.witness-double');
  assert.ok(await page.isHidden('#challenge-result'));
  await page.locator(card+'.witness-seed button').nth(3).tap();
  assert.match(await page.textContent('#challenge-verdict'),/精确命中/);
  await page.tap('#challenge-counter');
  assert.ok(await page.isHidden('#challenge-witness'));
  await predict(2);
  await page.tap(card+'.witness-double');
  assert.match(await page.textContent('#challenge-live-metric'),/第 2 步/);
  await page.tap('#challenge-open-model');
  assert.equal(await page.getAttribute('#witness-later','aria-pressed'),'true');
  assert.match(await page.textContent(free+'.witness-verdict'),/最小证人.*2 格/);

  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await launch('challenges/eca-witness');
  await page.selectOption('#challenge-variant','empty');
  await predict(0);
  await page.tap(card+'.witness-clear');
  assert.match(await page.textContent('#challenge-verdict'),/精确命中/);
  await page.click('#challenge-tab-eca-difference');
  assert.ok(await page.isVisible('#challenge-transport'));
  assert.ok(await page.isHidden('#challenge-witness'));
  await page.goto('about:blank');
  console.log('PASS witness: first difference, two limits, hints, keyboard, touch, predictions and zero seed');
};
