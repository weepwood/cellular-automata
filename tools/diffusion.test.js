'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const k of ['experiments/Comparison','lab/Experiments','lab/RandomWalk','lab/LSystem','lab/PrimeSpiral','lab/Network','lab/Mobius','fields/History','fields/Crystal',
  'fields/Aggregation','fields/Diffusion','fields/Sand','fields/Brain','fields/Traffic','fields/Particles','fields/Fireflies','lab/Flocks','chaos/Systems','chaos/Magnets','chaos/Flow','lab/Scan'])require('../src/'+k);
const {Study,models,Scan}=window.CA;
const rd=models.get('rd');
test('反应扩散的周期边界与独立九点模板一致，含角点和方向权重',()=>{
  const N=rd.size,L=N*N;
  const u=Float32Array.from({length:L},(_,i)=>.45+.3*Math.cos(i*.1));
  const v=Float32Array.from({length:L},(_,i)=>.2+.15*Math.sin(i*.35));
  for(const bias of [0,.167,.18]){
    const a=new Float32Array(L),b=new Float32Array(L);
    const F=.0545,K=.062;
    rd.integrate(u,v,a,b,F,K,bias);
    for(let i=0;i<L;i++){
      let dU=0,dV=0;
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
        const j=((Math.floor(i/N)+dy+N)%N)*N+(i%N+dx+N)%N;
        const w=dx&&dy?.05-bias/4:dx?.2-bias:dy?.2+1.5*bias:-1;
        dU+=w*u[j];dV+=w*v[j];
      }
      const reaction=u[i]*v[i]**2;
      assert.ok(Math.abs(a[i]-u[i]-.75*(dU-reaction+F*(1-u[i])))<1e-7);
      assert.ok(Math.abs(b[i]-v[i]-.75*(.5*dV+reaction-(K+F)*v[i]))<1e-7);
    }
  }
});
test('双场均匀解保持恒定，周期边角播种从指定下一步生效',()=>{
  const s=new Study('rd',{start:'empty',events:[{at:18,x:0,y:0,r:3}]});
  s.seek(18);
  for(const f of s.history.current){
    assert(f.u.every(x=>x===1)&&f.v.every(x=>x===0));assert.equal(f.spacing,0);
  }
  s.seek(19);
  for(const f of s.history.current)assert(f.v.at(-1)>.1&&f.v[64]===0);
});
test('五个预设均产生有限非平凡结构，取样与覆盖率一致，斑马纹纵向连续',()=>{
  for(const [name] of rd.styles){
    const s=new Study('rd',rd.patch(name));s.seek(120);
    const {u,v,coverage,spacing}=s.history.current[1];
    for(const data of [u,v])assert(data.every(x=>x>=0&&x<=1));
    assert(coverage>.005&&coverage<.95&&spacing>0,name+' '+coverage);
    assert.equal(coverage,v.filter(x=>x>=.18).length/v.length);
    if(name==='斑马纹'){
      let dx=0,dy=0;
      for(let i=0;i<v.length;i++){
        dx+=Math.abs(v[i]-v[i%128===127?i-127:i+1]);
        dy+=Math.abs(v[i]-v[(i+128)%v.length]);
      }
      assert(dx>2*dy);
      s.seek(360);assert(s.frames[1][360].value<.8);
    }
  }
});
test('混合画笔、配方与检查点复现全部浓度，更换色带不改变计算',()=>{
  const c={...rd.patch('豹纹',true),events:[{at:2,x:64,y:35,r:5},{at:21,x:8,y:98,r:1}]};
  const s=new Study('rd',c);s.seek(70);
  const initial=s.history.current;
  assert.deepEqual(...initial);
  s.seek(30);s.seek(70);
  assert.deepEqual(s.history.current,initial);
  const {study,step}=Study.read(s.export());study.seek(step+100);s.seek(step+100);
  assert.deepEqual(study.history.current,s.history.current);
  const alt=s.change({brush:1,style:'coral'});alt.seek(70);
  assert.deepEqual(alt.history.current,initial);
});
test('非法方向、颜色、浓度参数、事件键与半径被拒绝',()=>{
  for(const patch of [{feed:.002},{feedA:.03789},{style:'unknown'},{bias:.19},{biasA:-.01},{brush:0},
    ...[{r:6},{r:0},{r:2,invalid:1},{x:128},{key:1}].map(e=>({events:[{at:2,x:8,y:0,...e}]}))])
    assert.throws(()=>new Study('rd',patch));
  assert.throws(()=>new Study('snow',{events:[{at:0,x:68,y:68,r:1}]}));
});
test('二十一个模型各 15 个样本，可由每个配方精确恢复 B 指标，不污染来源',()=>{
  assert.equal(models.size,21);
  for(const id of models.keys()){
    const s=new Study(id);s.seek(Math.min(6,s.spec.limit));
    const before=s.export(),run=new Scan(s);run.start();
    while(run.running)run.step(Infinity);
    assert.equal(run.batch.length,15);
    const {bins}=run.distribution();
    assert.equal(bins.reduce((a,b)=>a+b),15);
    for(const record of run.records){
      const {study,step}=Study.read(record.recipe);study.seek(step);
      assert.equal(record.value,study.frames[1][step][run.key]);
      assert.equal(record.step,step);assert.equal(record.status,'done');
    }
    assert.equal(s.export(),before);
  }
});
test('参数地图停止记录实际进度，允许重复运行，单点失败后可继续，CSV 保留全量',()=>{
  const s=new Study('snow');s.seek(12);
  const run=new Scan(s);run.start();run.step(0);run.stop();
  assert.equal(run.batch[0].step,1);assert(run.batch.every(r=>r.status==='cancelled'));
  run.start();run.step(Infinity,()=>{throw Error('样本错误');});
  assert.equal(run.batch[0].status,'failed');assert.equal(run.batch[0].step,12);
  while(run.running)run.step(Infinity);
  assert.equal(run.records.length,30);assert(run.batch.every((r,i)=>r.repeatOf===i+1));
  assert.equal(run.batch[14].status,'done');
  const csv=run.csv();
  assert.equal(csv.split('\r\n').length,31);
  for(const text of ['cancelled','样本错误','""model"":""snow""'])assert(csv.includes(text));
});
