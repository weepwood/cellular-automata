'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for (const file of ['experiments/Comparison','lab/Experiments','lab/Flocks','lab/Plots','lab/Landscape','lab/Habitat','lab/FlockScene']) require('../src/'+file);
const {Study,flock,flockScene}=window.CA;
test('同向、匀速环游、反向直线和重合点有可区分的 P/M',()=>{
  const series=angles=>flock.measure(Float64Array.of(1,0,-1,0,0,1,0,-1,...angles));
  const forward=series([0,0,0,0]);
  assert.equal(forward.P,1);assert.equal(forward.M,0);
  const ring=series([Math.PI/2,Math.PI,-Math.PI/2,0]);
  assert.ok(ring.P<1e-14&&ring.M>.9999999);
  const opposite=series([0,Math.PI,0,Math.PI]);
  assert.ok(Math.abs(series([0,0,Math.PI,Math.PI]).M-.5)<1e-14);
  assert.ok(opposite.P<1e-14&&opposite.M<1e-14);
  assert.equal(flock.measure(new Float64Array(3)).P,1);
  assert.equal(flock.measure(new Float64Array(6)).M,0);
});
test('分桶去重、周期边界和稳定的 ID 顺序',()=>{
  const x=[0,499,1,245,294],y=[0,299,299,65,76];
  const search=flock.buckets(x,y,68,true);
  assert.deepEqual(search(0),[0,1,2]);
  assert.deepEqual(flock.buckets(x,y,115,false)(0),[0,2,3]);
  assert.equal(flock.near(-499,500),1);
});
for(const id of ['fish','birds']){
  test(id+' 分桶逐帧对照全量两两查找，含四种起点、干预和边界',()=>{
    const fish=id==='fish';
    for (const formation of ['ring','free','parallel','reverse']){
      const s=new Study(id,{formation,seed:12,count:63,events:[{at:3,x:23,y:35}]});
      const c=s.config;
      let ref=s.frames[1][0];
      for(let k=1;k<=40;k++){
        s.seek(k);
        ref=flock.motion(ref,c.b,c,k,fish,-1,true);
        assert.deepEqual(s.frames[1][k].data,ref.data);
        const {x,y,a}=flock.unpack(ref.data);
        assert(x.every(v=>v>=0&&v<=500)&&y.every(v=>v>=0&&v<=300)&&a.every(Number.isFinite));
        const check=s.spec.inspect(s.frames[1][k-1],c.b,c,k-1,7);
        assert.equal(check.heading,a[7]);
      }
    }
  });
  test(id+' 同参回拨、最大历史预算与恢复后续跑 100 步',()=>{
    const s=new Study(id,{b:id==='fish'?22:.08,count:500,events:[{at:50,x:150,y:150},{at:108,x:50,y:190}]});
    s.seek(125);s.seek(75);
    const {study,step}=Study.read(s.export());
    study.seek(step+100);s.seek(175);
    assert.deepEqual(s.frames,study.frames);
    assert.deepEqual(...s.frames);
    assert.ok(2*(s.spec.limit+1)*s.frames[0][0].data.byteLength<16*1024*1024);
  });
}
test('两组代表性种子与原型的第 120 步读数一致',()=>{
  for(const [seed,p,m] of [[42,.995,.076],[33,.335,.859]]) {
    const s=new Study('fish',{seed});s.seek(120);
    const f=s.frames[1][120];assert.equal(+f.P.toFixed(3),p);assert.equal(+f.M.toFixed(3),m);
  }
  const birds=new Study('birds');birds.seek(120);
  assert.deepEqual(birds.frames.map(f=>f[120].P.toFixed(3)),['0.959','0.125']);
});
test('拒绝无界、乱序、重复或不完整的群体配方',()=>{
  const base=JSON.parse(new Study('fish').export()),e={at:0,x:3,y:7};
  for(const patch of [{count:501},{count:1e5},{seed:1.5},{formation:'bad'},{events:[e,e]},{events:[{...e,x:-1}]},
    {events:[{...e,at:600}]},{events:[{...e,at:8},e]},{events:null},{pull:-1},{foo:1}]){
    assert.throws(()=>Study.read(JSON.stringify({...base,config:{...base.config,...patch}})));
  }
  delete base.config.seed;
  assert.throws(()=>Study.read(JSON.stringify(base)));
});
test('横竖屏、平移与缩放后仍能命中同一逻辑坐标',()=>{
  for(const [w,h] of [[900,330],[310,669],[246,150]]){
    const p=flockScene.camera(w,h,{zoom:2.5,dx:81,dy:-40});
    const [x,y]=p.world(...p.screen(70,90));
    assert.ok(Math.abs(x-70)+Math.abs(y-90)<1e-10);
  }
});
