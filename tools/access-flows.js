'use strict';
// 用真实 Tab 顺序走完交 2，不用 locator.focus() 跳过控件。也可直接在 file: 下复核。
const assert=require('node:assert/strict');
const sizes=[[320,568],[390,844],[667,375],[820,900],[1440,900]];

async function fits(root,selectors){
  for(const selector of selectors){
    const element=root.locator(selector);
    await element.waitFor({state:'visible'});
    const problem=await element.evaluate(el=>{
      const {left,right}=el.getBoundingClientRect();
      if(left< -1||right>innerWidth+1||el.scrollWidth>el.clientWidth+1)
        return {left,right,width:innerWidth,client:el.clientWidth,scroll:el.scrollWidth};
      return null;
    });
    assert.equal(problem,null,selector+' 横向溢出 '+JSON.stringify(problem));
  }
}

async function accessFlows(page,entry){
  const press=key=>page.keyboard.press(key);
  const focus=()=>page.evaluate(()=>document.activeElement.id);
  const tap=require('./controls')(page,'tap');
  const hall=page.frameLocator('#museum-frame');
  const before=()=>page.evaluate(()=>app.lab.study.export());
  const waitFocus=id=>page.waitForFunction(id=>document.activeElement.id===id,id);
  async function tab(id,reverse=false){
    const steps=[],selector=id.startsWith('#')?id:'#'+id;
    while(!await page.evaluate(selector=>document.activeElement.matches(selector),selector)){
      steps.push(await focus());
      assert.ok(steps.length<36,'Tab 无法到达 '+id+'，经过 '+steps.join(' → '));
      await press(reverse?'Shift+Tab':'Tab');
    }
    await page.waitForFunction(()=>{
      const el=document.activeElement,box=el.getBoundingClientRect();
      return box.width>0&&box.top>=-1&&box.bottom<=innerHeight+1&&
        el.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
    });
  }
  const scene=async()=>{
    await page.goto('about:blank');
    await page.goto(entry+'#eca');
    await page.waitForFunction(()=>window.app?.lab.study?.id==='eca'&&app.lab.target==null);
    await fits(page,['#lab','.lab-top','.lab-line','#lab-boards','#lab-controls','.transport']);
    return before();
  };
  const search=()=>fits(page,['#explore','.portal-bar','.portal-scroll','#find-panel','#find-scopes','#find-list']);
  const challenge=()=>fits(page,['#challenge-window','.challenge-bar','.challenge-body','.challenge-stage',
    '.challenge-transport','.challenge-panel','.challenge-actions-row']);
  const reproduce=async()=>{
    await fits(hall,['#arrow-window','.arrow-grid','.arrow-stage','.arrow-controls']);
    assert.equal(await hall.locator('#arrow-angle').textContent(),'-33.86°');
    assert.equal(await hall.locator('#arrow-route').textContent(),'A → B → C → A');
    assert.ok(await hall.locator('#arrow-map').evaluate(el=>document.activeElement===el));
  };
  const returned=async initial=>{
    await page.waitForSelector('#museum-window',{state:'hidden'});
    await page.waitForFunction(()=>document.activeElement.matches('#lab-canvas-a,#lab-canvas-b,#lab-quick-search,#show-home'));
    assert.equal(await before(),initial,'原实验及其时间游标应保持不变');
  };
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    const initial=await scene();
    await tab('lab-more');await press('Enter');
    await waitFocus('lab-guide');
    await fits(page,['#lab-menu','#lab-guide','#lab-scan','#lab-files','#lab-atlas-open']);
    assert.ok(await page.isHidden('#lab-readout-open'));
    await press('ArrowDown');await waitFocus('lab-scan');
    await press('End');await waitFocus('lab-tasks');
    await press('Home');await waitFocus('lab-guide');
    await press('Escape');await waitFocus('lab-more');
    assert.ok(await page.isHidden('#lab-menu'));
    await tap('lab-files');await fits(page,['#lab-dialog']);
    await press('Escape');await waitFocus('lab-more');
    await tap('show-home');
    await fits(page,['.portal-bar','#explore-more','#launch']);
    assert.ok(await page.isHidden('#first-routes'));
    await tap('explore-more');await waitFocus('explore-museum');
    await fits(page,['#explore-menu','#open-routes','#open-tasks']);
    await press('ArrowDown');await press('Enter');await waitFocus('route-growth');
    await press('Escape');await waitFocus('explore-more');
    await tap('return-scene');
    assert.equal(await before(),initial);
    console.log('PASS navigation, disclosure and return',width,height);
    await press('/');
    await waitFocus('find-any');
    await search();
    await page.keyboard.insertText('双曲 平行移动');
    await press('ArrowDown');
    assert.equal(await page.getAttribute('[aria-selected=true][data-hit]','data-hit'),'c:arrow-turn');
    await press('Enter');
    await challenge();
    assert.equal(await focus(),width<=980?'challenge-picker':'challenge-guess-number');
    assert.equal(await page.textContent('#challenge-live-metric'),'');
    await tab('challenge-guess-number');
    await press('Control+a');
    await page.keyboard.type('-34');
    await press('Enter');
    await waitFocus('challenge-clock');
    assert.match(await page.textContent('#challenge-verdict'),/精确命中/);
    await press('ArrowLeft');
    assert.equal(await page.inputValue('#challenge-clock'),'119');
    await press('Shift+Tab');
    assert.equal(await focus(),'challenge-step-btn');
    await press('Enter');
    await waitFocus('challenge-clock');
    await press('Home');await press('ArrowRight');
    assert.equal(await page.inputValue('#challenge-clock'),'1');
    await tab('challenge-search',true);await press('Enter');await waitFocus('find-any');
    await press('Escape');
    await fits(page,['.portal-bar','.portal-scroll','#explore-browse','.library-top','#topic-toggle','#exhibits']);
    assert.ok(await page.isHidden('#categories'));
    await tap('topic-toggle');
    await fits(page,['#categories']);
    await press('Escape');
    await waitFocus('topic-toggle');
    await press('Escape');
    await waitFocus('challenge-search');
    assert.equal(await page.inputValue('#challenge-clock'),'1');
    await tab('challenge-open-model');await press('Enter');
    await reproduce();
    await press('Escape');
    await hall.locator('#arrow-window').waitFor({state:'hidden'});
    await fits(hall,['header','main','footer']);
    await press('Escape');
    await returned(initial);
    console.log('PASS keyboard',width,height);

    // 触屏通过范围查题，整条路径不依赖硬键盘或脚本赋值。
    const saved=await scene();
    if(width>=980){await tap('show-home');await tap('find-any');}
    else await tap('lab-quick-search');
    await page.tap('[data-scope=challenge]');
    await search();
    await page.tap('[data-hit="c:arrow-turn"]');
    await challenge();
    await tap('challenge-cw');
    assert.equal(await page.inputValue('#challenge-guess-number'),'-30');
    await tap('challenge-lock');
    const clock=page.locator('#challenge-clock');
    await clock.tap();
    const step=Number(await clock.inputValue());
    assert.ok(step>0&&step<120,'点按时间轴应回到中间帧');
    await tap('challenge-step-btn');
    assert.equal(Number(await clock.inputValue()),step+1);
    await tap('challenge-open-model');
    await reproduce();
    await hall.locator('#arrow-close').tap();
    await hall.locator('#lab').tap();
    await returned(saved);
    await tap('pick-study');
    await fits(page,['#lab-nav']);
    await tap('lab-go-eca');
    await tap('lab-atlas-open');
    await fits(page,['#lab-dialog','#lab-atlas','#atlas-grid','#atlas-bits']);
    await tap('atlas-witness');
    await fits(page,['#lab-dialog','#lab-witness','#witness-pair']);
    await tap('lab-close');
    console.log('PASS touch',width,height);

    // 对照真实网格位置，防止媒体查询改变了列数而键盘仍沿用另一布局。
    await tap('pick-study');
    await waitFocus('lab-go-eca');
    await press('Home');await waitFocus('lab-home');
    await press('ArrowDown');
    assert.equal(await page.evaluate(()=>[...document.getElementById('lab-nav').children]
      .indexOf(document.activeElement)),width<=540?3:4);
    await press('Escape');
    await page.waitForSelector('#lab-nav',{state:'hidden'});
    await tap('lab-atlas-open');await waitFocus('atlas-filter');
    await tab('#atlas-grid button[tabindex="0"]');
    await press('Home');
    const tile=page.locator('#atlas-grid button:focus');
    const first=await tile.boundingBox();
    await press('ArrowDown');
    const lower=await tile.boundingBox();
    assert.ok(Math.abs(first.x-lower.x)<1);
    assert.equal(await tile.evaluate(el=>Array.from(el.parentNode.children).indexOf(el)),width>540&&width<=780?8:4);
    await press('Escape');
    console.log('PASS menu and atlas navigation',width,height);

    // 同一批路径，只换统计问题。触屏进入追问，再用键盘提交和回看。
    await page.goto('about:blank');
    await page.goto(entry+'#challenges/walk-return');
    await page.selectOption('#challenge-variant','home');
    await page.fill('#challenge-guess-number','6');
    await tap('challenge-lock');
    await tap('challenge-jump');
    await waitFocus('challenge-follow');
    await fits(page,['#challenge-follow-box','#challenge-follow']);
    await press('Enter');
    await waitFocus(width<=980?'challenge-heading':'challenge-guess-number');
    assert.equal(await page.inputValue('#challenge-guess-number'),'');
    assert.equal(await page.textContent('#challenge-second-answer'),'');
    await tab('challenge-guess-number');
    await page.keyboard.type('2');
    await press('Enter');
    await waitFocus('challenge-clock');
    await tap('challenge-jump');
    await waitFocus('challenge-compare-title');
    await fits(page,['#challenge-comparison','.challenge-pair','#challenge-pair-controls']);
    assert.equal(await page.textContent('#challenge-first-answer'),'6 条');
    assert.equal(await page.textContent('#challenge-second-answer'),'2 条');
    await tab('challenge-pair-clock');
    await press('ArrowLeft');
    assert.match(await page.textContent('#challenge-pair-time'),/同步回看 · 第 3 步/);
    await tap('challenge-keyframes');
    await tap('challenge-reset');
    assert.equal(await page.inputValue('#challenge-variant'),'home');
    assert.equal(await page.textContent('#challenge-second-answer'),'');
    console.log('PASS follow-up, independent prediction and paired replay',width,height);

    // 不预填进度。由时间轴、图鉴、账本和内嵌展馆的实际操作解锁下一站。
    for(const [id,guess] of [['growth',31],['change',4757],['space',-34]]){
      await page.goto('about:blank');
      await page.goto(entry+'#routes'+(id==='growth'?'':'/'+id));
      if(id==='growth'){
        await waitFocus('route-growth');
        await press('Enter');
      }
      await waitFocus('route-title');
      await fits(page,['#first-routes','.route-index','#route-detail','#route-stations']);
      await tab('route-start');await press('Enter');
      await fits(page,['#route-guide','#route-exit','#route-next']);
      assert.ok(await page.isDisabled('#route-next'));
      if(id==='space'){
        await hall.locator('#arrow-launch').waitFor();
        await hall.locator('#stage').press('/');
        await waitFocus('find-any');await tap('return-scene');
        await page.waitForSelector('#museum-window #route-guide');
        await hall.locator('#perspective').tap();
        await waitFocus('route-next');
      }else{
        await page.waitForSelector(id==='growth'?'#lab-side-a':'#lab-side-b');
        await tap('route-locate');await waitFocus('lab-clock');
        assert.equal(await page.getAttribute('#lab-clock','aria-describedby'),'route-task');
        await press('ArrowLeft');
      }
      await page.waitForSelector('#route-next:enabled');
      await tap('route-exit');
      assert.match(await page.textContent('#route-start'),/继续第 2 站/);
      await tap('route-start');
      await fits(page,['#challenge-window','#route-guide','.challenge-body']);
      assert.ok(await page.isDisabled('#route-next'));
      await tap('route-locate');await waitFocus('challenge-guess-number');
      await page.fill('#challenge-guess-number',String(guess));
      await press('Enter');await waitFocus('challenge-clock');
      assert.ok(await page.isHidden('#route-locate'));
      await press('n');
      if(id==='space'){
        await hall.locator('#arrow-finish').tap();
      }else{
        await tap('route-locate');
        const target=id==='growth'?'atlas-overlay':'sand-toggle';
        await waitFocus(target);await press('Enter');
        if(id==='change')await page.waitForSelector('#sand-rows [data-side=B]');
      }
      await fits(page,['#route-guide','#route-next']);
      await tap('route-next');
      assert.match(await page.textContent('#route-title'),/路线完成/);
      assert.equal(await page.locator('#route-stations [data-state=done]').count(),3);
      await tap('route-reset');
      assert.equal(await page.locator('#route-stations [data-state=done]').count(),0);
      await tap('route-free');
      await waitFocus('route-'+id);
    }
    console.log('PASS three first routes, exit, resume and reset',width,height);

    for(const id of ['sand','fire','random-walk','lorenz','pendulum','mathverse/arrow']){
      await page.goto('about:blank');
      await page.goto(entry+'#'+id);
      const arrow=id==='mathverse/arrow',root=arrow?hall:page;
      const panel=arrow?'#arrow-readout':'#lab-readout',button=root.locator(panel+'-toggle');
      if(arrow)await hall.locator('#arrow-finish').tap();
      else await page.waitForFunction(()=>window.app?.lab.target==null&&window.app?.lab.study?.t>0);
      if(id==='random-walk'){
        await tap('walk-d3');
        await page.fill('#walk-steps','256');
        await page.press('#walk-steps','Enter');
        await page.waitForFunction(()=>app.lab.target==null&&app.lab.study.t===256);
      }
      if(arrow)await button.press('Enter');
      else {
        await tap('lab-more');
        await tab('lab-readout-open');await press('Enter');
        await waitFocus('lab-readout-toggle');
      }
      await fits(root,[panel,panel+'-body','.readout-summary','.readout-table','.readout-detail']);
      const separated=await root.locator(panel).evaluate((el,selector)=>{
        const canvas=document.querySelector(selector).getBoundingClientRect(),style=getComputedStyle(el);
        return style.pointerEvents!=='none'&&!['absolute','fixed'].includes(style.position)&&
          canvas.height>0&&canvas.bottom<=el.getBoundingClientRect().top+1;
      },arrow?'#arrow-map':'#lab-boards');
      assert.ok(separated,id+' 核算层不能盖在画布上');
      const rows=root.locator('.readout-row');
      if(id==='lorenz'||id==='pendulum'){
        const saved=await before();
        await fits(page,['.readout-graph','.readout-actions','.readout-pager']);
        const hit=id==='lorenz'?213:156;
        await page.locator('.readout-before').tap();
        assert.match(await page.textContent('.readout-detail'),new RegExp('第 '+(hit-1)+' 步'));
        await press('ArrowDown');
        assert.match(await page.textContent('.readout-detail'),new RegExp('第 '+hit+' 步.*首次越阈'));
        if(id==='lorenz'){
          await page.locator('.readout-control').tap();
          assert.match(await page.textContent('.readout-status'),/同初值.*尚未越阈/);
          await press('Enter');
          assert.match(await page.textContent('.readout-status'),/213 步/);
        }
        assert.equal(await before(),saved);
      }
      await rows.first().tap();
      await press('Home');
      if(id==='random-walk'){
        assert.ok((await root.locator('.readout-detail').textContent()).includes(String(6n**254n)));
        await fits(root,['.readout-detail','.readout-formula','.readout-pager']);
      }
      await press('End');
      await root.locator('.readout-row[aria-pressed=true]:focus').waitFor();
      if(arrow)await hall.locator('#arrow-time').press('Tab');
      await press('Escape');
      assert.equal(await button.getAttribute('aria-expanded'),'false');
      if(arrow)assert.ok(await button.evaluate(el=>document.activeElement===el));
      else await waitFocus('lab-more');
      if(arrow)assert.ok(await hall.locator('#arrow-window').isVisible());
    }
    console.log('PASS inline readouts, row keys, touch, Escape and canvas separation',width,height);

    await page.goto('about:blank');
    await page.goto(entry+'#l-system');
    await page.waitForFunction(()=>window.app?.lab.study?.t===4&&app.lab.target==null);
    await fits(page,['#lab','#ls-tools','#ls-form','#lab-boards','#ls-inspector','#ls-symbols','#ls-detail']);
    await tap('ls-a');
    assert.match(await page.textContent('#lab-data-a'),/256 段.*端距 81/);
    await page.press('#lab-canvas-a','ArrowRight');
    assert.equal(await page.inputValue('#ls-index'),'2');
    await tap('ls-parent');
    assert.equal(await page.inputValue('#lab-clock'),'3');
    assert.equal(await page.inputValue('#ls-index'),'1');
    const savedGrammar=await before();
    await page.fill('#ls-rules','F → F[+F');
    await tap('ls-apply');
    await page.waitForSelector('#ls-error');
    assert.equal(await before(),savedGrammar);
    await tap('ls-revert');
    await tap('ls-b');
    await tap('ls-copy');
    await page.fill('#ls-angle','45');
    await page.press('#ls-angle','Enter');
    assert.equal(await page.evaluate(()=>app.lab.study.config.b),45);
    await tap('ls-challenge');
    assert.equal(await page.textContent('#challenge-live-metric'),'');
    await page.fill('#challenge-guess-number','256');
    await tap('challenge-lock');
    await page.waitForSelector('#challenge-result:not([hidden])');
    assert.equal(await page.textContent('#challenge-verdict'),'精确命中');
    await tap('challenge-open-model');
    await page.waitForFunction(()=>app.lab.study.t===4&&app.lab.target==null);
    assert.match(await page.textContent('#lab-data-b'),/256 段.*端距 81/);
    console.log('PASS L-system grammar, symbol keys, validation and challenge return',width,height);
  }
  await page.goto('about:blank');
  await page.emulateMedia({reducedMotion:'no-preference'});
}

async function runFiles(entries){
  const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
  const engine=process.env.BROWSER||'chromium';
  const browser=await require('playwright-core')[engine].launch({executablePath:process.env.BROWSER_PATH});
  try{
    console.log(engine,browser.version());
    const page=await browser.newPage({hasTouch:true});
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    for(const name of entries.length?entries:['.']){
      console.log(name);
      const file=fs.statSync(name).isDirectory()?path.join(name,'index.html'):name;
      await accessFlows(page,pathToFileURL(path.resolve(file)).href);
      assert.deepEqual(errors,[]);
    }
  }finally{await browser.close();}
}
if(require.main===module)runFiles(process.argv.slice(2)).catch(error=>{console.error(error);process.exitCode=1;});
module.exports=accessFlows;
