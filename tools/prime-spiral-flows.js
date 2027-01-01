'use strict';
const assert=require('node:assert/strict');

// 实浏览器核对触屏、键盘、CSS 尺寸与选格，沿用 browser.js 的 hasTouch 上下文。
module.exports=async function primeSpiralFlows(page,entry){
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:1440,height:900});
  await page.goto(entry+'#prime-spiral');
  await page.waitForFunction(()=>document.getElementById('lab-canvas-a').spiral?.r===50);
  assert.match(await page.textContent('#lab-data-a'),/1229 \/ 10000/);
  await page.tap('#ps-small');
  assert.match(await page.textContent('#lab-data-a'),/25 \/ 100/);
  const canvas=page.locator('#lab-canvas-a');
  await canvas.press('Home');
  await canvas.press('ArrowRight');
  assert.equal(await page.inputValue('#ps-number'),'2');
  await canvas.press('ArrowUp');
  assert.equal(await page.inputValue('#ps-number'),'3');
  await page.tap('#ps-in');
  // 选中 3 放大后，4 在中心左一格。向右下拖动，再从移动后的位置点回 4。
  await canvas.scrollIntoViewIfNeeded();
  const {x,y,cell}=await canvas.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height/2,cell:el.spiral.cell};
  });
  await page.mouse.move(x,y);await page.mouse.down();
  await page.mouse.move(x+20,y+15,{steps:4});await page.mouse.up();
  assert.equal(await page.inputValue('#ps-number'),'3');
  await page.mouse.click(x+20-cell,y+15);
  assert.equal(await page.inputValue('#ps-number'),'4');
  await page.tap('#ps-fit');
  await page.tap('#ps-residue');
  await page.selectOption('#ps-mod','6');await page.selectOption('#ps-rem','1');
  assert.match(await page.textContent('#lab-data-b'),/17 \/ 100.*质数 11/);
  for(const [width,height] of [[820,900],[667,375],[390,844],[320,568]]){
    await page.setViewportSize({width,height});
    const overflow=await page.evaluate(()=>['ps-tools','ps-inspector','lab-boards'].filter(id=>{
      const el=document.getElementById(id);
      return el.scrollWidth>el.clientWidth+1||el.getBoundingClientRect().right>innerWidth+1;
    }));
    assert.deepEqual(overflow,[],width+'px 螺旋布局');
  }
  await page.tap('#ps-random');
  assert.ok(await page.isVisible('#lab-canvas-b'));
  await page.tap('#ps-challenge');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  assert.ok(await page.isHidden('#challenge-open-model'));
  await page.selectOption('#challenge-variant','euler');
  const predict=async()=>{
    await page.fill('#challenge-guess-number','40');
    await page.tap('#challenge-lock');
    await page.waitForSelector('#challenge-result:not([hidden])');
    assert.equal(await page.textContent('#challenge-verdict'),'精确命中');
  };
  await predict();
  await page.tap('#challenge-follow');
  assert.equal(await page.textContent('#challenge-live-metric'),'');
  await predict();
  assert.match(await page.textContent('#challenge-explain'),/1681 = 41 × 41/);
  await page.tap('#challenge-open-model');
  assert.ok(await page.isVisible('#lab-canvas-a'));
  assert.match(await page.textContent('#ps-factor'),/41 × 41/);
  assert.match(await page.textContent('#ps-line'),/40 \/ 41/);
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:1440,height:900});
  console.log('PASS prime spiral, drag and pick, residues, small screens, challenge and reproduction');
};
