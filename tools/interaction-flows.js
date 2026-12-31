'use strict';
const assert=require('node:assert/strict');

module.exports=async function interactions(page) {
  const click=id=>page.click('#'+id);
  const state=()=>page.evaluate(()=>app.time.export('检查'));
  await page.evaluate(()=>localStorage.clear());
  await page.setViewportSize({width:1280,height:720});
  await page.reload();
  await page.waitForFunction(()=>!!window.app);
  const initial=await state();
  await click('patterns-toggle');
  assert.equal(await page.locator('[data-pattern]').count(),await page.evaluate(()=>CA.Templates.length));
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('[data-pattern] canvas')].every(c=>
    c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>0))));
  const list=page.locator('#pattern-list');
  await list.hover();
  await page.mouse.wheel(0,349);
  await page.waitForFunction(()=>document.getElementById('pattern-list').scrollTop>0);
  assert.equal(await state(),initial);
  await page.locator('#pattern-categories button').getByText('几何').click();
  assert.equal(await page.locator('[data-pattern]').count(),6);
  await page.fill('#pattern-query','does-not-exist');
  assert.match(await list.innerText(),/没有匹配/);
  await page.fill('#pattern-query','同心圆');
  assert.equal(await page.locator('[data-pattern]').count(),1);
  await page.focus('[data-pattern="b:orbit"]');
  await page.keyboard.press('Enter');
  assert.equal(await page.textContent('#stat-pop'),'148');
  await click('patterns-toggle');
  await page.check('#replace-pattern');
  await page.click('[data-pattern="b:glider"]');
  assert.equal(await page.textContent('#stat-pop'),'5');
  console.log('PASS 36 thumbnails, native wheel scroll, categories, search, keyboard and replace');

  await page.setViewportSize({width:390,height:844});
  await page.reload();
  await page.waitForFunction(()=>!!window.app);
  await page.tap('#patterns-toggle');
  await page.tap('[data-pattern="b:pulsar"]');
  await click('btn-step');
  const snapshot=await state();
  const pinch=async()=>{
    // 同一组指针序列包含先画后加指、剩余手指移动、双指取消。
    const factor=await page.evaluate(()=>{
      const c=document.getElementById('ca-canvas');
      const original=c.setPointerCapture;
      c.setPointerCapture=()=>{}; // 合成事件没有原生指针 ID
      try {
        const fire=(type,id,x,y)=>c.dispatchEvent(new PointerEvent('pointer'+type,
          {pointerId:id,pointerType:'touch',isPrimary:id===11,clientX:x,clientY:y,
            button:0,buttons:type==='up'?0:1,bubbles:true,cancelable:true}));
        const old=app.zoomValue();
        fire('down',11,124,395);
        fire('move',11,142,400);
        fire('down',12,242,400);
        fire('move',11,92,400);
        fire('move',12,292,400);
        fire('up',12,292,400);
        fire('move',11,123,430);
        fire('up',11,123,430);
        fire('down',11,120,400);
        fire('down',12,230,400);
        fire('cancel',11,120,400);
        fire('cancel',12,230,400);
        return app.zoomValue()/old;
      } finally { c.setPointerCapture=original; }
    });
    assert.ok(Math.abs(factor-2)<.001);
  };
  await pinch();
  assert.equal(await state(),snapshot);
  assert.equal(await page.evaluate(()=>app.time.index),1);
  await click('mode-space');
  await pinch();
  assert.equal(await state(),snapshot);
  await click('mode-flat');
  await click('apply-size');
  if ((process.env.BROWSER||'chromium')==='chromium') {
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',
      {type,touchPoints:points.map((x,id)=>({x,y:340,id}))});
    const before=await page.evaluate(()=>app.zoomValue());
    await touch('touchStart',[125]);
    await touch('touchStart',[125,265]);
    await touch('touchMove',[65,325]);
    await touch('touchEnd',[]);
    await page.waitForFunction(v=>app.zoomValue()>v*1.5,before);
    await cdp.detach();
    assert.equal(await state(),snapshot);
    console.log('PASS Chromium multi-touch input through the browser');
  }
  await click('apply-size');
  await page.touchscreen.tap(44,222);
  assert.notEqual(await state(),snapshot);
  console.log('PASS 2D and 3D pinch, canceled second touch, history and next tap');

  await page.setViewportSize({width:1280,height:720});
  await click('panel-toggle');
  await page.click('#dimensions summary');
  const beforeLarge=await state();
  await page.fill('#columns','2048');
  await page.fill('#rows','2049');
  await click('custom-size');
  assert.match(await page.textContent('#size-error'),/4,194,304/);
  assert.equal(await state(),beforeLarge);
  await page.fill('#columns','1024');
  await page.fill('#rows','1024');
  page.once('dialog',d=>d.accept());
  await click('custom-size');
  await click('panel-toggle');
  await page.locator('#density').evaluate(e=>{ e.value=100;e.dispatchEvent(new Event('input')); });
  await click('close-panel');
  await click('btn-random');
  assert.equal(await page.textContent('#stat-pop'),'1048576');
  const green=()=>page.evaluate(()=>{
    const {ctx,canvas}=app.renderer;
    return ctx.getImageData(canvas.width/2,canvas.height/2,1,1).data[1];
  });
  assert.ok(await green()>200);
  await click('btn-step');
  assert.equal(await page.textContent('#stat-pop'),'0');
  assert.ok(await green()<60);
  await click('back');
  assert.equal(await page.textContent('#stat-pop'),'1048576');
  console.log('PASS 2048² limit, 1024² grid, dense bitmap pixel readback, step and restoration');
};
