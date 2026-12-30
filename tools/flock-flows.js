'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
module.exports=async function groups(page){
  const click=require('./controls')(page);
  const tap=require('./controls')(page,'tap');
  const text=id=>page.textContent('#'+id);
  const done=()=>page.waitForFunction(()=>app.lab.active&&app.lab.target==null);
  const seek=async step=>{
    await page.evaluate(t=>app.lab.seek(t),step);await done();
  };
  const frame=()=>page.evaluate(()=>{
    const s=app.lab.study;
    return s.frames.map(row=>Array.from(row[s.t].data));
  });
  await page.setViewportSize({width:1280,height:800});
  await page.reload();await page.waitForFunction(()=>!!window.app);
  await click('mode-space');await click('view-volume');await click('btn-step');
  const volume=()=>page.evaluate(()=>app.spatial.timeline.export('3D'));
  const before=await volume();
  await click('open-lab');await done();
  assert.match(await text('lab-data-a'),/0.049.*0.918/);
  assert.match(await text('lab-data-b'),/0.995.*0.076/);
  await click('herd-example');await done();
  assert.match(await text('lab-data-b'),/0.335.*0.859/);
  await click('plot-open-b');
  assert.match(await text('plot-data-B'),/0.335.*0.859/);
  assert(await page.evaluate(()=>document.getElementById('plot-phase').width>100));
  await click('lab-close');
  await click('herd-example');await done();
  const coords=()=>page.evaluate(()=>{
    const s=app.lab.study,c=document.getElementById('lab-canvas-b'),r=c.getBoundingClientRect();
    const {x,y}=CA.flock.unpack(s.frames[1][s.t].data);
    const [u,v]=c.projection.screen(x[2],y[2]);
    return [r.left+u,r.top+v];
  });
  const [fx,fy]=await coords();
  assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[fx,fy]),'lab-canvas-b');
  await page.mouse.move(fx,fy);
  await page.mouse.down();await page.mouse.move(fx+30,fy,{steps:3});await page.mouse.up();
  assert.equal(await page.evaluate(()=>app.lab.flocks.view.id),null);
  await page.mouse.click(fx,fy);
  assert.match(await text('herd-why-a'),/#3 /);assert.match(await text('herd-why-b'),/#3 /);
  await click('herd-next');assert.match(await text('herd-why-a'),/#4 /);
  await click('herd-unselect');
  await page.mouse.move(...await coords());await page.mouse.wheel(0,-140);
  await page.waitForFunction(()=>app.lab.flocks.view.zoom>1);
  await click('herd-fit');
  await click('lab-go-birds');await done();
  assert.match(await text('lab-data-b'),/0.125/);
  await click('herd-behavior');await done();assert.equal(await page.evaluate(()=>app.lab.study.config.pull),0);
  await click('herd-settings');
  await page.fill('#herd-count','999');await click('herd-apply');
  assert.match(await text('herd-error'),/16/);
  await page.fill('#herd-count','500');await click('herd-apply');
  await page.waitForFunction(()=>app.lab.study.config.count===500);
  await seek(2);
  assert.equal((await frame())[0].length,1500);
  await click('herd-settings');
  await page.fill('#herd-count','50');await page.selectOption('#herd-formation','free');
  await page.fill('#herd-seed','83');await click('herd-apply');await done();
  assert.equal((await frame())[0].length,150);
  await click('lab-home');assert.equal(await volume(),before);
  console.log('PASS flock seeds, P/M phase plot, pick, wheel, presets, settings validation, volume isolation');

  await page.setViewportSize({width:390,height:844});
  await tap('open-lab');await tap('lab-go-fish');await done();
  await tap('lab-b');
  const unedited=await frame();
  await page.touchscreen.tap(...await coords());
  assert.match(await text('herd-why-b'),/#3 /);await tap('herd-unselect');
  await tap('herd-pulse');
  const pinch=await page.evaluate(()=>{
    const c=document.getElementById('lab-canvas-b'),r=c.getBoundingClientRect(),capture=c.setPointerCapture;
    c.setPointerCapture=()=>{};
    const fire=(type,id,x)=>c.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,pointerId:id,pointerType:'touch',
      clientX:r.x+x,clientY:r.y+r.height*.5,button:0}));
    fire('down',31,102);fire('down',32,204);fire('move',32,300);fire('cancel',32,300);fire('up',31,102);
    c.setPointerCapture=capture;
    c.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.x+102,clientY:r.y+r.height*.5}));
    return [app.lab.flocks.view.zoom,app.lab.study.config.events.length,app.running];
  });
  assert.ok(pinch[0]>1.5&&pinch[1]===0&&!pinch[2]);
  await tap('herd-fit');await page.touchscreen.tap(...await coords());
  await page.waitForFunction(()=>app.lab.study.t>125);
  await tap('btn-play');
  await seek(139);
  const changed=await frame();
  assert.equal(await page.evaluate(()=>app.lab.study.config.events[0].at),120);
  await tap('herd-undo');await done();assert.notDeepEqual(await frame(),changed);
  await seek(120);assert.deepEqual(await frame(),unedited);
  await page.touchscreen.tap(...await coords());
  await page.waitForFunction(()=>app.lab.study.t>125);
  await tap('btn-play');await seek(139);assert.deepEqual(await frame(),changed);
  await tap('lab-files');
  const [download]=await Promise.all([page.waitForEvent('download'),tap('lab-export')]);
  const data=fs.readFileSync(await download.path());
  await tap('lab-close');await seek(239);
  const continued=await frame();
  await page.reload();await page.waitForFunction(()=>!!window.app);
  await tap('open-lab');await done();await tap('lab-files');
  await page.setInputFiles('#lab-upload',{name:'test.json',mimeType:'application/json',buffer:data});
  await tap('lab-accept');await done();assert.deepEqual(await frame(),changed);
  await seek(239);assert.deepEqual(await frame(),continued);
  await tap('lab-a');await tap('lab-b');assert.deepEqual(await frame(),continued);
  console.log('PASS touch pick, pinch cancellation, synchronized disturbance, undo, JSON reload + 100 steps');

  for(const [w,h] of [[320,568],[375,667],[390,844],[568,320],[667,375],[768,1024],[844,390],[1024,768],[1440,900]]){
    await page.setViewportSize({width:w,height:h});
    for (const id of ['birds','fish','eca','map']){
      await tap('lab-go-'+id);await done();
      const inspect=async()=>page.evaluate(()=>{
        const rect=e=>e.getBoundingClientRect();
        const errors=[...document.querySelectorAll('#lab button,.transport button,#lab input,.transport input')].filter(b=>{
          const r=rect(b);
          if(!r.width||!r.height||b.closest('#lab-presets'))return false;
          const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||!b.contains(hit);
        }).map(b=>b.id||b.textContent);
        const scene=[...document.querySelectorAll('.lab-scene')].find(b=>rect(b).width);
        if(!scene||rect(scene).height<60)errors.push('scene');
        return errors;
      });
      assert.deepEqual(await inspect(),[],id+' '+w+' layout');
      if(id==='fish'){
        await tap('herd-detail');
        assert.deepEqual(await inspect(),[],id+' '+w+' inspector');
        await tap('herd-unselect');
      }
    }
  }
  console.log('PASS 36 lab layouts + 9 inspector layouts, reachable controls');
};
