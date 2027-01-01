'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
global.window={MV:{}};
for(const src of ['experiments/Comparison','lab/Experiments','lab/RandomWalk','fields/History','fields/Sand',
  'fields/Fireflies','fields/FireBeats','lab/Readouts','mathverse/Transport'])require('../src/'+src);
const {Study,readouts:R,randomWalk,fireBeats}=window.CA,T=window.MV.transport;
const near=(a,b,eps=1e-10)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<eps,`${a} 与 ${b} 相差过大`);
const bounded=(series,t)=>new Proxy(series,{
  get(values,key){
    if(typeof key==='string'&&/^\d+$/.test(key)&&Number(key)>t)assert.fail('越过游标读取 '+key+' > '+t);
    return Reflect.get(values,key);
  }
});

test('逐段用切线核算。标准三角形、反走、欧氏、多边形、折返的分量与闭路角一致',()=>{
  const standard=T.make(T.preset()),report=T.contributions(standard,standard.at(1));
  assert.deepEqual(report.rows.map(r=>T.angleText(r.delta,true)),['-90.00°','+28.07°','+28.07°']);
  assert.equal(T.angleText(report.total,true),'-33.86°');
  assert.ok(report.closureError<1e-10);
  for(const shape of ['triangle','square','back'])for(const flat of [false,true])for(const reverse of [false,true])
    for(const size of [.5,1,1.5])for(const height of [.5,1,2])for(const x of [-.8,0,.8]){
      const path=T.make({shape,flat,reverse,size,height,x});
      const times=[0,.001,.37,.5,.999,...path.edges.map(e=>e.stop)];
      for(const t of times){
        const pose=path.at(t),a=T.contributions(path,pose);
        assert.equal(a.closed,t===1);
        assert.equal(a.rows.length,t===0?0:pose.index+1);
        assert.ok(a.error<1e-10);
        if(t)assert.deepEqual(a.rows.at(-1).b,pose.point);
        let total=0;
        for(const [i,r] of a.rows.entries()){
          const [x0,y0]=r.a,[x1,y1]=r.b;
          const integral=flat?0:-2*Math.atan2(x1-x0,y0+y1);
          near(r.delta,integral);
          near(Math.sin(r.end-r.start),Math.sin(integral));
          near(Math.cos(r.end-r.start),Math.cos(integral));
          near(r.total,total+=integral);
          assert.equal(r.partial,i===pose.index&&pose.f<1);
        }
        near(a.total,pose.angle);
        if(a.closed){
          near(a.total,path.turn);
          assert.ok(a.closureError<1e-10);
          if(shape==='back')assert.equal(a.defect,null);
          else near(a.defect,path.defect);
        }else assert.ok(!Object.hasOwn(a,'defect'));
      }
    }
});

test('35,904 组几何参数逐段复核，欧氏正方形整四分之一处无零长段或虚假半圈',ctx=>{
  let samples=0,maxError=0,maxClosure=0;
  for(const shape of ['triangle','square','back'])for(const flat of [false,true])for(const reverse of [false,true])
    for(let a=5;a<=15;a++)for(let b=5;b<=20;b++)for(let c=-8;c<=8;c++){
      const path=T.make({shape,flat,reverse,size:a/10,height:b/10,x:c/10});
      const start=path.at(Number.MIN_VALUE);
      assert.deepEqual(start.point,path.points[0]);
      assert.equal(T.contributions(path,start).rows.length,0);
      for(const t of [.001,.25,.5,.75,.999,1]){
        const pose=path.at(t),report=T.contributions(path,pose);
        samples++;
        maxError=Math.max(maxError,report.error);
        assert.ok(report.error<1e-10);
        if(t===1){
          maxClosure=Math.max(maxClosure,report.closureError);
          assert.ok(report.closureError<1e-10);
        }
        if(flat&&shape==='square'&&Number.isInteger(4*t)){
          assert.equal(pose.f,1);
          assert.equal(report.rows.length,4*t);
          assert.ok(report.rows.every(r=>!r.partial&&r.delta===0));
        }
      }
    }
  assert.equal(samples,35904*6);
  ctx.diagnostic(samples+' 个位置，最大积分差 '+maxError+' 弧度，最大闭路差 '+maxClosure+' 弧度');
  const path=T.make(T.preset());
  assert.equal(T.contributions(path,path.at(1-Number.EPSILON)).closed,false);
});

test('回到途中只读取已走的边与当前坐标，不取当前边终点、未来边、角亏或最终答案',()=>{
  const path=T.make(T.preset('square'));
  T.contributions(path,path.at(1));
  for(const t of [.95,.63,.29,.05,0]){
    const pose=path.at(t),edges=path.edges.slice();
    edges[pose.index]={a:edges[pose.index].a,get b(){assert.fail('读到未到达的端点');}};
    const guarded={edges:bounded(edges,pose.index),flat:path.flat,
      get turn(){assert.fail('读取闭路转角');},get angles(){assert.fail('读取完整内角');}};
    const a=T.contributions(guarded,pose);
    near(a.total,pose.angle);
    assert.equal(a.closed,false);
    if(t)assert.ok(a.rows.at(-1).partial);
  }
});

test('沙堆回看只读标量前缀，能检出相邻步、累计量及分支记录的差异',()=>{
  const s=new Study('sand',{b:42,events:[{at:0,x:0,y:0},{at:0,x:0,y:0},{at:17,x:3,y:4}]});
  s.seek(48);
  for(const t of [17,2,1,0,18,9]){
    s.seek(t);
    const snapshot=s.export();
    assert.ok(s.end>t);
    const data={t,frames:s.frames.map(values=>bounded(values,t)),
      get config(){assert.fail('读取干预计划');},get history(){assert.fail('读取额外快照');}};
    for(const k of [0,1]){
      const a=R.sand(data,k);
      assert.ok(a.balanced);
      assert.equal(a.rows.length,t+1);
      assert.equal(a.added,t===0?0:t<18?2:3);
      assert.equal(a.total,s.history.current[k].h.reduce((n,x)=>n+x,0));
      assert.equal(a.initial+a.added,a.total+a.lost);
    }
    assert.equal(s.export(),snapshot);
  }
  for(const key of ['total','added','lost','stepLost','stepAdded','initial']){
    const copy=structuredClone(s.frames);
    copy[1][2][key]++;
    assert.equal(R.sand({frames:copy,t:9},1).balanced,false,key);
  }
  // 同额进出会抵消，但第 0 步还没有执行投沙和倾倒。
  const zero={...s.frames[1][0],added:1,lost:1,stepAdded:1,stepLost:1};
  assert.equal(R.sand({frames:[[zero]],t:0},0).balanced,false);
});

test('逐条走完短路径，按第一次回到原点的时刻独立核对两列贡献',()=>{
  for(const dimension of [1,2,3])for(let t=1;t<=6;t++){
    const counts=new Map(),position=Array(dimension).fill(0);
    function visit(step,first){
      const home=position.every(x=>x===0);
      if(step&&home&&!first)first=step;
      if(step===t){
        if(first){
          const group=counts.get(first)||{here:0n,ever:0n};
          group.ever++;
          if(home)group.here++;
          counts.set(first,group);
        }
        return;
      }
      for(let axis=0;axis<dimension;axis++)for(const dir of [-1,1]){
        position[axis]+=dir;
        visit(step+1,first);
        position[axis]-=dir;
      }
    }
    visit(0,0);
    const {rows}=R.walk({t,config:{dimension}});
    assert.deepEqual(new Map(rows.map(({step,here,ever})=>[step,{here,ever}])),counts);
  }
});

test('萤火按真实相位而非桶中心求和。24 组的只数与直方图相同，分组向量归一化复原集中度',ctx=>{
  let samples=0,maxError=0;
  for(const start of ['apart','together','opposite']){
    const s=new Study('fire',{start,events:[{at:7,x:100,y:100}]});
    for(const t of [...Array(481).keys(),80,7,0]){
      s.seek(t);
      for(const k of [0,1]){
        const f=s.history.current[k],sample=fireBeats.sample(f,t);
        const a=R.fire({history:{current:s.history.current},get frames(){assert.fail('不取其他帧');}},k);
        assert.equal(a.count,240);
        assert.deepEqual(a.rows.map(row=>row.count),sample.bins);
        let x=0,y=0;
        for(const r of a.rows){
          const group=f.phase.filter(p=>Math.floor(p*24)===r.index);
          near(r.x,group.reduce((sum,p)=>sum+Math.cos(2*Math.PI*p),0));
          near(r.y,group.reduce((sum,p)=>sum+Math.sin(2*Math.PI*p),0));
          x+=r.x;y+=r.y;
        }
        near(Math.hypot(x,y)/240,f.order,1e-12);
        assert.ok(a.error<1e-12);
        samples++;
        maxError=Math.max(maxError,a.error);
        if(t===0&&start!=='apart')near(a.value,start==='together'?1:0,1e-12);
      }
    }
  }
  ctx.diagnostic(samples+' 次核算（含回看），集中度最大差 '+maxError);
});

test('一至三维每个时限的首返分组分别合为在家和回过家的精确整数，绝不请求未来时限',()=>{
  const {exact,limit}=randomWalk;
  let cursor=limit;
  randomWalk.exact=(d,t)=>{assert.ok(t<=cursor&&t>=0,'读取未来时限 '+t);return exact(d,t);};
  try{
    for(const dimension of [1,2,3])for(cursor=limit;cursor>=0;cursor--){
      const t=cursor,a=R.walk({config:{dimension},t}),ref=exact(dimension,t);
      assert.equal(a.balanced,true);
      assert.equal(a.total,BigInt(2*dimension)**BigInt(t));
      assert.equal(a.rows.reduce((sum,r)=>sum+r.here,t===0?1n:0n),ref.home);
      assert.equal(a.rows.reduce((sum,r)=>sum+r.ever,0n),ref.returned);
      assert.equal(a.first,ref.first);
      assert.ok(a.rows.every(r=>r.step<=t&&r.step%2===0&&r.here===r.first*r.suffix&&r.ever===r.first*r.all));
      if(dimension===1&&t===4){
        assert.deepEqual([a.total,a.first,a.home,a.returned],[16n,2n,6n,10n]);
        assert.deepEqual(a.rows.map(r=>[r.step,r.here,r.ever]),[[2,4n,8n],[4,2n,2n]]);
      }
    }
  }finally{randomWalk.exact=exact;}
});
