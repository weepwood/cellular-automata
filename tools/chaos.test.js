'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','fields/History','chaos/Systems','chaos/Magnets','chaos/Flow','lab/Scan'])require('../src/'+file);
const {chaos,Study,Scan}=window.CA;
const close=(x,y,tol=1e-9)=>assert(Math.abs(x-y)<tol,x+' ≠ '+y);
const {hypot,sqrt}=Math;

test('洛伦兹平衡点、对称性与半步收敛，经典参数下微差实际放大',()=>{
  const rho=28,x=sqrt(8*(rho-1)/3);
  for(const point of [[0,0,0],[x,x,rho-1],[-x,-x,rho-1]])
    for(const d of chaos.lorenz(point,rho))close(d,0);
  const s=new Study('lorenz');
  s.seek(1);
  let q=[1,1,1];
  for(let j=0;j<40;j++)q=chaos.rk4(q,.0025,chaos.lorenz,rho);
  q.forEach((v,j)=>close(s.history.current[1].q[j],v,2e-6));
  s.seek(340);close(s.frames[1][0].value,1e-4);
  assert(s.frames[1][340].value>1);
  assert(s.frames[0][340].value<.01);
});
test('双摆杆长恒定、静止解、无外力时的长程能量误差和初角分离',()=>{
  const fixed=new Study('pendulum',{start:'down',a:0,b:0});fixed.seek(100);
  assert.equal(fixed.frames[0][100].value,0);
  const s=new Study('pendulum');s.seek(260);
  const [A,B]=s.history.current.map(f=>chaos.joints(f.q));
  assert(hypot(A[2]-B[2],A[3]-B[3])>2);
  s.seek(s.spec.limit);
  for(const [i,f] of s.history.current.entries()){
    for(const frame of s.frames[i])close(frame.energy,s.frames[i][0].energy,1e-5);
    for(let q=f;q;q=q.prev)for(const [x,y,u,v] of q.path){
      close(hypot(x,y),1);close(hypot(u-x,v-y),1);
    }
  }
});
test('静止双涡的中线不透流，周期驱动的粒子越界、速度场散度和边界',()=>{
  const V=(x,y)=>chaos.velocity(x,y,.25,[0,0]),h=1e-5;
  for(const x of [0,.1,.25,.5,.9,1]){
    for(const k of [0,1]){
      close(V(k,x)[0],0);close(V(x,k)[1],0);
    }
    const div=(V(x+h,.32)[0]-V(x-h,.32)[0]+V(x,.32+h)[1]-V(x,.32-h)[1])/(2*h);
    close(div,0,1e-7);
  }
  const s=new Study('flow');s.seek(280);
  assert.equal(s.frames[0][280].value,0);
  assert(s.frames[1][280].value>.25);
  for(const f of s.history.current){
    assert.equal(f.pos.length,1440);assert.equal(f.trail.length,20);
    assert(f.pos.every(n=>n>=0&&n<=1));
  }
  const prev=s.history.current[0],next=s.spec.next(prev,0,s.config,281,0,[{x:40,y:360,at:280}]);
  assert.equal(next.trail.length,1);
  assert.equal(next.source.filter((v,j)=>v!==prev.source[j]).length,192);
});
test('磁力摆的静止点、镜面对称和落点图与时间线一致',()=>{
  close(hypot(...chaos.force(0,0,[0,0])),0);
  assert.equal(chaos.landing([0,0,0,0]),-1);
  const a=chaos.roll([.35,-.55,0,0],240),b=chaos.roll([-.35,-.55,0,0],240);
  a.forEach((v,i)=>close(v,(i%2?1:-1)*b[i],1e-7));
  const s=new Study('magnet');s.seek(480);
  for(const [j,f] of s.history.current.entries()){
    const q=chaos.roll(f.release,24*80);
    assert.deepEqual(q,f.q);assert.equal(chaos.landing(q),j+1);
  }
});
for(const id of ['lorenz','pendulum','flow','magnet']){
  test(id+' 干预时刻、跨检查点回放、撤回、重算与拒绝错误配方',()=>{
    const event={x:231,y:145,at:33};
    const s=new Study(id,{events:[event]}),base=new Study(id);
    s.seek(33);base.seek(33);assert.deepEqual(s.frames,base.frames);
    s.seek(34);base.seek(34);assert.notDeepEqual(s.frames,base.frames);
    s.seek(140);const raw=s.export(),{study,step}=Study.read(raw);
    study.seek(step);s.seek(7);s.seek(step);
    assert.equal(s.export(),raw);
    assert.deepEqual(s.frames,study.frames);
    for(let i=0;i<2;i++){
      const f=s.history.current[i],copy=study.history.current[i];
      assert.deepEqual(f.q||f.pos,copy.q||copy.pos);
    }
    const undo=s.change({events:[]});undo.seek(140);base.seek(140);assert.deepEqual(undo.frames,base.frames);
    for(const config of [{b:NaN},{start:'wrong'},{seed:-1},{events:[{...event,x:401}]},{events:[{...event,at:s.spec.limit}]}])
      assert.throws(()=>new Study(id,config));
  });
  test(id+' 对照两侧参数相同时一致，地图保留事件并扫描三种初态',()=>{
    const s=new Study(id,{events:[{x:202,y:300,at:3}]});
    const same=s.change({a:s.config.b});same.seek(55);
    assert.deepEqual(same.frames[0],same.frames[1]);
    const scan=new Scan(same);scan.start();
    assert.equal(new Set(scan.rows.map(r=>r.patch.start)).size,3);
    for(const sample of scan.batch)assert.deepEqual(Study.read(sample.recipe).study.config.events,s.config.events);
  });
}
