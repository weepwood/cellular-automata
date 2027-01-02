'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['core/Grid','lab/Experiments','fields/History','chaos/Systems','lab/Readouts','lab/ChaosReadouts',
  'mathverse/Core','mathverse/Guide','mathverse/Dynamics','mathverse/Drawing','mathverse/Artwork'])require('../src/'+file);
const {CA,MV}=window,{Study,chaos}=CA;
const {pendulumTrace}=chaos;
const {lorenz:lorenzEvidence,pendulum:pendulumEvidence}=CA.readouts;
function near(a,b,tol=1e-10){assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b);}
const station=()=>MV.create(MV.halls.find(h=>h.key==='pendulum'));

test('洛伦兹逐个逻辑样本核对 3D 首越，独立的半步长轨道有时给出不同结论',()=>{
  for(const [rho,expected,fine] of [[28,213,213],[32,270,277],[16,null,null]]){
    const s=new Study('lorenz',{b:rho});s.seek(400);
    const raw=s.export(),{rows,first,fineFirst}=lorenzEvidence(s,1);
    assert.equal(s.export(),raw);
    assert.deepEqual([rows.length,first,fineFirst],[401,expected,fine]);
    assert.equal(s.frames[1].findIndex(f=>f.value>1),first??-1);
    // 不读核算缓存，用两个独立向量从 t = 0 连续积分到 t = 40。
    let a=[1,1,1],b=[1.0001,1,1];
    const velocity=([x,y,z])=>[10*(y-x),x*(rho-z)-y,x*y-8*z/3];
    // 单步参考实现不用产品的批量 RK4、导数或暂存区。
    function half(q){
      const h=.0025,add=(v,t)=>q.map((x,k)=>x+t*v[k]);
      const a=velocity(q),b=velocity(add(a,h/2)),c=velocity(add(b,h/2)),d=velocity(add(c,h));
      return q.map((x,k)=>x+h*(a[k]+2*b[k]+2*c[k]+d[k])/6);
    }
    for(let i=0;i<=400;i++){
      assert.equal(rows[i].distance,s.frames[1][i].value);
      assert.equal(rows[i].step,i);
      near(rows[i].error,Math.hypot(...rows[i].q.map((v,k)=>v-a[k])));
      near(rows[i].fineDistance,Math.hypot(...a.map((v,k)=>v-b[k])));
      // 保持与产品相同的浮点运算顺序，防止长时混沌放大舍入差异。
      assert.deepEqual(rows[i].fine,a);
      assert.deepEqual(rows[i].fineTwin,b);
      for(let j=0;j<40;j++){a=half(a);b=half(b);}
    }
    if(first!==null){
      assert.ok(rows[first-1].distance<=1&&rows[first].distance>1);
      assert.equal(rows.findIndex(r=>r.fineDistance>1),fineFirst);
    }else assert.ok(rows.at(-1).lambda<0);
    if(rho===28){
      near(rows[212].distance,.486100075964);
      near(rows[213].distance,1.019603451902);
      near(rows[213].fineDistance,1.02000509137);
      near(rows[213].lambda,.432032482009);
      s.seek(212);
      assert.equal(lorenzEvidence(s,1).first,null);
      s.seek(213);
      assert.deepEqual(lorenzEvidence(s,1).rows.at(-1),rows[213]);
    }
  }
});

test('有限时间指数与中心差分一致，同初值独立积分保持零距离，重新投放另起计时',()=>{
  const s=new Study('lorenz',{events:[{at:220,x:146,y:254}]});
  const run=x=>{
    let q=[x,1,1];
    for(let i=0;i<200;i++)q=chaos.rk4(q,.005,chaos.lorenz,28);
    return q;
  };
  const eps=1e-5,a=run(1+eps),b=run(1-eps);
  const estimate=Math.log(Math.hypot(...a.map((x,i)=>(x-b[i])/(2*eps))));
  s.seek(220);
  const current=lorenzEvidence(s,1),reference=lorenzEvidence(s,1,true);
  assert.equal(current.first,213);
  assert.equal(current.rows[0].lambda,null);
  near(current.rows[10].lambda,estimate,1e-7);
  assert.equal(reference.first,null);assert.equal(reference.fineFirst,null);
  assert.ok(reference.rows.every(r=>r.distance===0&&r.fineDistance===0));
  assert.equal(reference.rows[213].lambda,current.rows[213].lambda);
  assert.ok(reference.rows[213].lambda>0);
  s.seek(221);
  const reset=lorenzEvidence(s,1);
  assert.deepEqual([reset.start,reset.rows.length,reset.first,reset.fineFirst],[220,2,null,null]);
  assert.deepEqual(reset.rows[0].q,[-9,1,21]);
  assert.equal(reset.rows[0].lambda,null);
  assert.equal(reset.rows.at(-1).distance,s.frames[1][221].value);
  s.seek(220);assert.deepEqual(lorenzEvidence(s,1),current);
});

test('下垂静止，沿切向推摆做功 2 J，回退和跨检查点重算恢复各段的能量与轨迹',()=>{
  const at=16,events=[{at,x:288,y:376},{at:32,x:41,y:90},{at:32,x:300,y:0}];
  const s=new Study('pendulum',{start:'down',a:0,b:0,events});
  s.seek(16);
  const initial=pendulumEvidence(s,1),before=pendulumTrace(s,1);
  assert.ok(initial.rows.every(r=>r.energy===-29.43&&r.drift===0&&r.work===0&&r.distance===0));
  assert.equal(initial.first,null);
  assert.ok(before.points.every(([x,y])=>x===0&&y===2));
  assert.deepEqual(before.pushes,[]);
  s.seek(17);
  const once=pendulumEvidence(s,1),r=once.rows[17];
  assert.deepEqual(r.kick,[0,0,0,2]);
  assert.equal(r.added,2);assert.equal(r.base,-27.43);
  assert.ok(Math.abs(r.drift)<2e-11);
  s.seek(80);
  const later=pendulumEvidence(s,1),trace=pendulumTrace(s,1);
  assert.deepEqual(trace.pushes,[events[0],events[2]]);
  assert.equal(later.rows[33].segment,33);
  assert.equal(later.rows[33].peak,Math.abs(later.rows[33].drift));
  for(const [i,row] of later.rows.entries()){
    const [a,b,u,v]=row.q;
    const kinetic=.5*(u*u+(u*Math.cos(a)+v*Math.cos(b))**2+(u*Math.sin(a)+v*Math.sin(b))**2);
    near(row.energy,kinetic-9.81*(2*Math.cos(a)+Math.cos(b)));
    assert.equal(row.energy,s.frames[1][i].energy);
    near(row.energy+29.43,row.work+row.drift+(i>=33?later.rows[32].drift:0));
  }
  s.seek(16);assert.deepEqual(pendulumEvidence(s,1),initial);
  assert.deepEqual(pendulumTrace(s,1),before);
  s.seek(17);assert.deepEqual(pendulumEvidence(s,1),once);
  s.seek(80);assert.deepEqual(pendulumTrace(s,1),trace);
  assert.deepEqual(pendulumEvidence(s,1),later);
});

test('旧双摆配方按原步数复算，取线仅触碰选中侧，截短后每一点与原实验同刻',()=>{
  const old='{"format":"oc-experiment","version":1,"kernel":1,"model":"pendulum","step":320,"config":{"b":120.1,"a":120,"seed":42,"start":"fold","events":[]}}';
  const {study:s,step}=Study.read(old);s.seek(step);
  assert.equal(s.export(),old);
  const proof=pendulumEvidence(s,1);
  assert.equal(proof.first,156);
  near(proof.rows[155].distance,.487761436064);
  near(proof.rows[156].distance,.554767886617);
  s.seek(240);
  const current=s.history.current;
  s.history.current=new Proxy(current,{get(o,k){
    if(k==='0')assert.fail('只请求 B 侧，禁止读取 A 侧');
    return o[k];
  }});
  const trace=pendulumTrace(s,1);
  s.history.current=current;
  assert.deepEqual([trace.side,trace.angle,trace.second,trace.end,trace.points.length],[1,120.1,-10,9.6,801]);
  const reference=new Study('pendulum');
  for(let i=0;i<trace.points.length;i++){
    const sample=MV.traceSample(trace,i),tick=160+i;
    assert.equal(sample.time,tick/100);
    assert.equal(sample.step*4+sample.quarter,tick);
    reference.seek(Math.ceil(tick/4));
    const path=reference.history.current[1].path;
    assert.deepEqual(sample.point,path[(tick-1)%4].slice(2));
  }
  s.seek(7);
  const a=pendulumTrace(s,0);
  assert.equal(a.points.length,29);
  assert.equal(a.end,.28);
  assert.deepEqual(a.points.at(-1),s.history.current[0].path.at(-1).slice(2));
  assert.equal(MV.traceSample(a,28).step,7);
  assert.throws(()=>MV.traceSample(a,29));
  s.seek(0);assert.equal(pendulumTrace(s,0),null);
});

test('展品的初角、步数可原样复现，回看摆迹经作品 JSON 往返不带未来冲量',()=>{
  const exhibit=station();
  assert.deepEqual(exhibit.settings,{a:122,b:122.5,step:205});
  exhibit.v=1.3;exhibit.adjust();exhibit.advance(4.56);
  const {a,b,step}=exhibit.settings;
  const s=new Study('pendulum',{a,b});s.seek(step);
  assert.deepEqual(pendulumTrace(s,0).points,exhibit.capture(8).points);
  const run=new Study('pendulum',{start:'high',events:[{at:3,x:100,y:80},{at:25,x:80,y:200}]});
  run.seek(500);run.seek(25);
  const trace=pendulumTrace(run,1),art=new MV.Artwork(trace);
  const record=JSON.parse(art.encode());
  assert.deepEqual(record.source,trace);
  assert.deepEqual(record.source.pushes,[run.config.events[0]]);
  assert.deepEqual([record.source.end,record.source.second,record.source.step],[1,90,25]);
  assert.equal(MV.Artwork.read(art.encode()).encode(),art.encode());
  for(const patch of [{step:26},{side:2},{second:1},{pushes:run.config.events},{pushes:[{at:0,x:401,y:2}]}]){
    assert.throws(()=>MV.Artwork.read(JSON.stringify({...record,source:{...trace,...patch}})));
  }
});
