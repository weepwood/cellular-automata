'use strict';
const assert=require('node:assert/strict');

// 真实触屏、键盘、布局与画布检查。站点和 file: 单文件使用相同入口。
module.exports=async function mobiusFlows(page,entry){
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:1440,height:900});
  await page.goto(entry+'#mobius');
  const canvas=page.locator('#lab-canvas-b');
  await canvas.waitFor();
  await page.press('#mb-paint','Enter');
  assert.match(await page.textContent('#mb-report-a'),/同面 · 双侧/);
  assert.match(await page.textContent('#mb-report-b'),/反面 · 单侧/);
  await page.tap('#mb-third');await page.tap('#mb-cut');
  assert.equal(await page.evaluate(()=>app.running),false);
  assert.match(await page.textContent('#mb-report-b'),/长带 4 次半扭.*原长带 1 次半扭.*互锁/);
  await canvas.press('ArrowLeft');
  assert.match(await page.textContent('#mb-report-b'),/238 \/ 240 格 · 1 条/);
  await page.press('#lab-clock','End');
  const pixels=()=>canvas.evaluate(el=>{
    const {width:w,height:h}=el,rgba=el.getContext('2d').getImageData(0,0,w,h).data;
    let count=0;
    for(let i=3;i<rgba.length;i+=4)if(rgba[i])count++;
    return count/(w*h);
  });
  const area=await pixels();
  assert.ok(area>.03);
  await page.tap('#mb-flat');
  assert.notEqual(await pixels(),area);
  await page.selectOption('#mb-edge-b','2');
  await page.press('#mb-trace','End');
  assert.equal(await page.textContent('#mb-percent'),'100%');
  await page.tap('#mb-space');await page.tap('#mb-rotate');
  assert.match(await page.textContent('#mb-route-b'),/网格线/);
  for(const [width,height] of [[1440,900],[820,900],[667,375],[390,844],[320,568]]){
    await page.setViewportSize({width,height});
    await page.tap('#lab-both');
    const overflow=await page.evaluate(()=>['mb-tools','lab-boards','mb-inspector','lab-side-a','lab-side-b'].filter(id=>{
      const el=document.getElementById(id);
      return el.scrollWidth>el.clientWidth+1||el.getBoundingClientRect().right>innerWidth+1;
    }));
    assert.deepEqual(overflow,[],width+'px 纸带布局');
    assert.ok(await canvas.evaluate(el=>el.clientHeight>=100));
  }
  await page.tap('#lab-b');await page.selectOption('#mb-b','2');
  await page.tap('#mb-center');await page.tap('#mb-cut');
  assert.match(await page.textContent('#mb-report-b'),/2 条.*互锁，链接数 1/);
  await page.tap('#mb-challenge');
  for(const n of [1,2]){
    if(n===2)await page.tap('#challenge-follow');
    assert.equal(await page.textContent('#challenge-live-metric'),'');
    assert.ok(await page.isHidden('#challenge-open-model'));
    await page.fill('#challenge-guess-number',String(n));await page.tap('#challenge-lock');
    assert.equal(await page.textContent('#challenge-verdict'),'精确命中');
  }
  await page.tap('#challenge-open-model');
  assert.match(await page.textContent('#lab-data-b'),/互锁，链接数 1/);
  await page.goto('about:blank');
  await page.setViewportSize({width:1440,height:900});
  await page.goto(entry+'#mathverse/loop');
  const hall=page.frameLocator('#museum-frame');
  await hall.locator('#range').press('End');
  await hall.locator('#mb-launch').click();
  await page.waitForSelector('#museum-window',{state:'hidden'});
  assert.equal(await page.inputValue('#mb-b'),'4');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.click('#mb-cut');
  await page.waitForFunction(()=>app.running&&app.lab.study.t>0&&app.lab.study.t<120);
  await page.click('#mb-end');
  assert.match(await page.textContent('#mb-report-b'),/链接数 2/);
  await page.goto('about:blank');
  console.log('PASS Möbius touch, keyboard, reduced motion, five viewports, challenge and corridor');
};
