'use strict';
const assert=require('node:assert/strict');

// 通过实际按钮和表单走两问。DOM 桩可对源码、构建站点和单文件运行同一套检查。
module.exports=function followUpChecks({app,$,box,ctx,motion,predict,runFrames,inCard}){
  const api=app.challenges,C=box.window.CA.Challenge;
  const el=id=>$('challenge-'+id),click=id=>el(id).click();
  const storage=box.localStorage,initial=storage.length;
  const json=()=>JSON.parse(el('json').value);
  const blank=()=>{
    assert.ok(!api.locked&&el('result').hidden&&el('comparison').hidden);
    assert.ok(el('follow').hidden&&el('clock').disabled&&el('pair-clock').disabled);
    for(const key of ['verdict','summary','score','explain','boundary','live-metric','lesson',
      'first-answer','second-answer','first-score','second-score','first-label','second-label','pair-time','first-reading','second-reading'])
      assert.equal(el(key).textContent,'',key+' 残留上局读数');
    for(const key of ['first-frame','second-frame','pair-clock'])
      assert.ok(!el(key).hasAttribute(key==='pair-clock'?'aria-valuetext':'aria-label'));
  };
  const solve=guess=>{
    predict(guess);
    if(api.session.id==='eca-witness'){
      assert.ok(api.locked&&el('result').hidden&&el('comparison').hidden&&el('follow').hidden);
      assert.ok(el('open-model').hidden);
      assert.equal(el('completion').textContent,'');
      for(let i=0;i<3;i++)inCard('hint').onclick();
    }
    assert.equal(el('verdict').textContent,api.session.score(guess).verdict);
  };
  const original=C.followUp;
  let created=0,lookups=0;
  C.followUp=(...args)=>{
    const session=original(...args),evaluate=session.evaluate;
    created++;
    session.evaluate=()=>{lookups++;return evaluate();};
    return session;
  };
  const answers=[0,214,34,0,0,2,0,0,6,34,6,64,30,0,2];
  motion.matches=true;
  for(const [i,card] of C.cards.entries())for(const variant of card.variants){
    const count=created;
    api.open(card.id,variant.key);blank();
    assert.match(el('phase').textContent,/第一问/);
    assert.equal(el('completion').textContent,'');
    assert.ok(el('follow-box').hidden);
    el('follow').onclick();
    assert.equal(created,count);
    const source=api.session,answer=source.evaluate().answer;
    solve(answer);
    assert.equal(created,count,'第一问揭晓只读条件，不创建追问');
    if(card.id==='arrow-turn')assert.doesNotMatch(el('explain').textContent,/变号/);
    if(card.id==='pendulum-split')assert.doesNotMatch(el('boundary').textContent,/推迟/);
    assert.ok(!el('follow-box').hidden&&!el('follow').hidden);
    assert.match(el('change').textContent,/ → /);
    assert.ok(el('fixed').textContent.length>0);
    assert.equal(el('lesson').textContent,'');
    assert.equal(el('second-answer').textContent,'');
    assert.equal(json().followUp,undefined);
    click('jump');assert.equal(box.document.activeElement,el('follow'));
    const before=lookups;
    const labels=[],paint=ctx.fillText;ctx.fillText=text=>labels.push(text);
    click('follow');ctx.fillText=paint;
    blank();
    assert.equal(created,count+1);
    assert.equal(lookups,before,'追问未锁定时不读取判分结果');
    assert.match(el('phase').textContent,/追问/);
    assert.equal(box.document.activeElement,el('guess-number'));
    assert.equal(el('guess-number').value,'');
    assert.ok(el('open-model').hidden&&el('variant').disabled);
    el('open-model').onclick();
    assert.ok(el('window').open,'追问盲猜时不能跳到实验台看结果');
    assert.equal(api.session.t,0);
    assert.equal(api.session.id,card.id);
    assert.equal(el('question').textContent,api.session.question);
    assert.match(el('question').textContent,/？$/);
    if(card.id==='fish-order'&&variant.key==='mid'){
      assert.match(el('change').textContent,/7 → 33/);
      assert.doesNotMatch(el('variant-summary').textContent,/42/);
    }
    assert.equal(json().variant,source.variant.key);
    assert.equal(json().followUp,true);
    assert.equal(json().guess,answer);
    assert.deepEqual(Object.keys(json()).sort(),['card','followUp','format','guess','note','variant','version']);
    if(card.id==='walk-return')assert.ok(labels.includes('？ / 16 条')&&!labels.includes('6 / 16 条'));
    if(card.id==='arrow-turn')assert.ok(!labels.some(t=>String(t).includes('33.86°')));
    for(const bad of ['',card.max+1,.5]){predict(bad);blank();}
    assert.equal(lookups,before);
    const relay=el('json').value;
    // 默认组精确命中。其余组在合法范围内优先提交 0，覆盖事件未发生、实际零值与猜错三种反馈。
    solve(variant.key==='default'?answers[i]:Math.max(0,api.session.card.min));
    if(variant.key==='default')assert.equal(el('verdict').textContent,'精确命中');
    assert.equal(api.session.t,api.session.revealStep());
    assert.equal(el('json').value,relay,'接力不写入第二次预测或实测');
    assert.ok(!el('comparison').hidden&&el('follow').hidden);
    assert.equal(el('first-answer').textContent,source.evaluate().answerText);
    assert.equal(el('second-answer').textContent,api.session.evaluate().answerText);
    assert.ok(el('first-reading').textContent&&el('second-reading').textContent);
    assert.match(el('completion').textContent,/本机已完成/);
    assert.ok(el('lesson').textContent.length>0);
    click('jump');assert.equal(box.document.activeElement,el('compare-title'));
    if(card.id==='eca-witness')assert.equal(el('pair-controls').hidden,true);
    else{
      const originalStep=api.session.t;
      el('pair-clock').value=1;el('pair-clock').oninput();
      assert.match(el('pair-time').textContent,/同步回看 · 第 1/);
      assert.ok(el('first-reading').textContent&&el('second-reading').textContent);
      assert.equal(api.session.t,originalStep);
      api.close();api.open();
      assert.equal(el('pair-clock').value,1);
      click('keyframes');assert.match(el('pair-time').textContent,/关键帧/);
    }
    if(variant.key!=='default'){
      click('reset');blank();
      assert.equal(api.session.variant.key,variant.key);
      assert.equal(el('completion').textContent,'');
      assert.equal(el('variant').disabled,false);
      assert.equal(el('question').textContent,card.question);
    }
    api.close();
  }
  C.followUp=original;
  assert.equal(created,66);
  assert.equal(storage.length,initial+15);
  // 重新选卡时仍然盲猜。重置只删除当前变体的标记。
  api.open('walk-return');blank();
  assert.match(el('completion').textContent,/本机已完成/);
  click('reset');blank();
  assert.equal(storage.length,initial+14);
  assert.equal(el('completion').textContent,'');
  api.selectCard('walk-return','home');
  assert.equal(el('completion').textContent,'');
  motion.matches=false;predict(6);
  assert.equal(el('replay').textContent,'暂停');
  click('follow');runFrames(box.performance.now()+1500);blank();
  assert.equal(api.session.t,0,'上一问的动画不能推进追问');
  assert.equal(api.session.variant.event,'first');
  motion.matches=true;
  predict(1);
  assert.match(el('second-score').textContent,/预测 1 条/);
  assert.equal(el('second-answer').textContent,'2 条');
  const exported=el('json').value;
  assert.equal(api.previewImportText(JSON.stringify({...json(),followUp:{answer:2}})),false);
  assert.equal(el('second-answer').textContent,'2 条');
  assert.ok(api.previewImportText(exported));
  click('import-cancel');
  assert.equal(el('json').value,exported);
  assert.ok(!el('comparison').hidden);
  assert.ok(api.previewImportText(exported));
  assert.match(el('pending-text').textContent,/两问接力/);
  click('import-accept');blank();
  assert.equal(api.session.variant.key,'home');
  assert.match(el('sender-box').textContent,/6 条/);
  solve(6);click('follow');blank();
  assert.ok(el('sender-box').hidden);
  solve(2);
  click('reset');blank();
  assert.equal(api.session.variant.key,'home');
  // 不可写的本地存储降级到本页，切题、重置均可继续。
  const denied=()=>{throw Error('storage blocked');};
  box.localStorage={getItem:denied,setItem:denied,removeItem:denied};
  try{
    api.selectCard('sand-loss','inward');
    solve(0);click('follow');solve(4757);
    assert.match(el('completion').textContent,/本页已完成/);
    api.selectCard('sand-loss','inward');blank();
    assert.match(el('completion').textContent,/本页已完成/);
    click('reset');blank();
    assert.equal(api.session.variant.key,'inward');
    assert.match(el('completion').textContent,/仅本页重置/);
  }finally{box.localStorage=storage;}
  for(const card of C.cards){
    api.selectCard(card.id,'default');
    if(!el('reset').hidden)click('reset');
  }
  // 从未完成的构造重置；两问都用手工种子。继续编辑不能覆盖首次达成的记录。
  api.selectCard('eca-witness','default');
  predict(3);inCard('double').click();
  assert.ok(el('result').hidden&&!el('reset').hidden);
  click('reset');blank();
  predict(3);inCard('double').click();inCard('seed').children[3].click();
  assert.ok(!el('result').hidden);
  inCard('single').click();
  click('follow');blank();
  assert.ok(el('witness').hidden);
  assert.equal(inCard('proof').textContent,'');
  predict(2);
  assert.equal(el('completion').textContent,'');
  inCard('double').click();inCard('single').click();
  assert.equal(el('first-reading').textContent,'种子 000111000');
  assert.equal(el('second-reading').textContent,'种子 000011000');
  assert.match(el('pair-time').textContent,/第一问第 1 步，追问第 2 步/);
  click('reset');blank();
  assert.equal(storage.length,initial);
  api.close();
  console.log('PASS DOM: 15 two-stage challenges / 66 variants, no early readout, paired frames, relay, local progress, reset and storage fallback');
};
