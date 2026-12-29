'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const k of ['experiments/Comparison','lab/Experiments','fields/History','fields/Crystal','fields/Aggregation'])require('../src/'+k);
const {Study,models}=window.CA;
test('雪晶与原型的面积和暴露边一致，六重对称，边界固定，冻结不可逆',()=>{
  for(const [b,area,edges] of [[.6,457,570],[.64,625,1302],[.72,1537,3918],[.74,1573,2238]]){
    const s=new Study('snow',{b});s.seek(60);
    const old=s.history.current[1];s.seek(120);
    const f=s.history.current[1],n=s.spec.size,r=(n-1)/2;
    assert.deepEqual([f.area,f.edges],[area,edges]);
    for(const i of s.spec.cells){
      const q=i%n-r,y=(i/n|0)-r;
      assert.equal(f.age[i],f.age[(q+y+r)*n+r-y]);
      if(old.age[i])assert.equal(f.age[i],old.age[i]);
      for(const j of s.spec.dirs)if(!s.spec.valid((i+j)%n,Math.floor((i+j)/n)))assert.equal(f.data[i+j],b);
    }
  }
});
test('无核不自发结晶，阶段供给仅影响第 60 步之后的 B',()=>{
  const s=new Study('snow',{b:.64,stage:'rich'}),empty=new Study('snow',{start:'empty'});
  empty.seek(240);assert.equal(empty.history.current[1].area,0);
  s.seek(60);assert.deepEqual(...s.history.current);
  s.seek(61);assert.notDeepEqual(...s.history.current);
  assert.equal(s.history.current[0].area,s.frames[0][61].area);
  const before=s.history.current;s.seek(10);s.seek(61);assert.deepEqual(s.history.current,before);
});
test('DLA 每个新粒子四邻接已沉积区域，核以外不重复，回转半径等于逐点计算',()=>{
  const s=new Study('dla');s.seek(120);
  for(const f of s.history.current){
    const n=s.spec.size,seen=new Set();
    let x=0,y=0;
    for(const i of f.ids){
      if(seen.size)assert.ok([1,-1,n,-n].some(d=>seen.has(i+d)));
      assert.ok(!seen.has(i));seen.add(i);
      x+=i%n;y+=Math.floor(i/n);
    }
    assert.equal(seen.size,1921);
    const dist=f.ids.map(i=>(i%n-x/seen.size)**2+(Math.floor(i/n)-y/seen.size)**2);
    assert.ok(Math.abs(Math.sqrt(dist.reduce((a,b)=>a+b)/seen.size)-s.spec.measure(f).value)<1e-10);
    assert.ok(f.path.length<=96&&f.path.at(-1)===f.ids.at(-1));
  }
});
for(const id of ['snow','dla']){
  test(id+' 播种、读取配方、回拨再继续 100 步，历史只保存有限的检查点',()=>{
    const s=new Study(id,{b:models.get(id).a,start:'pair',events:[{at:30,x:74,y:78}]});
    s.seek(100);s.seek(40);
    const loaded=Study.read(s.export());
    assert.equal(loaded.step,40);
    loaded.study.seek(140);s.seek(140);
    assert.deepEqual(loaded.study.history.current,s.history.current);
    assert.deepEqual(...s.history.current);
    assert.equal(s.history.marks.size,9);
    for(const c of [{events:[{at:20,x:0,y:0}]},{events:[{at:-1,x:0,y:0}]},{a:100},{start:'unknown'},{seed:-1}]){
      assert.throws(()=>new Study(id,c));
    }
  });
}
test('雪晶探针给出计入扩散、供给和下步播种的精确预测，不移动游标',()=>{
  const s=new Study('snow',{stage:'rich',events:[{at:60,x:84,y:83}]});
  s.seek(60);
  const n=s.spec.size,indices=[68*n+68,68*n+86,83*n+84];
  const forecasts=s.history.current.map((f,side)=>indices.map(i=>s.spec.probe(f,i,s.config,60,side)));
  assert.equal(s.t,60);s.seek(61);
  for(const side of [0,1])indices.forEach((i,j)=>assert.ok(
    forecasts[side][j].endsWith('→ '+s.history.current[side].data[i].toFixed(4))));
});
