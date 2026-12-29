'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','fields/History','fields/Fireflies','fields/Sand'])require('../src/'+file);
const {Study}=window.CA;
const sum=a=>a.reduce((x,y)=>x+y,0);
test('相位起点不改变空间布局、固有周期或邻域，邻域排除自身',()=>{
  const a=new Study('fire'),b=a.change({start:'together'});
  const {site}=a.history.current[0];
  assert.equal(site.length,240);
  assert.deepEqual(b.history.current[0].site,site);
  assert.equal(b.history.current[0].first,0);
  site.forEach(({x,y,near},i)=>{
    assert.deepEqual(near,site.flatMap((p,j)=>i!==j&&Math.hypot(p.x-x,p.y-y)<49?[j]:[]));
  });
});
test('上一拍脉冲同时作用，处于不应期的个体不受推进且原帧不变',()=>{
  const s=new Study('fire'),f=s.history.current[1];
  f.flashes.fill(1);f.phase.fill(.1);f.phase[0]=.3;
  const before=structuredClone(f);
  const after=s.spec.next(f,.5,s.config,1,1,[]);
  assert.deepEqual(before,f);
  assert(Math.abs(after.phase[0]-.8-f.site[0].rate)<1e-12);
  for(let j=1;j<240;j++)assert(Math.abs(after.phase[j]-.1-f.site[j].rate)<1e-12);
});
test('两侧共享初态，默认耦合首次同步为 56 步，局部打乱只作用于指定半径',()=>{
  const a=new Study('fire'),b=a.change({events:[{x:100,y:100,at:115}]});
  assert.deepEqual(...a.history.current);
  a.seek(115);
  const [left,right]=a.history.current;
  assert(left.order<.01&&right.order>.98);assert.equal(right.first,56);
  a.seek(116);b.seek(116);
  a.history.current.forEach((f,i)=>{
    const changed=b.history.current[i];
    const ids=f.site.flatMap(({x,y},j)=>Math.hypot(x-100,y-100)<33?[j]:[]);
    assert(ids.some(j=>f.phase[j]!==changed.phase[j]));
    for(let j=0;j<240;j++)if(!ids.includes(j))assert.equal(f.phase[j],changed.phase[j]);
  });
  a.seek(480);
  for(const f of a.history.current)assert(f.phase.every(x=>x>=0&&x<1));
});
test('开边界角落的一次倾倒流失两粒，无环绕，临时缓冲不会污染已有快照',()=>{
  const s=new Study('sand'),f=s.history.current[0];
  f.h.fill(0);f.h[0]=3;f.total=3;
  const a=s.spec.next(f,0,s.config,1,0,[{x:0,y:0}]);
  s.spec.next(s.history.current[1],26,s.config,1,1,[]);
  assert.equal(a.h[1],1);assert.equal(a.h[101],1);
  assert.deepEqual([sum(a.h),a.total,a.lost,a.topples,a.busy,a.flow[0],f.h[0]],[2,2,2,1,1,1,3]);
});
test('沙堆镜像落点，三种底床质量守恒，倾倒量与逐格累计通量相符',()=>{
  for(const start of ['flat','rough','empty']){
    const s=new Study('sand',{start,a:-26,b:26,events:[{x:50,y:50,at:9}]});
    const initial=sum(s.history.current[0].h);
    const totals=[0,0];
    for(let t=1;t<=120;t++){
      s.seek(t);
      s.history.current.forEach((f,i)=>{
        assert.equal(f.total+f.lost,initial+Number(t>9));assert.equal(sum(f.h),f.total);
        assert.equal(f.topples,sum(f.activity));totals[i]+=f.topples;
        assert.equal(sum(f.flow),totals[i]);
      });
    }
    const [a,b]=s.history.current;
    if(start!=='rough')assert(a.h.every((v,j)=>v===b.h[j+100-2*(j%101)]));
  }
});
for(const id of ['sand','fire'])test(id+' 的终点、检查点回看、事件重放、异常参数与坐标',()=>{
  const s=new Study(id,{events:[{at:16,x:45,y:77},{at:36,x:0,y:1}]});
  s.seek(79);const expected=structuredClone(s.history.current);
  s.seek(s.spec.limit);s.seek(3);s.seek(79);assert.deepEqual(s.history.current,expected);
  const {study,step}=Study.read(s.export());study.seek(step);
  assert.deepEqual(study.history.current,expected);
  assert.throws(()=>s.seek(s.spec.limit+1));
  for(const patch of [{start:'bad'},{a:-70},{b:1.0001},{events:[{at:1,x:s.spec.size,y:0}]}]){
    assert.throws(()=>s.change(patch));
  }
});
