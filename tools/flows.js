'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

module.exports = async function flows(page) {
  const tab = async id=>{
    if (await page.isHidden('#panel')) await page.click('#'+(id==='rules'?'panel':id)+'-toggle');
    else if (await page.isHidden('#'+id)) await page.click('#tab-'+id);
  };
  const close = async ()=>{ if(await page.isVisible('#panel')) await page.click('#close-panel'); };
  const click = async id => {
    if (['show-grid','apply-rule','cancel-rule','undo-rule','btn-reset'].includes(id)) await tab('rules');
    else if (['btn-place','btn-save','btn-delete','export-patterns'].includes(id)) await tab('patterns');
    else await close();
    await page.click('#' + id);
  };
  const rule = async id => { await tab('rules'); await page.selectOption('#rule-select', id); };
  const choose = async id => { await tab('patterns'); await page.selectOption('#template-select', 'b:' + id); };
  const text = '#rule-config input[type=text]';
  const fill = async v => { await tab('rules'); await page.fill(text, v); };
  const read = () => page.evaluate(() => {
    const a = window.app.automaton;
    return { width:a.width, height:a.height, gen:a.generation, pop:a.population,
      state:a.state, data:Array.from(a.grid.data), wrap:a.wrap, config:a.rule.config };
  });
  const range = (id, value) => page.locator('#'+id).evaluate((input, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', {bubbles:true}));
  }, value);
  const resize = async (width,height) => {
    await page.setViewportSize({width,height});
    await page.waitForFunction(() => {
      const box = document.getElementById('stage').getBoundingClientRect();
      return app.renderer.width === box.width && app.renderer.height === box.height;
    });
  };
  const cell = (x,y) => page.evaluate(([x,y]) => {
    const r = app.renderer, rect = r.canvas.getBoundingClientRect();
    return [rect.left+r.x+(x+0.5)*r.cellSize, rect.top+r.y+(y+0.5)*r.cellSize];
  },[x,y]);
  const reset = async () => {
    await page.evaluate(()=>localStorage.clear());
    await page.reload();
    await page.waitForFunction(()=>!!window.app);
  };
  const ok = msg => console.log('PASS ' + msg);

  await reset();
  await click('demo');
  await page.waitForFunction(()=>app.automaton.generation>=3);
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(()=>app.running),false);
  const prev = await read();
  assert.equal(prev.pop,5);
  await page.keyboard.press('ArrowRight');
  assert.equal((await read()).gen,prev.gen+1);
  await tab('patterns');
  await page.focus('#tmpl-name');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  assert.equal((await read()).gen,prev.gen+1);
  await click('btn-play');
  await click('btn-step');
  assert.equal(await page.evaluate(()=>app.running),false);
  ok('demo, keyboard shortcuts, input isolation, step pauses playback');

  await click('btn-reset');
  await choose('glider');
  await click('btn-place');
  for (let i=0;i<4;i++) await click('btn-step');
  const glider=await read();
  assert.equal(glider.gen,4);
  assert.equal(glider.pop,5);
  await range('zoom',40);
  await page.evaluate(()=>{
    window.inputEvents = [];
    for (const type of ['pointerdown','pointermove','pointerup','mousedown','mousemove','mouseup','click']) {
      window.addEventListener(type,e=>{
        if (type.endsWith('move') && !e.buttons) return;
        window.inputEvents.push([type,e.target.id,e.pointerType,e.button,e.buttons,e.isPrimary,
          e.clientX,e.clientY,app.panMode,app.renderer.eventToCell(e)]);
        if (window.inputEvents.length>15) window.inputEvents.shift();
      },true);
    }
  });
  const cx=Math.floor(glider.width/2),cy=Math.floor(glider.height/2);
  const origin=await cell(cx,cy);
  await click('pan');
  await page.mouse.move(...await cell(cx,cy));
  await page.mouse.down();
  await page.mouse.move(...await cell(cx+2,cy+1));
  await page.mouse.up();
  await click('pan');
  assert.deepEqual(await read(),glider);
  const point=await cell(cx-3,cy-3);
  const shifted=await cell(cx,cy);
  const press=async () => {
    await page.mouse.move(...point);
    await page.mouse.down();
    await page.mouse.up();
  };
  await press();
  const diagnostic=await page.evaluate(()=>JSON.stringify(window.inputEvents));
  assert.equal((await read()).data[(cy-3)*glider.width+cx-3],1,diagnostic);
  assert.ok(shifted[0]>origin[0] && shifted[1]>origin[1],diagnostic);
  await press();
  await resize(720,900);
  await resize(900,540);
  await click('apply-size');
  await resize(1440,900);
  assert.deepEqual(await read(),glider);
  assert.equal(await page.evaluate(()=>app.renderer.autoFit),true);
  await click('show-grid');
  assert.equal(await page.evaluate(()=>app.renderer.showGrid),false);
  ok('glider at generation 4, zoom 40, pan, hit testing, resize, fit and grid');

  await click('btn-reset');
  await page.mouse.move(...await cell(20,20));
  await page.mouse.down();
  await page.mouse.move(...await cell(30,20));
  await page.mouse.up();
  assert.equal((await read()).pop,11);
  await page.mouse.down();
  await page.mouse.move(...await cell(20,20));
  await page.mouse.up();
  assert.equal((await read()).pop,0);
  for(const n of [100,0]) {
    await range('density',n);
    await click('btn-random');
    assert.equal((await read()).pop,n/100*glider.width*glider.height);
  }
  await range('speed',60);
  assert.equal(await page.evaluate(()=>app.speed),60);
  ok('continuous draw and erase, density endpoints and speed');

  await choose('block');
  await click('btn-place');
  await fill('foo');
  assert.equal(await page.isDisabled('#apply-rule'),true);
  assert.equal(await page.isVisible('#rule-error'),true);
  await click('btn-step');
  assert.equal((await read()).pop,4);
  await fill('23/3');
  await click('apply-rule');
  assert.equal(await page.inputValue(text),'B3/S23');
  await fill('B2/S');
  assert.equal((await read()).config.rule,'B3/S23');
  await click('cancel-rule');
  assert.equal(await page.inputValue(text),'B3/S23');
  for (const id of ['seeds','highlife','daynight','life']) {
    await rule(id);
    await click('btn-step');
    assert.equal(await page.evaluate(()=>app.automaton.rule.constructor.id),id);
  }
  ok('draft validation, cancellation, shorthand, five rule controls');

  await rule('langton-ant');
  await click('btn-reset');
  await fill('LLRR');
  await click('apply-rule');
  await page.evaluate(()=>{for(let i=0;i<101;i++) app.stepOnce();});
  const ant=await read();
  assert.deepEqual([1,2,3].map(v=>ant.data.filter(n=>n===v).length),[14,5,3]);
  await tab('rules');
  await page.click('#rule-config input[type=checkbox]');
  const unwrapped=await read();
  assert.equal(unwrapped.wrap,false);
  assert.deepEqual(unwrapped.state,ant.state);
  await fill('LXR');
  assert.equal(await page.isDisabled('#apply-rule'),true);
  await click('cancel-rule');
  await range('zoom',40);
  await resize(390,844);
  await resize(844,390);
  await resize(1440,900);
  assert.deepEqual(await read(),unwrapped);
  page.once('dialog',d=>d.dismiss());
  await rule('life');
  assert.deepEqual(await read(),unwrapped);
  page.once('dialog',d=>d.accept());
  await rule('life');
  assert.ok((await read()).data.every(v=>v<2));
  await click('undo-rule');
  assert.deepEqual(await read(),unwrapped);
  ok('ant state, wrap, rotation, downgrade confirmation, undo');

  await tab('patterns');
  await page.fill('#tmpl-name','四种状态');
  await click('btn-save');
  const selected=await page.inputValue('#template-select');
  assert.match(selected,/^c:/);
  await page.reload();
  await click('blank');
  await tab('patterns');
  await page.selectOption('#template-select',selected);
  await click('btn-place');
  assert.equal((await read()).pop,0);
  assert.match(await page.textContent('#pattern-note'),/4 种状态/);
  await rule('langton-ant');
  await fill('LLRR');
  await click('apply-rule');
  await click('btn-place');
  const colors=await read();
  assert.deepEqual([1,2,3].map(v=>colors.data.filter(n=>n===v).length),[14,5,3]);
  page.once('dialog',d=>d.accept());
  await click('btn-delete');
  await page.reload();
  assert.equal(await page.locator('#template-select option').count(),12);
  ok('multicolor template save, incompatible rejection, restore and delete');

  await page.evaluate(()=>localStorage.setItem('ca_templates_v2','null'));
  await page.reload();
  await tab('patterns');
  assert.ok(await page.isVisible('#storage-warning'));
  await click('btn-place');
  await click('btn-save');
  assert.equal(await page.evaluate(()=>localStorage.getItem('ca_templates_v2')),'null');
  await reset();
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Quota','QuotaExceededError');};});
  await click('btn-place');
  await click('btn-save');
  assert.ok(await page.isVisible('#storage-warning'));
  const [download]=await Promise.all([page.waitForEvent('download'),click('export-patterns')]);
  const file=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(file.templates[0].cells.length,5);
  assert.equal(file.version,2);
  ok('corrupted storage, quota warning and actual JSON download');

  await reset();
  await page.evaluate(()=>localStorage.setItem('ca_templates_v1',JSON.stringify([
    {id:'large',name:'宽图案',cells:[[0,0],[200,0]]}
  ])));
  await page.reload();
  await click('blank');
  await tab('patterns');
  await page.selectOption('#template-select','c:large');
  page.once('dialog',d=>d.dismiss());
  await click('btn-place');
  assert.equal((await read()).pop,0);
  page.once('dialog',d=>d.accept());
  await click('btn-place');
  assert.equal((await read()).width,201);
  assert.equal((await read()).pop,2);
  ok('legacy template, oversize cancellation and lossless expansion');

  for (const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1024,768],[1440,900]]) {
    await resize(width,height);
    await reset();

    assert.equal(await page.isHidden('#panel'),true);
    await click('blank');
    {
      await click('panel-toggle');
      assert.ok(await page.isVisible('#panel'));
      await page.keyboard.press('Escape');
      assert.ok(await page.isHidden('#panel'));
      await click('panel-toggle');
    }
    await choose('gosper');
    await click('btn-place');
    assert.equal((await read()).pop,36);
    assert.equal(await page.isHidden('#panel'),true);
    const fits=await page.evaluate(()=>{
      const r=app.renderer;
      const inside=['#header','.bar','#stage','.transport','#btn-random','#btn-play','#speed'].every(s=>{
        const b=document.querySelector(s).getBoundingClientRect();
        return b.left>=-1 && b.right<=innerWidth+1 && b.top>=-1 && b.bottom<=innerHeight+1 && b.height>0;
      });
      return inside && r.x>=-0.01 && r.y>=-0.01 && r.cols*r.cellSize<=r.width+0.01 &&
        r.rows*r.cellSize<=r.height+0.01;
    });
    assert.ok(fits,'layout '+width);
    await click('btn-reset');
    await page.touchscreen.tap(...await cell(4,5));
    assert.equal((await read()).pop,1,'touch '+width);
    await click('btn-step');
    await click('btn-clear');
    assert.equal((await read()).gen,1);
    ok('layout, full gun, touch and clear '+width+'x'+height);
  }
};
