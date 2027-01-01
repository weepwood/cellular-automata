'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fixture=require('./fire-audio-fixture');
global.window={};
global.document={hidden:false};
for(const file of ['lab/Experiments','fields/History','fields/Fireflies','fields/FireBeats',
  'fields/FirePlayer','lab/RuleAtlas','lab/Witness','lab/Challenge','lab/Scan'])require('../src/'+file);
const {Study,fireBeats:beats,FirePlayer,Challenge,Scan}=window.CA;
const gesture={isTrusted:true};
const row=(s,side=1)=>beats.sample(s.history.current[side],s.t);
const closeTo=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+' ≠ '+y);

test('同相、反相相差半圈的两簇和随机相位有相同的时钟、位置及周期',()=>{
  const alone=new Study('fire'),single=alone.change({start:'together'}),dual=alone.change({start:'opposite'});
  for(const s of [single,dual]){
    assert.deepEqual(s.history.current[1].site,alone.history.current[1].site);
    assert.deepEqual(...s.history.current);
  }
  const one=row(single),two=row(dual);
  assert.deepEqual([one.order,one.hz,one.bins[1]],[1,770,240]);
  assert.deepEqual([two.order,two.hz,two.bins[1],two.bins[13]],[0,330,120,120]);
  assert.deepEqual(beats.circle(one),[{offsetMs:60,hz:770,strength:1}]);
  assert.deepEqual(beats.circle(two),[{offsetMs:60,hz:330,strength:.7071},{offsetMs:780,hz:330,strength:.7071}]);
  assert.equal(two.strength,0,'初态尚未闪光，实时模式保持静音');
  assert.equal(row(alone).bins.filter(Boolean).length,24);
  assert.throws(()=>alone.change({start:'unknown'}));
});

test('独立逐格统计相位、平均方向与闪光，核对 0 至 480 步的事件表和检查点重放',()=>{
  const s=new Study('fire',{start:'opposite',events:[{at:16,x:45,y:77},{at:36,x:0,y:1}]});
  s.seek(480);
  const original=s.export(),current=s.history.current;
  const tables=[0,1].map(i=>beats.table(s,i));
  assert.equal(s.export(),original);assert.equal(s.history.current,current);
  assert.deepEqual(tables.map(m=>m.side),['A','B']);
  assert.notDeepEqual(tables[0].events,tables[1].events);
  for(const [i,table] of tables.entries()){
    assert.equal(table.format,'oc-fire-beats');assert.equal(table.version,1);
    assert.deepEqual([table.slots,table.slotMs,table.events.length],[24,60,481]);
    assert.equal(JSON.stringify(table.recipe),original);
    const copy=Study.read(original).study;
    for(let t=0;t<=480;t++){
      copy.seek(t);
      const f=copy.history.current[i],bins=Array(24).fill(0);
      let u=0,v=0,flashes=0;
      f.phase.forEach((p,k)=>{
        bins[Math.floor(p*24)]++;
        u+=Math.cos(2*Math.PI*p);v+=Math.sin(2*Math.PI*p);flashes+=f.flashes[k];
      });
      const order=Number((Math.hypot(u,v)/240).toFixed(6));
      assert.deepEqual(table.events[t],{step:t,order,flashes,hz:Math.round(330+440*order),
        strength:Number(Math.sqrt(flashes/240).toFixed(4)),bins});
    }
    for(const t of [115,0,34,16,40,479,480]){
      copy.seek(t);assert.deepEqual(row(copy,i),table.events[t]);
    }
    assert.equal(JSON.stringify(beats.table(copy,i)),JSON.stringify(table));
  }
  s.seek(21);
  assert.deepEqual(beats.table(s,1).events,tables[1].events.slice(0,22));
  assert.throws(()=>beats.table(s,2));
  assert.throws(()=>beats.table(new Study('eca'),0));
});

test('真实闪光在前三十步形成一组或两组强拍，双峰反例的低集中度不代表随机',()=>{
  for(const start of ['together','opposite']){
    const s=new Study('fire',{start,b:0});s.seek(30);
    const rows=beats.table(s,1).events;
    const loud=rows.filter(r=>r.flashes>=70).map(r=>r.step);
    assert.deepEqual(loud,start==='together'?[29]:[14,29]);
    assert.ok(rows.every(r=>r.flashes>0?r.strength>0:r.strength===0));
    assert.ok(rows.every(r=>start==='together'?r.order>.98:r.order<.08));
  }
});

// 对照算法不经过 Study、检查点或模型的邻接表。每个闪光者向范围内的时钟发出一次脉冲。
function reference(start,b){
  let seed=42;
  const random=()=>(seed=(seed*1664525+1013904223)%2**32)/2**32;
  const group=Array.from({length:240},(_,i)=>{
    const x=random()*182,y=random()*144,period=29+random()*2,p=random();
    return {x,y,period,p:start==='apart'?p:.05+(i%2)/2,hits:0};
  });
  const within=(a,c)=>a!==c&&Math.hypot(a.x-c.x,a.y-c.y)<49;
  for(const a of group)a.degree=group.filter(c=>within(a,c)).length;
  const frames=[];
  let flashes=[];
  for(let t=0;t<=120;t++){
    let x=0,y=0;
    const bins=Array(24).fill(0);
    for(const a of group){
      x+=Math.cos(2*Math.PI*a.p);y+=Math.sin(2*Math.PI*a.p);
      bins[Math.trunc(24*a.p)]++;
      a.hits=0;
    }
    frames.push({order:Math.sqrt(x*x+y*y)/240,flashes:flashes.length,bins});
    for(const source of flashes)for(const a of group)if(within(source,a))a.hits++;
    flashes=[];
    for(const a of group){
      const kick=a.p>=.15&&a.degree?b*a.hits/a.degree:0;
      a.p+=1/a.period+kick;
      if(a.p>=1){a.p=0;flashes.push(a);}
    }
  }
  return frames;
}

test('四组挑战独立推演首次同步与 484 帧，零预测、接力及固定关键帧复现',()=>{
  assert.equal(Challenge.cards[8].id,'fire-sync');
  for(const [key,start,b,expected] of [['default','apart',.85,56],['counter','opposite',0,0],
      ['coupled','opposite',.85,15],['strong','apart',1.6,6]]){
    const session=Challenge.create('fire-sync',key),s=new Study('fire',{start,b});
    const truth=reference(start,b);
    const first=truth.findIndex(f=>f.order>=.90);
    assert.equal(first<0?0:first,expected);
    for(let t=0;t<=120;t++){
      s.seek(t);
      const frame=session.frame(t);
      assert.deepEqual(frame,row(s));
      closeTo(s.history.current[1].order,truth[t].order);
      assert.equal(frame.flashes,truth[t].flashes);
      assert.deepEqual(frame.bins,truth[t].bins);
    }
    assert.equal(session.evaluate().answer,expected);
    assert.equal(session.score(expected).error,0);assert.equal(session.score(expected?0:1).error,null);
    assert.equal(session.revealStep(),expected||120);
    const {study,step}=Study.read(session.recipe);
    assert.equal(step,expected||120);study.seek(step);s.seek(step);
    assert.deepEqual(s.history.current,study.history.current);
    const relay=Challenge.serialize({cardId:'fire-sync',variantKey:key,senderGuess:expected});
    assert.equal(Challenge.read(relay).senderGuess,expected);
    assert.throws(()=>session.score(121));assert.throws(()=>session.score(1.1));
  }
});

test('反相起点可在原有参数地图往返和全部核对',()=>{
  const s=new Study('fire',{start:'opposite',b:0});s.seek(30);
  const map=new Scan(s);map.start();while(map.running)map.step(Infinity);
  const copy=Scan.read(map.export());assert.equal(copy.export(),map.export());
  copy.verify();while(copy.running)copy.step(Infinity);
  assert.equal(copy.checks.length,15);assert.ok(copy.checks.every(c=>c.status==='match'));
});

test('默认静音、非手势和隐藏页不创建设备，试听结束或中途关闭释放所有节点',async()=>{
  const {Context,contexts}=fixture();window.AudioContext=Context;
  const p=new FirePlayer(),r=row(new Study('fire',{start:'opposite'}));
  p.preview(r);p.advance(r,24);p.setVolume(.5);
  assert.equal(await p.enable({isTrusted:false}),false);
  document.hidden=true;assert.equal(await p.enable(gesture),false);document.hidden=false;
  assert.equal(contexts.length,0);
  assert.equal(await p.enable(gesture),true);
  p.preview(r,true);
  const [a]=contexts;
  closeTo(a.gains[0].gain.value,.12);
  assert.equal(a.tones.length,2);
  closeTo(a.tones[1].at-a.tones[0].at,.72);
  for(const osc of a.tones){
    assert.equal(osc.hz,330);assert.equal(osc.at,osc.frequencyTime);
    closeTo(osc.end-osc.at,.09);
    const env=osc.target;
    assert.deepEqual(env.gain.ops.map(op=>op[0]),['set','linear','exp']);
    closeTo(env.gain.ops[1][1],.7071);
    osc.onended();
    assert.equal(osc.target,null);assert.equal(env.target,null);
  }
  assert.equal(a.closed,1);assert.equal(p.ctx,null);
  await p.enable(gesture);p.preview(r);
  const other=contexts[1];p.stop();
  assert.equal(p.voices.size,0);assert.ok(other.tones.every(o=>o.end===10&&!o.target&&!o.onended));
  assert.equal(p.ready,true);
  p.preview(r);p.setVolume(0);assert.equal(p.voices.size,0);
  p.close();p.close();
  assert.equal(other.closed,1);assert.ok(other.gains.every(g=>g.target===null));
});

test('逻辑步决定发声间隔，时钟抖动、无闪光步、倍速、循环和掉帧不会堆积旧短音',async()=>{
  const {Context,contexts}=fixture();window.AudioContext=Context;
  const p=new FirePlayer();await p.enable(gesture);
  const ctx=contexts[0],beat=(step,flashes=30)=>({step,flashes,hz:701,strength:flashes ? .3536 : 0});
  for(const [i,elapsed] of [0,.046,.11,.145].entries()){
    ctx.currentTime=10+elapsed;p.advance(beat(i,i===1?0:30),20);
  }
  assert.equal(ctx.tones.length,3);
  closeTo(ctx.tones[1].at-ctx.tones[0].at,.10);
  closeTo(ctx.tones[2].at-ctx.tones[1].at,.05);
  ctx.currentTime=12;p.advance(beat(4),20);
  closeTo(ctx.tones.at(-1).at,12.035);
  assert.ok(ctx.tones.slice(0,-1).every(o=>!o.target));
  p.advance(beat(5),40);p.advance(beat(6),40);
  closeTo(ctx.tones.at(-1).at-ctx.tones.at(-2).at,.025);
  p.advance(beat(0),40);assert.equal(p.voices.size,1);
  p.close();assert.equal(p.anchor,null);
});

test('设备缺失、权限拒绝、异步启动时切走和音频中断都安静降级',async()=>{
  const p=new FirePlayer(),{Context,contexts}=fixture();
  delete window.AudioContext;assert.equal(p.supported,false);assert.equal(await p.enable(gesture),false);
  window.AudioContext=class {constructor(){throw Error('不可用');}};
  assert.equal(await p.enable(gesture),false);assert.ok(p.failed);
  window.AudioContext=class extends Context{
    constructor(){super();this.state='suspended';}
    resume(){return Promise.reject(Error('已拒绝'));}
  };
  assert.equal(await p.enable(gesture),false);assert.equal(contexts[0].closed,1);
  let ready;
  window.AudioContext=class extends Context{
    constructor(){super();this.state='suspended';}
    resume(){return new Promise(resolve=>{ready=resolve;});}
  };
  const wait=p.enable(gesture);
  p.stop();window.AudioContext=Context;
  await p.enable(gesture);ready();
  assert.equal(await wait,false);assert.equal(p.ctx,contexts[2]);
  assert.equal(contexts[1].closed,1);
  p.ctx.state='interrupted';p.ctx.onstatechange();
  assert.equal(p.ctx,null);assert.equal(contexts[2].closed,1);
  window.AudioContext=class extends Context{createOscillator(){throw Error('设备被移除');}};
  await p.enable(gesture);p.preview(row(new Study('fire')));
  assert.equal(p.ctx,null);assert.ok(p.failed);
});
