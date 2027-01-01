'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
global.window={addEventListener(){}};
for(const {src} of require('./startup').inspect(path.join(__dirname,'..')).boot)require('../'+src);
const {Scan,Study,catalog}=window.CA;
const example=name=>fs.readFileSync(path.join(__dirname,'fixtures',name),'utf8');
const walk=example('oc-scan-random-walk-b64-to-16384-t4-seeds-4-5-6-7-8.json');
const rd=example('oc-scan-rd-b0.055-to-0.068-t120-seeds-42-43-44-45-46.json');
function finish(run,inspect){
  let calls=0;
  while(run.running){assert.ok(++calls<=75);run.step(Infinity,inspect);}
  assert.equal(run.study,null);
  return calls;
}
function start(id='random-walk',t=4,config={}){
  const run=new Scan(new Study(id,config),t);
  run.start(run.defaultSeeds);
  return run;
}

test('中位数按数值排序，偶数取均值，空组无数值，零值、负值和重复值均保留',()=>{
  const input=[10,2,22,0,-5];
  assert.deepEqual(Scan.summarize(input),{count:5,median:2,min:-5,max:22,range:27});
  assert.deepEqual(input,[10,2,22,0,-5]);
  assert.deepEqual(Scan.summarize([-4,9,0,3]),{count:4,median:1.5,min:-4,max:9,range:13});
  assert.deepEqual(Scan.summarize([0,0]),{count:2,median:0,min:0,max:0,range:0});
  assert.deepEqual(Scan.summarize([]),{count:0,median:null,min:null,max:null,range:null});
});

test('随机游走 3 × 5 × 5 逐格复算 75 次，种子一致，最稳和中位数最高有不同答案',()=>{
  const s=new Study('random-walk');s.seek(4);
  const before=s.export(),run=new Scan(s);
  run.start(run.defaultSeeds);
  assert.equal(run.total,75);
  assert.equal(finish(run),75);
  assert.equal(run.export(),walk);
  const saved=Scan.read(walk);
  assert.equal(saved.imported,true);assert.equal(saved.running,false);
  assert.equal(saved.csv(),run.csv());
  assert.equal(saved.csv().split('\r\n').length,76);
  assert.ok(saved.csv().startsWith('\ufeff"index","round","cell","sample"'));
  assert.equal(saved.leaders('stable',true),null);
  const data=JSON.parse(walk);
  assert.equal(data.version,2);
  assert.deepEqual(data.seeds,[4,5,6,7,8]);
  for(let i=0;i<15;i++){
    const samples=saved.samples(i);
    assert.deepEqual(samples.map(r=>r.seed),data.seeds);
    for(const [j,r] of samples.entries()){
      const file=data.samples[5*i+j],{study,step}=Study.read(r.recipe);
      assert.deepEqual([file.row,file.column,file.seed],[Math.floor(i/5),i%5,data.seeds[j]]);
      assert.deepEqual([r.cell,r.sample,r.round],[i+1,j+1,1]);
      assert.equal(study.config.dimension,file.row+1);
      assert.equal(study.config.b,data.axes.columns.values[file.column]);
      assert.equal(study.config.seed,file.seed);
      assert.equal(step,4);
    }
    assert.ok(saved.verify(i));assert.deepEqual(saved.queue,[0,1,2,3,4].map(j=>5*i+j));
    assert.equal(finish(saved),5);
  }
  assert.equal(saved.checks.filter(r=>r.status==='match').length,75);
  assert.deepEqual(saved.leaders('stable',true),{value:39/16384,best:[5]});
  assert.deepEqual(saved.leaders('median',true),{value:166/256,best:[2]});
  assert.deepEqual(saved.statistics(true),run.statistics());
  assert.equal(saved.distribution().bins.reduce((n,b)=>n+b,0),15);
  for(let i=0;i<saved.total;i++){
    assert.ok(saved.verify(Math.floor(i/5),i%5));
    assert.deepEqual(saved.queue,[i]);
    assert.equal(finish(saved),1);
    assert.equal(saved.checks[i].status,'match');
  }
  assert.equal(saved.export(),walk);assert.equal(s.export(),before);
});

test('反应扩散第 120 步每次单独盘点阈值格数，75 次全复算，种子 42 对齐旧版，零极差并列',()=>{
  const legacy=example('oc-scan-rd-b0.055-to-0.068-t120-seed42.json');
  const source=Scan.read(legacy),run=Scan.read(rd);
  assert.equal(source.repeats,1);assert.equal(source.total,15);
  assert.equal(source.export(),legacy);
  assert.deepEqual(run.seeds,[42,43,44,45,46]);
  const expected=[
    [16384,16384,16384],[10961,11035,11039],[5095,5596,5634],[1355,2008,2248],[245,311,428],
    [16384,16384,16384],[16384,16384,16384],[7572,7655,7737],[3932,4088,4260],[1435,1541,1648],
    [16384,16384,16384],[16384,16384,16384],[8717,8851,8986],[4225,4646,4750],[2027,2095,2388]
  ];
  assert.ok(run.verify());
  let visits=0;
  assert.equal(finish(run,(s,i)=>{
    const value=s.history.current[1].v.reduce((n,x)=>n+Number(x>=.18),0)/16384;
    assert.equal(s.t,120);assert.equal(value,run.batch[i].value);
    if(i%5===0)assert.equal(value,source.batch[i/5].value);
    visits++;
  }),75);
  assert.equal(visits,75);
  assert.equal(run.checks.filter(r=>r.status==='match').length,75);
  const cells=run.statistics(true);
  assert.deepEqual(cells.map(c=>[c.min*16384,c.median*16384,c.max*16384]),expected);
  assert.equal(cells[3].tone,'variable');
  assert.equal(cells[2].tone,'middle');
  assert.equal(cells[0].tone,'steady');
  assert.deepEqual(run.leaders('stable',true),{value:0,best:[1,6,7,11,12]});
  assert.deepEqual(run.leaders('median',true),{value:1,best:[1,6,7,11,12]});
  assert.equal(run.export(),rd);
});

test('11 个模型各跑 75 次再导入复算，同一组种子覆盖三行，独立运行不改变来源',()=>{
  const expected=['brain','rd','dla','sand','fish','birds','fire','traffic','particles','flow','random-walk'];
  const seeds=[0,4294967295,11,7,8];
  for(const id of catalog.labOrder){
    const study=new Study(id),before=study.export(),run=new Scan(study,3);
    assert.equal(run.canRepeat,expected.includes(id),id);
    if(!run.canRepeat){assert.throws(()=>run.start(seeds));continue;}
    run.start(seeds);
    assert.equal(run.rows.length,3);
    assert.equal(run.repeatedRows,false,id);
    assert.equal(run.batch.length,75);
    assert.equal(finish(run),75);
    assert.ok(run.batch.every(r=>r.status==='done'),id);
    const restored=Scan.read(run.export());
    assert.ok(restored.verify());
    assert.equal(finish(restored),75);
    assert.ok(restored.checks.every((r,j)=>r.status==='match'&&r.value===run.batch[j].value),id);
    assert.deepEqual(restored.statistics(true),run.statistics(),id);
    assert.equal(restored.export(),run.export());
    for(let i=0;i<15;i++){
      assert.deepEqual(run.samples(i).map(r=>r.seed),seeds,id);
      for(const r of run.samples(i)){
        const file=JSON.parse(r.recipe);
        assert.equal(file.config.seed,r.seed,id);
        assert.equal(r.target,run.rows[Math.floor(i/5)].t);
      }
    }
    assert.equal(study.export(),before);
  }
});

test('三种按时间分行的模型在短时刻保留重复行，不向未来取样，CSV 标记相同配方',()=>{
  for(const id of ['brain','sand','traffic'])for(const t of [1,2]){
    const run=start(id,t);
    assert.equal(run.repeatedRows,true);
    assert.deepEqual(run.rows.map(row=>row.t),t===1?[1,1,1]:[1,2,2]);
    assert.equal(run.batch.filter(r=>r.repeatOf).length,t===1?50:25);
    assert.ok(run.batch.every(r=>r.target<=t));
    run.stop();
    const restored=Scan.read(run.export());
    assert.equal(restored.csv(),run.csv());
    assert.equal(restored.repeatedRows,true);
  }
});

test('自定义种子与基准种子分开保存，按原序重跑，切回单次还原源初态和种子',()=>{
  const source=new Study('rd',{start:'center',seed:91});
  const run=new Scan(source,1),seeds=[77,6,10,31,0];
  run.start(seeds);seeds.reverse();
  const saved=Scan.read(run.export());
  assert.equal(saved.filename(),'oc-scan-rd-b0.055-to-0.068-t1-seeds-77-6-10-31-0.json');
  assert.deepEqual(saved.seeds,[77,6,10,31,0]);
  assert.equal(saved.config.start,'center');
  assert.equal(saved.config.seed,91);
  assert.ok(saved.batch.every(r=>JSON.parse(r.recipe).config.start==='scatter'));
  saved.start();
  assert.ok(saved.batch.every((r,i)=>r.repeatOf===i+1&&r.seed===saved.seeds[i%5]));
  saved.stop();saved.start(null);
  assert.ok(saved.batch.every(r=>r.seed===91&&JSON.parse(r.recipe).config.start==='center'));
  saved.stop();
  assert.equal(Scan.read(saved.export()).repeats,1);
});

test('运行中与停止后的缺测保留 null，失败不记零，半格只用有效读数，停止可重新核对',()=>{
  const run=start();
  assert.equal(run.statistics()[0].count,0);
  run.step(0);
  assert.equal(run.batch[0].step,1);
  assert.equal(run.cursor,0);
  const partial=Scan.read(run.export());
  assert.ok(!partial.running&&partial.imported);
  assert.equal(partial.verify(),false);
  for(let i=0;i<6;i++)run.step(Infinity);
  run.step(Infinity,()=>{throw Error('绘制失败');});
  run.step(Infinity);
  run.step(0);run.stop();
  const text=run.export(),data=JSON.parse(text),restored=Scan.read(text);
  assert.equal(run.study,null);
  assert.equal(data.samples[8].step,1);
  assert.ok(data.samples.filter(r=>r.status!=='done').every(r=>r.value===null));
  assert.equal(data.samples[6].status,'failed');
  assert.equal(data.samples[8].status,'cancelled');
  assert.equal(restored.statistics()[1].count,2);
  assert.equal(restored.statistics()[1].median,(data.samples[5].value+data.samples[7].value)/2);
  assert.equal(restored.statistics()[1].tone,'pending');
  assert.equal(restored.statistics()[2].median,null);
  assert.equal(restored.distribution().bins.reduce((n,b)=>n+b,0),1);
  assert.equal(restored.leaders('stable'),null);
  assert.equal(restored.verify(1,1),false);
  assert.equal(restored.verify(1),true);assert.deepEqual(restored.queue,[5,7]);
  restored.step(0);restored.stop();assert.equal(restored.study,null);
  assert.ok(restored.verify());assert.equal(finish(restored),7);
  assert.equal(restored.leaders('median',true),null);
  assert.equal(restored.export(),text);
});

test('可定位到修改的一个种子，单次及整格复算独立，判分只用本机数据，CSV 和 JSON 原样保留',()=>{
  const data=JSON.parse(walk);
  data.samples[23].value=100;
  const text=JSON.stringify(data),run=Scan.read(text),csv=run.csv();
  assert.notDeepEqual(run.leaders('stable').best,[5]);
  assert.equal(run.verify(4,3),true);assert.deepEqual(run.queue,[23]);finish(run);
  assert.equal(run.checks[23].status,'mismatch');
  assert.equal(run.statistics(true)[4].count,1);
  assert.equal(run.verify(4),true);assert.equal(finish(run),5);
  assert.equal(run.statistics(true)[4].range,39/16384);
  assert.ok(run.verify());run.step(Infinity,()=>{throw Error('模拟失败');});finish(run);
  assert.equal(run.leaders('stable',true),null);
  assert.ok(run.verify(0,0));finish(run);
  assert.deepEqual(run.leaders('stable',true).best,[5]);
  assert.equal(run.checks.filter(c=>c.status==='match').length,74);
  assert.equal(run.csv(),csv);assert.equal(run.export(),text);
  run.start(null);finish(run);
  assert.equal(run.batch.length,15);
  assert.equal(run.records.length,90);
  assert.equal(run.records.at(-1).round,2);
  assert.equal(JSON.parse(run.export()).version,1);
});

test('种子 uint32 环绕、列表去重与严格校验，拒绝错轴、调序、错种子、伪造进度或夹带统计',()=>{
  const run=start('random-walk',2,{seed:4294967294});
  assert.deepEqual(run.seeds,[4294967294,4294967295,0,1,2]);
  run.stop();const previous=run.export();
  for(const bad of [[1,2],[1,2,3,4,4],[1,2,3,4,5,6],[1,2,3,4,-1],[1,2,3,4,4294967296],
    [1,2,3,4,NaN],[1,2,3,4,.5],[1,2,3,4,'5'],[1,2,3,4,null],{},'12345']){
    assert.throws(()=>run.start(bad));assert.equal(run.export(),previous);
  }
  for(const alter of [
    d=>delete d.seeds,d=>d.seeds.pop(),d=>d.seeds.reverse(),d=>d.samples[54].seed++,
    d=>d.samples[8].row=2,d=>d.samples[68].column=0,d=>d.samples.splice(0,1),
    d=>d.samples[0].value=null,d=>d.samples[12].value='0',d=>d.samples[7].target++,
    d=>d.samples[0].step=1,d=>d.samples[0].median=0,d=>d.samples[1].recipe={},
    d=>d.metric.side='A',d=>d.config.seed++,d=>d.axes.rows[1].patch.dimension++,
    d=>d.version=1,d=>d.version=3,d=>d.kernel=2,d=>d.statistics=[]
  ]){
    const data=JSON.parse(walk);alter(data);
    assert.throws(()=>Scan.read(JSON.stringify(data)),undefined,String(alter));
  }
  const data=JSON.parse(previous);data.samples[10].step=1;
  assert.throws(()=>Scan.read(JSON.stringify(data)),/进度/);
});

test('三态元胞完整 4096 格干预只保存一次，复原的每次配方仍可单独读取',()=>{
  const events=[{at:0,state:1,cells:Array.from({length:4096},(_,i)=>i)}];
  const run=start('brain',3,{events});
  run.step(Infinity);run.stop();
  const saved=run.export();
  assert.ok(Buffer.byteLength(saved)<Scan.maxBytes);
  const read=Scan.read(saved);
  assert.deepEqual(Study.read(read.batch[74].recipe).study.config.events,events);
  assert.equal(read.export(),saved);
});

test('全图极差相等时不强行区分颜色，所有并列的最优格均保留',()=>{
  const data=JSON.parse(walk);
  for(const item of data.samples)item.value=0;
  const run=Scan.read(JSON.stringify(data));
  assert.ok(run.statistics().every(c=>c.tone==='equal'&&c.count===5&&c.median===0&&c.range===0));
  for(const mode of ['stable','median'])assert.equal(run.leaders(mode).best.length,15);
});

test('极差按最小到最大等宽三等分，边界含在两端，两批完整度互不影响',()=>{
  const data=JSON.parse(walk);
  // 极差 1、3、4、5、7，其中 3 和 5 落在分界线上。
  for(const [i,r] of data.samples.entries())r.value=i%5?0:[1,3,4,5,7][Math.floor(i/5)%5];
  const run=Scan.read(JSON.stringify(data));
  assert.deepEqual(run.statistics().slice(0,5).map(c=>c.tone),['steady','steady','middle','variable','variable']);
  assert.deepEqual(run.leaders('stable').best,[1,6,11]);
  assert.ok(run.verify(0));finish(run);
  assert.equal(run.statistics(true)[0].tone,'waiting');
  assert.equal(run.statistics(true)[1].tone,'pending');
  assert.equal(run.statistics()[0].tone,'steady');
});
