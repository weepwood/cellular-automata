'use strict';
const assert=require('node:assert/strict');
module.exports=async function orbit(page){
  await page.setViewportSize({width:1440,height:900});await page.reload();
  const click=require('./controls')(page);
  const done=()=>page.waitForFunction(()=>app.lab.active&&app.lab.target==null,null,{timeout:30000});
  const read=()=>page.evaluate(()=>app.lab.study.export());
  const view=()=>page.evaluate(()=>({...app.lab.flocks.view}));
  for(const id of ['fish','birds']){
    await click('lab-go-'+id);await done();
    const saved=await read();
    await click('herd-volume');assert((await view()).spatial);
    const original=await view();
    await click('herd-angle');assert.notEqual((await view()).pitch,original.pitch);
    const c=page.locator('#lab-canvas-b'),box=await c.boundingBox();
    await page.mouse.move(box.x+204,box.y+170);await page.mouse.down();
    await page.mouse.move(box.x+270,box.y+240,{steps:4});await page.mouse.up();
    assert.notEqual((await view()).yaw,original.yaw);assert.equal((await view()).id,null);
    await c.press('w');await page.mouse.wheel(0,-100);
    await page.waitForFunction(()=>app.lab.flocks.view.zoom>1);
    await click('herd-spin');
    await page.waitForFunction(()=>app.lab.flocks.lastSpin>0);
    // fit 的 onclick 同步把 spin 置 false；WebKit 高负载下偶发丢点击，未生效时补点确保送达。
    for(let i=0;i<3&&(await view()).spin;i++)await click('herd-fit');
    assert(!(await view()).spin);
    const [x,y]=await c.evaluate(c=>c.projection.sites[5]);
    await page.mouse.click(box.x+x,box.y+y);
    assert.equal((await view()).id,5);
    await click('herd-follow');await click('herd-next');
    assert(await page.evaluate(()=>app.lab.views.every(({canvas:c})=>{
      const [x,y]=c.projection.sites[6];return Math.hypot(x-c.clientWidth/2,y-c.clientHeight/2)<.01;
    })));
    await click('herd-flat');assert((await view()).follow);
    await click('herd-unselect');await click('herd-volume');assert.equal(await read(),saved);
    await click('herd-pulse');await page.mouse.click(box.x+x,box.y+y);
    await page.waitForFunction(()=>app.lab.study.t>122);
    await click('btn-play');
    const e=JSON.parse(await read()).config.events.at(-1);
    const expected=await page.evaluate(()=>{
      const f=CA.flock.unpack(app.lab.study.frames[1][120].data);
      return {at:120,x:Math.round(f.x[5]),y:Math.round(f.y[5])};
    });
    assert.deepEqual(e,expected);
    await click('herd-undo');await done();assert.deepEqual(JSON.parse(await read()).config.events,[]);
    await click('lab-home');
  }
  console.log('PASS 3D schools and flocks, orbit, linked follow, camera reset, picking, projected disturbance and undo');
};
