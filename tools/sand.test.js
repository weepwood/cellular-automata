'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','fields/History','fields/Sand','lab/Readouts'])require('../src/'+file);
const {Study}=window.CA;

// 独立数格内存量、倾倒次数与四条边的外向份额。角落有两个外向邻居。
function audit(study,side){
  const {t,spec,config}=study,n=spec.size;
  const f=study.history.current[side],point=study.frames[side][t];
  let grains=0,out=0,topples=0,busy=0;
  for(let i=0;i<f.h.length;i++){
    grains+=f.h[i];topples+=f.activity[i];
    if(f.activity[i])busy++;
  }
  for(let i=0;i<n;i++){
    out+=f.activity[i]+f.activity[n*(n-1)+i]+f.activity[i*n]+f.activity[i*n+n-1];
  }
  const added=config.events.filter(e=>e.at<t).length;
  const now=config.events.filter(e=>e.at===t-1).length;
  assert.equal(point.initial+added,grains+point.lost);
  assert.equal(point.initial+point.added,point.total+point.lost);
  assert.equal(point.added,added);
  assert.equal(point.stepAdded,now);
  assert.equal(point.total,grains);
  assert.equal(point.stepLost,config.closed?0:out);
  assert.equal(point.value,topples);
  assert.equal(point.busy,busy);
  assert.equal(point.lost,(study.frames[side][t-1]?.lost??0)+point.stepLost);
  const ledger=window.CA.readouts.sand(study,side),row=ledger.rows[t];
  assert.ok(ledger.balanced);
  assert.deepEqual([row.step,row.stepAdded,row.stepLost,row.total,row.added,row.lost],
    [t,now,config.closed?0:out,grains,added,point.lost]);
  assert.equal(row.opening+row.stepAdded,row.total+row.stepLost);
  assert.equal(row.difference,0);
  assert.equal(row.residual,0);
  assert.deepEqual(point,spec.measure(f));
}

for(const start of ['flat','empty','rough'])for(const closed of [false,true]){
  test('沙堆全程守恒与回看 · '+start+' · '+(closed?'封闭':'开放'),()=>{
    const events=[{at:0,x:0,y:0},{at:0,x:0,y:0},{at:15,x:100,y:100},{at:16,x:80,y:40},
      {at:100,x:50,y:50},{at:359,x:0,y:100}];
    const s=new Study('sand',{start,closed,events,b:42});
    if(start!=='rough')assert.equal(s.frames[0][0].initial,start==='flat'?44402:24000);
    for(let t=0;t<=s.spec.limit;t++){
      s.seek(t);
      audit(s,0);audit(s,1);
    }
    const rows=structuredClone(s.frames);
    assert.equal(rows[1][360].lost>0,!closed);
    const peaks=rows.map(s.spec.peaks);
    // 逐次切换前后检查点，含起点、同一步多粒、最后一步投入、部分预算重算。
    for(const t of [0,1,15,16,17,353,47,249,23,100,101,359,360]){
      while(!s.seek(t,0)){
        for(const side of [0,1])assert.deepEqual(s.frames[side][s.t],rows[side][s.t]);
      }
      for(const side of [0,1]){
        audit(s,side);
        assert.deepEqual(s.frames[side][t],rows[side][t]);
      }
      assert.deepEqual(s.frames.map(s.spec.peaks),peaks);
    }
    const {study:copy,step}=Study.read(s.export());
    copy.seek(step);
    assert.deepEqual(copy.frames,rows);
    assert.deepEqual(copy.history.current,s.history.current);
  });
}

test('边角的越界份额分别流失或留在原格，不环绕到对边',()=>{
  for(const closed of [false,true]){
    const s=new Study('sand',{closed}),f=s.history.current[0];
    f.h.fill(0);f.h[0]=3;f.initial=f.total=3;
    const next=s.spec.next(f,0,s.config,1,0,[{x:0,y:0}]);
    assert.deepEqual([next.h[0],next.h[1],next.h[101],next.h[100],next.h[10100]],[closed?2:0,1,1,0,0]);
    assert.deepEqual([next.initial,next.added,next.total,next.lost,next.stepLost],[3,1,closed?4:2,closed?0:2,closed?0:2]);
    assert.equal(next.topples,1);
    assert.equal(next.busy,1);
  }
});

test('雪崩标记取已计算的代表峰，次数与流失量分开，平峰取最早一步',()=>{
  const s=new Study('sand');
  const {peaks}=s.spec;
  assert.deepEqual(s.frames.map(peaks),[[],[]]);
  s.seek(120);
  assert.deepEqual(s.frames.map(peaks),[[50,111],[16,77]]);
  assert.equal(s.frames[0].findIndex(f=>f.stepLost),52);
  assert.equal(s.frames[1].findIndex(f=>f.stepLost),9);
  s.seek(50);
  assert.equal(s.frames[0][50].value,82678);
  assert.equal(s.frames[0][50].stepLost,0);
  s.seek(16);
  assert.equal(s.frames[1][16].value,75213);
  assert.equal(s.frames[1][16].stepLost,79);
  const sample=Array.from({length:361},()=>({value:0}));
  for(const [t,value] of [[1,23999],[8,24000],[9,24000],[70,27000],[72,28000],
    [150,24000],[210,24000],[280,24000],[360,24000]])sample[t].value=value;
  assert.deepEqual(peaks(sample),[8,72,150,210,280]);
});

test('旧沙堆配方按开放边界复现，仅沙堆接受可选的布尔边界字段',()=>{
  const legacy=JSON.stringify({format:'oc-experiment',version:1,kernel:1,model:'sand',step:8,
    config:{b:42,a:0,start:'flat',seed:42,events:[]}});
  const {study:s,step}=Study.read(legacy);
  s.seek(step);
  assert.equal(s.frames[1][8].lost,4757);
  assert.equal(s.export(),legacy);
  for(const closed of [0,1,null,'false',{},[]])assert.throws(()=>Study.read(legacy.replace('"b":42','"b":42,"closed":'+JSON.stringify(closed))));
  assert.throws(()=>s.change({other:true}));
  assert.throws(()=>new Study('eca',{closed:true}));
  assert.throws(()=>Study.read(legacy.replace('"seed":42,','')));
});
