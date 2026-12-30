'use strict';
const assert=require('node:assert/strict');
module.exports=async function chaos(page){
  const click=require('./controls')(page);
  const ready=()=>page.waitForFunction(()=>app.lab.active&&app.lab.target==null,null,{timeout:30000});
  const read=()=>page.evaluate(()=>app.lab.study.export());
  const c=page.locator('#lab-canvas-b');
  await page.setViewportSize({width:1440,height:900});
  for(const id of ['lorenz','pendulum','flow','magnet']){
    await click('lab-go-'+id);await ready();
    const before=await read(),step=JSON.parse(before).step;
    assert.equal(JSON.parse(before).model,id);
    assert.equal(await page.locator('#field-layers button').count(),3);
    const box=await c.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
    if(id==='lorenz'){
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(x+58,y+20,{steps:3});await page.mouse.up();
      assert(await page.evaluate(()=>app.lab.fields.v.yaw>0));
    }
    for(const j of [1,2])await page.locator('#field-layers button').nth(j).click();
    if(id==='magnet')await page.waitForFunction(()=>CA.chaosArt.progress()===1,null,{timeout:35000});
    await page.mouse.click(x,y);
    const hint=await page.textContent('#lab-data-b');
    assert.match(hint,{lorenz:/第 .* 步.*x .*z /,pendulum:/末端 x/,flow:/#.*速率/,magnet:/静放 24/}[id]);
    assert.equal(await read(),before);
    await click('field-seed');
    const [u,v]=await c.evaluate(c=>c.fieldProjection.screen(100,240));
    await page.mouse.click(box.x+u,box.y+v);
    const after=JSON.parse(await read()),e=after.config.events[0];
    assert.equal(after.step,step+1);assert.equal(e.at,step);
    assert(Math.abs(e.x-100)<=1&&Math.abs(e.y-240)<=1);
    if(id==='flow'){
      const anchor=await page.evaluate(()=>{
        const s=app.lab.study,k=2*((s.t-1)*97%720),a=s.history.current[1].source;
        return [a[k],a[k+1]];
      });
      assert(Math.abs(anchor[0]-e.x/400)<1e-6&&Math.abs(anchor[1]-(1-e.y/400))<1e-6);
    }
    await click('field-undo');await ready();await click('back');
    assert.equal(await read(),before);
    await click('field-pin');await ready();
    assert(await page.evaluate(()=>app.lab.study.params[0]===app.lab.study.params[1]));
  }
  await click('lab-home');
  console.log('PASS Lorenz rotation, double pendulum, flow coordinates, magnetic basins, probes, interventions and undo');
};
