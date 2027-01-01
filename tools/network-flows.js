'use strict';
const assert=require('node:assert/strict');

// 在站点和离线单文件运行相同手势。画布事件按 CSS 像素定位。
module.exports=async function networkFlows(page,entry){
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:1440,height:900});
  await page.goto(entry+'#network-bridge');
  const canvas=page.locator('#lab-canvas-b');
  await canvas.waitFor();
  const point=async(u,v)=>{
    await canvas.scrollIntoViewIfNeeded();
    return canvas.evaluate((el,[a,b])=>{
      const {points}=window.app.lab.network.projections[1],r=el.getBoundingClientRect();
      const p=points[a],q=points[b??a];
      return {x:r.left+(.65*p[0]+.35*q[0])*r.width/el.clientWidth,
        y:r.top+(.65*p[1]+.35*q[1])*r.height/el.clientHeight};
    },[u,v]);
  };
  assert.match(await page.textContent('#net-report-b'),/6 边 · 1 分量 · 0 桥/);
  await page.tap('#net-remove');
  const first=await point(1,2);
  await page.touchscreen.tap(first.x,first.y);
  assert.match(await page.textContent('#net-report-b'),/5 边 · 1 分量 · 5 桥/);
  await page.selectOption('#net-edge','4,5');
  await page.click('#net-delete');
  assert.match(await page.textContent('#net-report-b'),/2 分量 · 4 桥.*不可达 9 对/);
  assert.equal(await page.getAttribute('#lab-clock','max'),'2');
  await page.press('#lab-clock','Home');
  assert.match(await page.textContent('#lab-data-b'),/6 边 · 1 分量 · 0 桥/);
  await page.press('#lab-clock','End');
  await page.click('#net-undo');
  await page.click('#net-undo');
  const source=await point(1,2),dest=await point(4);
  await page.mouse.move(source.x,source.y);await page.mouse.down();
  await page.mouse.move(dest.x,dest.y,{steps:6});await page.mouse.up();
  assert.match(await page.textContent('#net-history'),/2–1 改接 2–4/);
  assert.equal(await page.getAttribute('#lab-clock','max'),'1');
  await canvas.press('Home');await canvas.press('Shift+ArrowDown');
  assert.match(await page.textContent('#net-history'),/移动 1/);
  await page.selectOption('#net-preset','4');await page.tap('#net-shuffle');
  assert.match(await page.textContent('#lab-cap-b'),/随机图 · 种子 43/);
  for(const [width,height] of [[1440,900],[820,900],[667,375],[390,844],[320,568]]){
    await page.setViewportSize({width,height});
    await canvas.waitFor();
    const overflow=await page.evaluate(()=>['net-tools','lab-boards','net-inspector'].filter(id=>{
      const el=document.getElementById(id);
      return el.scrollWidth>el.clientWidth+1||el.getBoundingClientRect().right>innerWidth+1;
    }));
    assert.deepEqual(overflow,[],width+'px 网络布局');
  }
  await page.tap('#net-challenge');
  const predict=async n=>{
    assert.equal(await page.textContent('#challenge-live-metric'),'');
    assert.ok(await page.isHidden('#challenge-open-model'));
    await page.fill('#challenge-guess-number',String(n));
    await page.tap('#challenge-lock');
    await page.waitForSelector('#challenge-result:not([hidden])');
    assert.equal(await page.textContent('#challenge-verdict'),'精确命中');
  };
  await predict(2);await page.tap('#challenge-follow');await predict(0);
  await page.tap('#challenge-open-model');
  assert.match(await page.textContent('#net-path-text'),/3 → 2 → 5 → 4/);
  await page.goto('about:blank');
  await page.setViewportSize({width:1440,height:900});
  await page.goto(entry+'#mathverse/post');
  await page.frameLocator('#museum-frame').locator('#net-launch').click();
  await page.waitForSelector('#museum-window',{state:'hidden'});
  assert.match(await page.textContent('#net-report-b'),/24 点 · 30 边.*4 步/);
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'no-preference'});
  console.log('PASS network editing, touch, keyboard, replay, small screens, challenge and museum');
};
