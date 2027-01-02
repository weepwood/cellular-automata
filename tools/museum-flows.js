'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');

module.exports=async function museumFlows(page,url){
  const clickControl=require('./controls')(page,'click');
  await page.setViewportSize({width:1440,height:900});
  // A fresh document also resets parameters left by the chaos regression.
  await page.goto(url+'/index.html#pendulum');
  await page.waitForFunction(()=>window.app?.lab.study?.id==='pendulum'&&app.lab.target==null);
  const f=page.frameLocator('#museum-frame'),b=id=>f.locator('#'+id),click=id=>b(id).click();
  const waitText=(id,pattern)=>f.locator('#'+id).filter({hasText:pattern}).waitFor();
  const value=()=>b('measure').textContent();
  const choose=async i=>{
    await click('atlas');
    assert.equal(await f.locator('.rooms button').count(),12);
    await f.locator('.rooms button').nth(i).click();
    await b('stage').waitFor();
  };
  const input=async(id,n)=>b(id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'));},n);
  const getFile=async id=>{
    const [d]=await Promise.all([page.waitForEvent('download'),click(id)]);
    return fs.readFileSync(await d.path());
  };
  const experiment=()=>page.evaluate(()=>app.lab.study.export());
  await page.click('#lab-b');
  const old=await experiment();
  await clickControl('museum-open');await waitText('lab',/返回实验台/);
  assert.equal(await page.evaluate(()=>app.running),false);
  await click('run');
  await click('walk');await waitText('measure',/0.00 圈/);
  await click('action');await waitText('measure',/1.00 圈.*180°/);
  await click('action');await waitText('measure',/2.00 圈.*360°/);
  await page.keyboard.press('v');await waitText('perspective',/进入回廊/);
  await input('range',2);await waitText('measure',/双侧曲面/);
  await click('perspective');await page.keyboard.press('w');
  await waitText('measure',/扭转 (?!720°)/);
  await click('face');await click('focus');await b('exit').waitFor();await click('exit');
  await click('lab');await page.locator('#museum-window').waitFor({state:'hidden'});
  assert.equal(await experiment(),old);
  await clickControl('museum-open');await waitText('measure',/双侧曲面/);
  assert.equal(await f.getByText(/双人同行|交换角色/).count(),0);
  console.log('PASS museum launch, controls, orientation, focus, return and retained laboratory state');

  await choose(1);await click('step');await waitText('measure',/第 2 代/);
  const originalGarden=await value();
  await click('journey');await click('from-lab');await waitText('content',/实验台 B/);
  await click('seconds-8');
  const cursor=b('trace-sample');
  assert.equal(await cursor.inputValue(),'800');
  assert.match(await cursor.getAttribute('aria-valuetext'),/第 320 步.*12\.80 秒/);
  await cursor.press('Home');
  assert.match(await cursor.getAttribute('aria-valuetext'),/第 120 步.*4\.80 秒/);
  await cursor.press('ArrowRight');
  assert.match(await cursor.getAttribute('aria-valuetext'),/第 120 步 \+ 1\/4.*4\.81 秒/);
  await click('to-drawing');await input('range',36);
  await click('next');await input('margin',16);await click('to-garden');
  await waitText('measure',/第 0 代/);
  for(let i=0;i<6;i++)await click('step');
  await waitText('measure',/第 6 代/);
  const current=await value();
  await click('next');
  const png=await getFile('art-png');
  assert.equal(png.readUInt32BE(16),1800);assert.equal(png.readUInt32BE(20),880);
  const json=await getFile('art-json'),doc=JSON.parse(json);
  assert.equal(doc.source.points.length,801);
  assert.equal(doc.source.angle,120.1);
  assert.deepEqual([doc.source.side,doc.source.step,doc.source.end,doc.source.second],[1,320,12.8,-10]);
  assert.deepEqual(doc.source.points.at(-1),await page.evaluate(()=>app.lab.study.history.current[1].path.at(-1).slice(2)));
  assert.equal(doc.terms,36);assert.equal(doc.generation,6);assert.equal(doc.margin,16);
  await click('art-leave');await waitText('measure',/第 2 代/);
  assert.equal(await value(),originalGarden);
  await click('journey');
  const load=buffer=>b('open-work').setInputFiles({name:'line.json',mimeType:'application/json',buffer});
  await load(Buffer.from('{"version":2}'));await waitText('import-error',/无效/);
  await load(json);await waitText('measure',/第 6 代/);
  assert.equal(await value(),current);await click('step');await waitText('measure',/第 7 代/);
  await click('previous');await waitText('workstage',/02/);await click('leave-work');
  console.log('PASS live pendulum to Fourier to Life, preview, triptych, recipe recovery, original garden unchanged');

  for(const i of [0,2,3,4,5,7,8,9,10,11]){
    await choose(i);await click('action');await click('step');
    await click('guide');await click('close');
    assert.ok((await value()).length>0);
  }
  await click('lab');
  await page.goto(url+'/mathverse-plan.html');
  await page.waitForSelector('.room canvas');assert.equal(await page.locator('.room canvas').count(),12);
  await page.selectOption('select','3');await page.click('#room1 button');
  await page.getByRole('button',{name:'上移分形森林'}).click();
  assert.deepEqual(await page.locator('.entry a').allTextContents(),['干涉海','共振剧场','分形森林','小世界邮局']);
  assert.equal(await page.locator('#room1 .station').textContent(),'第 3 站');
  await page.click('#planLink');
  await page.locator('#highlights a').first().waitFor();
  assert.equal(await page.locator('#highlights a').count(),4);
  await page.click('#editorLink');
  const link=await page.locator('#visit').getAttribute('href');
  await page.goto(new URL(link,url).href);
  for(const name of ['干涉海','共振剧场','分形森林','小世界邮局','干涉海']){
    await page.locator('h1').filter({hasText:name}).waitFor();await page.click('#next');
  }
  await page.goto(url+'/mathverse-plan.html');
  await page.selectOption('select','3');
  for(const i of [10,11,12])await page.click('#room'+i+' button');
  assert.equal(await page.locator('#visit').getAttribute('href'),null);
  assert.ok(await page.locator('#export').isDisabled());
  await page.click('#room1 button');
  for(const width of [320,390,720]){
    await page.setViewportSize({width,height:740});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
      [...document.querySelectorAll('nav a,.entry button,.room button')].every(el=>el.getBoundingClientRect().height>=40)),
      '窄屏导航和触摸目标 '+width);
  }
  const single=await page.locator('#visit').getAttribute('href');
  assert.equal(single,'mathverse.html?route=forest#forest');
  await page.setViewportSize({width:1440,height:900});
  await page.goto(new URL(single,url).href);
  await page.locator('h1').filter({hasText:'分形森林'}).waitFor();
  assert.ok(await page.locator('#next').isDisabled());
  assert.ok(await page.locator('#previous').isDisabled());
  assert.match(await page.textContent('#number'),/路线 01 \/ 1/);
  console.log('PASS twelve exhibits, guides, empty and single routes, mobile planner and wraparound');
  await require('./roam-flows')(page,url);
  await require('./explore-flows')(page,url);
};
