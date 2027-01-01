'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const fixture=require('./dom-fixture'),{inspect}=require('./startup');

// 运行入口页的原始脚本。CSS 大小、事件坐标与 2 倍像素画布刻意不同。
module.exports=function check(entry){
  const {html,boot}=inspect(entry);
  const scripts=boot.map(({src,code})=>new vm.Script(code,{filename:src||entry}));
  function start(hash,narrow=false){
    const page=fixture.explore(html),{box,$,handlers,Element}=page;
    box.location.hash=hash;
    box.window.innerWidth=narrow?390:1440;
    box.window.innerHeight=844;
    box.matchMedia=box.window.matchMedia=q=>({matches:q.includes('prefers-reduced-motion')||
      (q.includes('max-width: 540')&&narrow)||(q.includes('min-width: 980')&&!narrow),addEventListener(){}});
    const body=new Element();
    $('challenge-window').querySelector=()=>body;
    for(const key of ['a','b']){
      $('lab-side-'+key).append(new Element());
      const canvas=$('lab-canvas-'+key),listeners={};
      Object.assign(canvas,{clientWidth:key==='a'?480:440,clientHeight:300});
      canvas.addEventListener=(type,fn)=>(listeners[type]??=[]).push(fn);
      canvas.send=(type,data={})=>{
        const event={button:0,pointerId:1,target:canvas,preventDefault(){this.defaultPrevented=true;},...data};
        for(const fn of listeners[type]||[])fn(event);
        if(type==='keydown')handlers.keydown(event);
        return event.defaultPrevented;
      };
    }
    for(const script of scripts)script.runInContext(box);
    handlers.DOMContentLoaded();
    return {...page,app:box.window.app};
  }
  const {app,$,box}=start('#prime-spiral'),{lab}=app;
  const ps=k=>$('ps-'+k),click=k=>ps(k).click();
  const submit=(form,input,value)=>{ps(input).value=value;ps(form).onsubmit({preventDefault(){}});};
  const a=$('lab-canvas-a'),b=$('lab-canvas-b');
  assert.equal(lab.study.id,'prime-spiral');
  assert.equal(lab.study.t,50);assert.equal(lab.visible,'both');
  assert.equal(a.width,960);assert.equal(a.height,600);
  assert.ok(!ps('tools').hidden&&!ps('inspector').hidden);
  assert.match($('lab-clock')['aria-valuetext'],/第 50 圈/);
  assert.match($('lab-data-a').textContent,/1229 \/ 10000 · 12.29%/);
  assert.equal($('lab-data-b').textContent,$('lab-data-a').textContent);
  assert.match(ps('factor').textContent,/既非质数也非合数/);
  const seed42=lab.spiral.cache.mask;
  click('next');assert.notDeepEqual(lab.spiral.cache.mask,seed42);
  submit('seeds','seed',42);assert.deepEqual(lab.spiral.cache.mask,seed42);
  submit('seeds','seed',4294967295);click('next');assert.equal(lab.study.config.seed,0);
  const original=lab.study;
  for(const args of [['range','upper',0],['range','upper',66050],['range','upper',2.5],['seeds','seed',-1],['jump','number',10001]]){
    submit(...args);assert.equal(lab.study,original);
    assert.ok(!ps('error').hidden);assert.match(ps('error').textContent,/已保留原图/);
  }
  click('small');assert.ok(ps('error').hidden);
  assert.match($('lab-data-a').textContent,/25 \/ 100 · 25.00%/);
  assert.equal(lab.study.t,5);
  // 以中心为原点，97 在 (−1, 5)，在 A 放大，在 B 拖移，仍能在两个画布点回它。
  const eventAt=(canvas,x,y)=>{
    const {left,top,width,height}=canvas.getBoundingClientRect();
    const [u,v]=canvas.spiral.screen(x,y);
    return {clientX:left+u*width/canvas.clientWidth,clientY:top+v*height/canvas.clientHeight};
  };
  const samePixel=(p,q)=>assert.ok(Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY)<1e-8);
  const anchor=eventAt(a,-1,5);
  assert.ok(!a.send('wheel',{...anchor,deltaY:-1,ctrlKey:true}));
  assert.ok(a.send('wheel',{...anchor,deltaY:-1}));
  samePixel(eventAt(a,-1,5),anchor);
  a.send('click',anchor);assert.equal(lab.study.config.focus,97);
  assert.match(ps('factor').textContent,/97 · 质数/);
  click('in');const prev=eventAt(b,-1,5);
  b.send('pointerdown',prev);
  const moved={clientX:prev.clientX+60,clientY:prev.clientY-30};
  b.send('pointermove',moved);b.send('pointerup',moved);
  b.send('click',eventAt(b,0,5));
  assert.equal(lab.study.config.focus,97,'拖移后的点击不能改动选格');
  samePixel(eventAt(b,-1,5),moved);
  for(const canvas of [a,b]){
    const p=eventAt(canvas,-1,5);
    canvas.send('pointerdown',p);canvas.send('pointerup',p);canvas.send('click',p);
    assert.equal(lab.study.config.focus,97);
  }
  const key=(key,extra)=>a.send('keydown',{key,...extra});
  assert.ok(key('0'));assert.equal(ps('zoom').textContent,'1×');
  assert.ok(key('Home'));assert.equal(lab.study.config.focus,1);
  assert.ok(!key('ArrowRight',{isComposing:true}));assert.equal(lab.study.config.focus,1);
  assert.ok(key('ArrowRight'));assert.equal(lab.study.config.focus,2);
  assert.ok(key('ArrowUp'));assert.equal(lab.study.config.focus,3);
  assert.equal(lab.study.t,5);
  assert.ok(key('End'));assert.equal(lab.study.config.focus,100);
  assert.match(ps('factor').textContent,/2 × 2 × 5 × 5/);
  click('residue');assert.match($('lab-data-b').textContent,/17 \/ 100.*质数 11/);
  click('match');assert.equal(lab.study.config.residue,4);
  ps('mod').value=3;ps('mod').onchange();assert.equal(lab.study.config.residue,1);
  assert.equal(ps('rem').children.length,3);
  ps('rem').value=0;ps('rem').onchange();
  assert.match($('lab-data-b').textContent,/33 \/ 100.*质数 1$/);
  submit('range','upper',121);submit('jump','number',1);
  click('rise');assert.match(ps('line').textContent,/6 \/ 11 · 54.55%/);
  click('fall');assert.match(ps('line').textContent,/4 \/ 11 · 36.36%/);
  click('euler');assert.equal(lab.study.config.focus,41);
  click('fail');assert.equal(lab.study.config.upper,1681);
  assert.match(ps('factor').textContent,/1681 · 合数 · 41 × 41/);
  assert.match(ps('line').textContent,/40 \/ 41/);
  assert.equal(ps('index').value,40);
  lab.seek(2);assert.match(ps('class').textContent,/暂看中心/);
  assert.doesNotMatch(ps('line').textContent,/NaN|Infinity/);
  lab.seek(20);assert.equal(ps('index').value,40);
  ps('index').value=256;ps('index').oninput();
  assert.equal(lab.study.config.focus,65833);
  click('max');assert.equal(lab.study.t,128);
  assert.match($('lab-data-a').textContent,/6595 \/ 66049/);
  const saved=lab.study.export();
  submit('range','upper',1);
  assert.equal(lab.study.t,0);assert.equal($('lab-clock').max,0);
  assert.ok($('btn-step').disabled);assert.ok(ps('in').disabled);
  assert.match($('lab-data-a').textContent,/0 \/ 1 · 0.00%/);
  lab.recipes.review(box.window.CA.Study.read(saved));
  assert.match($('lab-pending').textContent,/第 128 圈 · 1 到 66049 · B 模 3 余 0/);
  $('lab-accept').click();assert.equal(lab.study.export(),saved);
  click('challenge');assert.equal(app.challenges.session.id,'prime-count');
  $('challenge-close').click();assert.equal(lab.study.export(),saved);
  lab.open('map');assert.ok(ps('tools').hidden&&ps('inspector').hidden);
  assert.equal(a.spiral,undefined);assert.ok(!a.hasAttribute('aria-describedby'));
  assert.equal($('lab-clock')['aria-label'],'同步回看');

  const card=start('#challenges/prime-count',true),c=k=>card.$('challenge-'+k);
  const api=card.app.challenges;
  const guess=n=>{c('guess-number').value=n;c('lock').click();};
  assert.ok(c('window').open&&!api.locked&&c('open-model').hidden);
  assert.equal(c('live-metric').textContent,'');
  assert.equal(c('guess-number').max,100);
  assert.equal(c('clock').max,5);
  guess(101);assert.ok(!api.locked);
  guess(25);assert.match(c('live-metric').textContent,/第 5 圈.*25 \/ 100/);
  c('follow').click();assert.equal(c('live-metric').textContent,'');
  assert.ok(!api.locked&&c('open-model').hidden);
  guess(30);assert.match(c('second-reading').textContent,/30 \/ 121/);
  c('pair-clock').value=1;c('pair-clock').oninput();
  assert.equal(c('first-reading').textContent,c('second-reading').textContent);
  c('open-model').click();
  const narrow=card.app.lab;
  assert.equal(narrow.visible,'a');assert.equal(narrow.study.config.upper,121);
  card.$('ps-residue').click();assert.equal(narrow.visible,'b');
  api.open('prime-count','euler');
  assert.equal(c('guess-number').max,40);
  guess(40);c('follow').click();guess(40);
  assert.match(c('explain').textContent,/1681 = 41 × 41/);
  assert.ok(api.previewImportText(c('json').value));
  c('open-model').click();
  assert.equal(narrow.study.t,20);
  assert.match(card.$('ps-line').textContent,/40 \/ 41/);
  assert.match(card.$('ps-factor').textContent,/41 × 41/);
  console.log('PASS DOM: prime spiral, zoom, drag, seeds, residues, diagonals, Euler, recipes, challenge and reproduction');
};
