'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

module.exports = async function advanced(page) {
  const click = id=>page.click('#'+id);
  const snapshot = ()=>page.evaluate(()=>CA.Experiment.snapshot(app.automaton));
  const run = steps=>page.evaluate(n=>{
    for (let i=0;i<n;i++) app.advance();
    app.render();
  },steps);
  const fresh = async ()=>{
    await page.reload();
    await page.waitForFunction(()=>!!window.app);
  };
  const output = async id=>{
    const [file] = await Promise.all([page.waitForEvent('download'),click(id)]);
    return fs.readFileSync(await file.path());
  };
  const upload = async (buffer,name='test.json')=>{
    await page.setInputFiles('#import-file',{name,mimeType:'text/plain',buffer});
  };
  const preview = async buffer=>{
    await upload(buffer);
    await page.waitForSelector('#preview');
    assert.ok(await page.isVisible('#preview-image'));
  };
  const ok = name=>console.log('PASS '+name);
  await page.setViewportSize({width:1280,height:720});
  await page.evaluate(()=>localStorage.clear());
  for (const id of ['life','highlife','daynight','seeds','langton-ant']) {
    await fresh();
    await click('blank');
    await click('panel-toggle');
    await page.selectOption('#rule-select',id);
    if (id==='langton-ant') {
      await page.fill('#rule-config input[type=text]','LLRR');
      await click('apply-rule');
    }
    await page.click('#rule-config input[type=checkbox]');
    await click('close-panel');
    if (id!=='langton-ant') await click('btn-random');
    const start = await snapshot();
    await run(19);
    const saved = await snapshot();
    await click('files-toggle');
    await page.fill('#exp-name','续跑 '+id);
    const file = await output('export-json');
    const data = JSON.parse(file);
    assert.deepEqual(data.initial,start);
    assert.deepEqual(data.current,saved);
    assert.equal(await page.isDisabled('#export-rle'),id==='langton-ant');
    // 未中断组留在原页面先跑完 100 代，每一代的完整快照跨刷新保留在测试进程。
    const control = await page.evaluate(()=>Array.from({length:100},()=>{
      app.advance();
      return JSON.stringify(CA.Experiment.snapshot(app.automaton));
    }));
    await fresh();
    await click('files-toggle');
    const before = await snapshot();
    await preview(file);
    assert.deepEqual(await snapshot(),before);
    await click('accept-open');
    assert.deepEqual(await snapshot(),saved);
    const mismatch = await page.evaluate(frames=>{
      for (let i=0;i<frames.length;i++) {
        app.advance();
        if (JSON.stringify(CA.Experiment.snapshot(app.automaton))!==frames[i]) return i+1;
      }
      app.render();
      return 0;
    },control);
    assert.equal(mismatch,0,id+' differences after resume');
    await click('restart');
    assert.deepEqual(await snapshot(),start);
    await run(19);
    assert.deepEqual(await snapshot(),saved);
    ok('download / reload / preview / import / 100 exact frames / restart '+id);
  }

  const current = await snapshot();
  await click('back');
  assert.equal((await snapshot()).generation,18);
  await click('btn-step');
  assert.deepEqual(await snapshot(),current);
  await click('files-toggle');
  await click('save-experiment');
  assert.match(await page.textContent('#file-note'),/另存/);
  await page.locator('#history').evaluate(e=>{ e.value='7'; e.dispatchEvent(new Event('input')); });
  assert.equal((await snapshot()).generation,7);
  await click('replay');
  await page.waitForFunction(()=>app.automaton.generation>0 && app.running);
  await click('files-toggle');
  await click('bookmark');
  assert.deepEqual(await snapshot(),current);
  await fresh();
  await click('files-toggle');
  await click('read-experiment');
  await click('cancel-open');
  assert.ok(await page.isHidden('#preview'));
  await click('read-experiment');
  await click('accept-open');
  assert.deepEqual(await snapshot(),current);
  await click('files-toggle');
  page.once('dialog',d=>d.accept());
  await click('delete-experiment');
  assert.ok(await page.isDisabled('#read-experiment'));
  for (const bad of ['{bad','{"format":"ca-experiment","version":9}', 'x = 2, y = 1\n5o!',
    '{"version":2,"templates":[{}]}']) {
    await upload(Buffer.from(bad));
    await page.waitForSelector('#file-note.error');
    assert.ok(await page.isHidden('#preview'));
    assert.deepEqual(await snapshot(),current);
  }
  await page.evaluate(()=>{ Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError');}; });
  await click('save-experiment');
  assert.match(await page.textContent('#file-note'),/导出/);
  assert.deepEqual(JSON.parse(await output('export-json')).current,current);
  ok('history, bookmark, replay, local read/delete, invalid imports, quota fallback');

  await fresh();
  await click('patterns-toggle');
  await page.selectOption('#template-select','b:gosper');
  await click('btn-place');
  const gun = await snapshot();
  await click('files-toggle');
  const rle = await output('export-rle');
  assert.match(rle.toString(),/x = 36, y = 9/);
  await click('close-panel');
  await click('btn-clear');
  await click('files-toggle');
  await upload(rle,'test.rle');
  await page.waitForSelector('#preview');
  await click('accept-open');
  assert.deepEqual(await snapshot(),gun);
  const backup = Buffer.from(JSON.stringify({version:2,templates:[
    {id:'color',name:'彩色',cells:[[0,0,2],[1,1,3]],ruleId:'langton-ant'}
  ]}));
  await click('files-toggle');
  for (let i=0;i<2;i++) {
    await upload(backup);
    await page.waitForSelector('#preview');
    await click('accept-open');
    assert.equal(await page.locator('#template-select option').count(),13);
  }
  assert.deepEqual(await snapshot(),gun);
  await click('close-panel');
  ok('RLE file round trip and repeated multicolor backup merge');

  await fresh();
  const original = await snapshot();
  const pixels = selector=>page.locator(selector).screenshot();
  const flat = await pixels('#ca-canvas');
  await click('mode-space');
  const space = await pixels('#ca-canvas');
  assert.notDeepEqual(space,flat);
  assert.ok(await page.evaluate(()=>{
    const {ctx,canvas} = app.renderer;
    const p = ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let tops=0,sides=0;
    for (let i=0;i<p.length;i+=4) {
      if (p[i+1]>210 && p[i]<150) tops++;
      if (p[i+1]>115 && p[i+1]<185 && p[i]<100) sides++;
    }
    return tops>50 && sides>50;
  }),'3D visible tops and sides');
  await page.mouse.move(500,300);
  await page.mouse.down();
  await page.mouse.move(645,345,{steps:4});
  await page.mouse.up();
  assert.notDeepEqual(await pixels('#ca-canvas'),space);
  await click('plus');
  assert.equal(await page.textContent('#zoom-label'),'125%');
  await click('pan');
  await page.mouse.move(520,300);
  await page.mouse.down();
  await page.mouse.move(585,300);
  await page.mouse.up();
  assert.ok(await page.evaluate(()=>app.space.dx>0));
  await click('pan');
  await click('apply-size');
  assert.deepEqual(await snapshot(),original);
  await click('mode-flat');
  assert.deepEqual(await pixels('#ca-canvas'),flat);
  const expected = await page.evaluate(()=>{
    const a=CA.Experiment.fromSnapshot(CA.Experiment.snapshot(app.automaton));
    a.step();
    return CA.Experiment.snapshot(a);
  });
  await click('mode-space');
  await click('btn-step');
  await click('mode-flat');
  assert.deepEqual(await snapshot(),expected);
  await click('focus');
  assert.equal(await page.isVisible('#header'),false);
  await click('focus-play');
  assert.equal(await page.evaluate(()=>app.running),true);
  await click('focus-play');
  await page.keyboard.press('Escape');
  await click('restart');
  await click('btn-step');
  assert.deepEqual(await snapshot(),expected);
  ok('3D geometry, rotation, pan, zoom, fit, 2D return, identical evolution and focus');

  await click('mode-compare');
  await click('btn-step');
  assert.equal(await page.textContent('#pop-a'),'4');
  assert.equal(await page.textContent('#pop-b'),'5');
  assert.match(await page.textContent('#diff'),/差异 1 格/);
  assert.match(await page.textContent('#reason-b'),/6 个活邻居.*命中，出生/);
  const cell = await page.evaluate(()=>{
    const v=app.compare.views[0], r=v.canvas.getBoundingClientRect();
    return [r.left+v.x+3.5*v.cellSize,r.top+v.y+3.5*v.cellSize];
  });
  await page.mouse.click(...cell);
  assert.match(await page.textContent('#inspect'),/3, 3/);
  await click('back');
  assert.equal(await page.textContent('#stat-gen'),'0');
  await page.selectOption('#rule-b','B3/S23');
  for (const task of ['six','blinker','gosper','current']) {
    await page.selectOption('#task',task);
    assert.ok(await page.evaluate(()=>{
      for(let i=1;i<=100;i++) {
        app.advance();
        const m=app.compare.model;
        if (m.diff || m.sides.some(t=>t.auto.generation!==i)) return false;
      }
      app.render();
      return true;
    }));
    assert.match(await page.textContent('#curve-range'),/0–100/);
  }
  await page.selectOption('#task','six');
  await page.selectOption('#rule-b','B36/S23');
  await page.setViewportSize({width:390,height:844});
  await page.tap('#btn-step');
  await page.tap('#see-b');
  assert.ok(await page.isHidden('#view-a'));
  assert.ok(await page.isVisible('#view-b'));
  assert.equal(await page.textContent('#pop-b'),'5');
  await page.tap('#see-a');
  assert.equal(await page.textContent('#pop-a'),'4');
  await page.tap('#btn-play');
  await page.waitForFunction(()=>app.compare.model.sides[0].auto.generation>=4);
  await page.tap('#see-b');
  await page.tap('#btn-play');
  const [left,right] = await page.evaluate(()=>app.compare.model.sides.map(t=>t.auto.generation));
  assert.ok(left===right && left>=4);
  await page.tap('#mode-flat');
  assert.deepEqual(await snapshot(),expected);
  ok('six neighbors, cell selection, curves, 4 identical 100-step trials, synced mobile tabs, isolated main');

  for (const [width,height] of [[320,568],[390,844],[568,320],[667,375],[730,480],[731,420],[768,1024],[844,390],
    [910,600],[1024,768],[1280,720],[1440,900]]) {
    await page.setViewportSize({width,height});
    await fresh();
    await click('blank');
    const layout = await page.evaluate(()=>{
      const r = app.renderer;
      const items=['#focus','#btn-random','#files-toggle','#mode-flat','#btn-play','#btn-step',
        '#speed-label','#pan','#apply-size','#stat-pop'].map(s=>document.querySelector(s).getBoundingClientRect());
      return {ratio:r.cols*r.rows*r.cellSize**2/(innerWidth*innerHeight),count:r.cols*r.rows,
        inside:items.every(b=>b.width>0 && b.right<=innerWidth+1 && b.bottom<=innerHeight+1 && b.left>=0)};
    });
    assert.ok(layout.ratio>.74 && layout.inside && layout.count>=4000,width+' '+JSON.stringify(layout));
  }
  await click('panel-toggle');
  await page.selectOption('#resolution','0.65');
  const start = await snapshot();
  page.once('dialog',d=>d.dismiss());
  await click('new-size');
  assert.deepEqual(await snapshot(),start);
  page.once('dialog',d=>d.accept());
  await click('new-size');
  assert.ok((await snapshot()).cells.length>start.cells.length*2);
  ok('12 viewports, usable grid coverage, adaptive density and cancellation');
};
