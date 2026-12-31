'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');

module.exports=async function challengeFlows(page,url){
  await page.goto(url+'/index.html');
  await page.waitForSelector('#explore[open]');
  await page.click('#explore-challenges');
  await page.waitForSelector('#challenge-window[open]');
  assert.equal(await page.locator('#explore[open]').count(),0,'从探索页打开挑战后探索层关闭');

  // 1. 生命规则：盲测遮罩、非法预测拒绝、锁定揭晓与游标回看。
  assert.equal(await page.locator('#challenge-clock').isDisabled(),true);
  assert.equal(await page.locator('#challenge-result').isHidden(),true);
  assert.match(await page.locator('#challenge-blind').textContent(),/遮住/);
  await page.fill('#challenge-guess-number','2.5');
  await page.click('#challenge-lock');
  assert.equal(await page.locator('#challenge-result').isHidden(),true,'非整数预测不能锁定');
  assert.match(await page.locator('#challenge-status').textContent(),/范围|步长/);
  await page.fill('#challenge-guess-number','3');
  await page.click('#challenge-lock');
  await page.waitForSelector('#challenge-result:not([hidden])');
  assert.match(await page.locator('#challenge-verdict').textContent(),/精确命中/);
  await page.locator('#challenge-clock').evaluate(el=>{el.value='5';el.dispatchEvent(new Event('input'));});
  assert.equal(await page.locator('#challenge-clock').inputValue(),'5');
  assert.match(await page.locator('#challenge-live-metric').textContent(),/第 5 代.*不同格数 8/);

  // 2. 双摆：0.01° 初角差 214 步分离，切反例 0° 后重新盲测且答案为 0。
  await page.click('#challenge-tab-pendulum-split');
  await page.selectOption('#challenge-variant','closer');
  assert.equal(await page.locator('#challenge-result').isHidden(),true);
  await page.fill('#challenge-guess-number','214');
  await page.click('#challenge-lock');
  assert.match(await page.locator('#challenge-score').textContent(),/8\.56 秒/);
  await page.click('#challenge-counter');
  assert.equal(await page.locator('#challenge-result').isHidden(),true,'切换变体后必须重新盲测');
  await page.fill('#challenge-guess-number','0');
  await page.click('#challenge-lock');
  assert.match(await page.locator('#challenge-summary').textContent(),/间距始终为 0/);

  // 导出 JSON 文件并校验格式。
  await page.fill('#challenge-note','0 度角差永不分离，你猜猜看');
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#challenge-export')]);
  const exported=fs.readFileSync(await download.path(),'utf8');
  const parsed=JSON.parse(exported);
  assert.deepEqual([parsed.format,parsed.version,parsed.card,parsed.variant,parsed.guess],
    ['oc-challenge',1,'pendulum-split','counter',0]);

  // 导入：取消不改现状；错误 JSON 不清空已锁定结果；确认后进入全新盲测。
  const fishText=await page.evaluate(()=>CA.Challenge.serialize({cardId:'fish-order',variantKey:'counter',senderGuess:30,note:'种子换了，P 还会高吗？'}));
  await page.locator('#challenge-paste-box').evaluate(el=>{el.open=true;});
  await page.fill('#challenge-paste',fishText);
  await page.click('#challenge-read-text');
  assert.equal(await page.locator('#challenge-import-preview').isHidden(),false);
  assert.equal(await page.locator('#challenge-tab-pendulum-split').getAttribute('aria-pressed'),'true');
  await page.click('#challenge-import-cancel');
  assert.equal(await page.locator('#challenge-result').isHidden(),false);
  await page.fill('#challenge-paste','{"format":"oc-challenge","version":9}');
  await page.click('#challenge-read-text');
  assert.equal(await page.locator('#challenge-import-preview').isHidden(),true);
  assert.equal(await page.locator('#challenge-result').isHidden(),false,'坏文件不能破坏当前已揭晓状态');

  await page.fill('#challenge-paste',fishText);
  await page.click('#challenge-read-text');
  await page.click('#challenge-import-accept');
  assert.equal(await page.locator('#challenge-tab-fish-order').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#challenge-result').isHidden(),true);
  assert.equal(await page.locator('#challenge-clock').isDisabled(),true);
  assert.match(await page.locator('#challenge-sender-box').textContent(),/30/);
  assert.match(await page.locator('#challenge-blind').textContent(),/遮住/);
  await page.fill('#challenge-guess-number','34');
  await page.click('#challenge-lock');
  assert.match(await page.locator('#challenge-score').textContent(),/0\.335/);
  assert.match(await page.locator('#challenge-summary').textContent(),/环游度 M = 0\.859/);

  // 文件选择器导入路径：合法文件进入确认框，超大文件直接拒绝且不改变当前状态。
  const filePayload=await page.evaluate(()=>CA.Challenge.serialize({cardId:'life-split',variantKey:'six',senderGuess:1,note:'来自文件'}));
  await page.setInputFiles('#challenge-upload',{name:'relay.json',mimeType:'application/json',buffer:Buffer.from(filePayload)});
  await page.waitForSelector('#challenge-import-preview:not([hidden])');
  await page.click('#challenge-import-accept');
  assert.equal(await page.locator('#challenge-variant').inputValue(),'six');
  assert.equal(await page.locator('#challenge-result').isHidden(),true);
  await page.setInputFiles('#challenge-upload',{name:'huge.json',mimeType:'application/json',buffer:Buffer.alloc(70000,32)});
  await page.waitForFunction(()=>document.getElementById('challenge-status').textContent.includes('64 KiB'));
  assert.equal(await page.locator('#challenge-variant').inputValue(),'six');

  // 附言只按纯文本显示。
  const xssText=await page.evaluate(()=>CA.Challenge.serialize({cardId:'lorenz-threshold',variantKey:'default',senderGuess:200,note:'<img src=x onerror="window.__xss=1">'}));
  await page.fill('#challenge-paste',xssText);
  await page.click('#challenge-read-text');
  await page.click('#challenge-import-accept');
  assert.equal(await page.locator('#challenge-sender-note').textContent(),'对方留言：“<img src=x onerror="window.__xss=1">”');
  assert.equal(await page.locator('#challenge-sender-note img').count(),0);
  assert.equal(await page.evaluate(()=>window.__xss),undefined);
  await page.fill('#challenge-guess-number','213');
  await page.click('#challenge-lock');
  assert.match(await page.locator('#challenge-verdict').textContent(),/精确命中/);

  // 窄屏可达性：关闭按钮与预测/结果区域不被裁出布局。
  await page.setViewportSize({width:390,height:844});
  await page.click('#challenge-counter');
  await page.locator('#challenge-lock').scrollIntoViewIfNeeded();
  const box=await page.locator('#challenge-lock').boundingBox();
  assert.ok(box&&box.width>0&&box.x>=0&&box.x+box.width<=390);
  await page.setViewportSize({width:1440,height:900});

  // 实验台内入口与返回桥接：打开挑战时后台实验台保留进度，跳对应模型后回到实验台。
  await page.click('#challenge-close');
  await page.waitForFunction(()=>!document.getElementById('challenge-window').open);
  await page.evaluate(()=>app.lab.open('fish'));
  await page.waitForSelector('#lab-challenge:visible');
  await page.click('#lab-challenge');
  await page.waitForSelector('#challenge-window[open]');
  assert.equal(await page.evaluate(()=>app.lab.active),true);
  const t0=await page.evaluate(()=>app.lab.study.t);
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(()=>app.lab.study.t),t0,'挑战弹窗打开期间实验台进度保持不动');
  await page.click('#challenge-tab-lorenz-threshold');
  await page.click('#challenge-open-model');
  await page.waitForFunction(()=>!document.getElementById('challenge-window').open&&window.app.lab.active&&app.lab.study?.id==='lorenz');

  // 棋盘对照入口：life 卡跳到 compare 模式且不丢棋盘实例。
  await page.evaluate(()=>app.challenges.open('life-split','default'));
  await page.click('#challenge-open-model');
  assert.equal(await page.evaluate(()=>app.mode),'compare');
  await page.click('#mode-flat');
  // 离开本流程所在的 index.html，避免下一个流程 goto 同路径带 hash 时只发生 fragment 跳转而不重载文档。
  await page.goto('about:blank');
  console.log('PASS challenge cards: blind lock, reveal, counterexample, JSON relay, XSS text guard and lab bridge');
};
