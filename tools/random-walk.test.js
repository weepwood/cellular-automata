'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','lab/RandomWalk','lab/Scan','lab/Plots','lab/WalkView'])
  require('../src/'+file);
const {Study,Scan,randomWalk:walk,walkPlot}=window.CA;
const id='random-walk';

// 独立穷举。逐个方向走，不使用模型的闭路公式或伪随机数。
function enumerate(d,steps){
  const rows=Array.from({length:steps+1},()=>({total:0,home:0,first:0,returned:0}));
  const pos=[0,0,0];
  function visit(t,seen){
    const row=rows[t],home=pos.every(x=>x===0);
    row.total++;
    if(home)row.home++;
    if(t&&home&&!seen)row.first++;
    if(seen||t&&home)row.returned++;
    if(t===steps)return;
    for(let i=0;i<d;i++)for(const dx of [-1,1]){
      pos[i]+=dx;visit(t+1,seen||t>0&&home);pos[i]-=dx;
    }
  }
  visit(0,false);
  return rows;
}

test('16 条四步路径逐条核对，6 条在家，2 条首次回家，10 条回过家',()=>{
  const paths=walk.fourSteps();
  assert.equal(new Set(paths.map(p=>p.path)).size,16);
  for(const {path,positions,x,first} of paths){
    assert.match(path,/^[←→]{4}$/);
    const steps=[0];
    for(const dir of path)steps.push(steps.at(-1)+(dir==='←'?-1:1));
    assert.deepEqual(positions,steps);
    assert.equal(x,steps[4]);
    assert.equal(first,steps.indexOf(0,1)===-1?null:steps.indexOf(0,1));
  }
  assert.equal(paths.filter(p=>p.x===0).length,6);
  assert.deepEqual(paths.filter(p=>p.first===4).map(p=>p.path),['←←→→','→→←←']);
  assert.equal(paths.filter(p=>p.first!==null).length,10);
  assert.deepEqual(walk.exact(1,4),{total:16n,home:6n,first:2n,returned:10n,pHome:.375,pFirst:.125,pReturned:.625});
});

test('三种维度的短路径与逐方向穷举完全相同，至 256 步检查奇偶性、概率和累计递推',()=>{
  for(const d of [1,2,3]){
    const base=BigInt(2*d);
    const rows=enumerate(d,[0,14,8,7][d]);
    for(let t=0;t<=walk.limit;t++){
      const row=walk.exact(d,t);
      if(rows[t])for(const [key,value] of Object.entries(rows[t]))
        assert.equal(row[key],BigInt(value),d+'D t='+t+' '+key);
      assert.equal(row.total,base**BigInt(t));
      assert.ok(row.first>=0n&&row.home>=row.first&&row.returned>=row.first&&row.total>=row.returned);
      if(d===1&&t>0)assert.equal(row.home,row.first*BigInt(t-1));
      if(d===2)assert.equal(row.home,walk.exact(1,t).home**2n);
      if(t%2)assert.equal(row.home+row.first,0n);
      if(t)assert.equal(row.returned,walk.exact(d,t-1).returned*base+row.first);
      for(const p of [row.pHome,row.pFirst,row.pReturned])assert.ok(p>=0&&p<=1);
      assert.equal(row,walk.exact(d,t));assert.ok(Object.isFrozen(row));
    }
    assert.equal(walk.percent(walk.exact(d,256).pReturned),['','95.02%','62.78%','32.26%'][d]);
  }
  assert.equal(walk.percent(1/32768),'<0.01%');
  assert.equal(walk.percent(0),'0.00%');
});

test('增样本保留第一条轨迹，整数坐标逐步只动一个轴，回看和分帧续算可逐点复现',()=>{
  for(const dimension of [1,2,3]){
    const s=new Study(id,{b:113,seed:4294967295,dimension});
    const single=s.change({b:1}),large=s.change({b:114});
    s.seek(86);const saved=s.export();s.seek(0);
    while(!s.seek(256,0))assert.ok(s.t<256);
    single.seek(256);large.seek(256);
    assert.deepEqual(s.frames[0],single.frames[1]);
    assert.deepEqual(s.frames[0],large.frames[0]);
    const {study,step}=Study.read(saved);
    assert.equal(step,86);study.seek(step);study.seek(256);
    assert.deepEqual(study.frames,s.frames);
    const [a,b]=s.frames;
    let first=null;
    for(let t=0;t<=256;t++){
      const pos=f=>[f.x,f.y,f.z];
      if(t)assert.equal(pos(a[t]).reduce((n,x,i)=>n+Math.abs(x-pos(a[t-1])[i]),0),1);
      assert.ok(pos(a[t]).slice(dimension).every(x=>x===0));
      if(t&&pos(a[t]).every(x=>x===0))first??=t;
      assert.equal(a[t].first,first);
      assert.deepEqual(pos(b[t]),pos(a[t]));
      assert.equal(b[t].first,first);
      for(const key of ['home','fresh','returned']){
        assert.ok([0,1].includes(large.frames[1][t][key]-b[t][key]));
        if(t%2&&key!=='returned')assert.equal(b[t][key],0);
      }
      assert.equal(b[t].returned,(b[t-1]?.returned??0)+b[t].fresh);
      assert.equal(b[t].value,b[t].returned/113);
    }
    s.seek(86);assert.equal(s.export(),saved);
  }
});

test('固定种子的最大批量回归，统计频率接近精确值且保留 257 个轻量帧',()=>{
  for(const dimension of [1,2,3]){
    const s=new Study(id,{seed:1234,b:walk.maxSamples,dimension});
    s.seek(256);
    const frames=s.frames[1];
    assert.equal(frames.length,257);
    assert.equal(frames[256].returned,[0,31170,20513,10556][dimension]);
    for(const [t,f] of frames.entries()){
      assert.ok(Object.values(f).every(v=>v===null||Number.isFinite(v)));
      const row=walk.exact(dimension,t);
      for(const [n,p] of [[f.fresh,row.pFirst],[f.home,row.pHome],[f.returned,row.pReturned]])
        assert.ok(Math.abs(n/walk.maxSamples-p)<.015);
    }
  }
});

test('参数边界与坏配方拒绝，种子 0、零步和一条样本合法',()=>{
  const s=new Study(id,{seed:0,b:1,dimension:1});
  const src=s.export();
  assert.equal(Study.read(src).step,0);
  for(const [k,values] of Object.entries({seed:[-1,2**32,4.5],dimension:[0,4,1.5],b:[0,32769,1.000000001]})){
    for(const v of [...values,'1',null,undefined]){
      const f=JSON.parse(src);f.config[k]=v;
      assert.throws(()=>Study.read(JSON.stringify(f)));
    }
  }
  for(const t of [-1,1.5,257,'1',null])assert.throws(()=>walk.exact(1,t));
  for(const d of [0,1.5,4,null])assert.throws(()=>walk.exact(d,4));
  assert.throws(()=>s.change({a:2}));
  assert.throws(()=>s.change({events:[]}));
  assert.equal(s.export(),src);
});

test('随机游走参数地图只变维度和样本量，核对 15 个累计频率',()=>{
  const source=new Study(id,{seed:0});source.seek(32);
  const run=new Scan(source);run.start();
  while(run.running)run.step(Infinity);
  assert.deepEqual(run.axis,[64,256,1024,4096,16384]);
  assert.deepEqual(run.rows.map(r=>r.label),['1D','2D','3D']);
  for(const [i,r] of run.batch.entries()){
    assert.equal(r.seed,0);
    assert.equal(r.metric,'累计回返频率');
    const s=new Study(id,{dimension:Math.floor(i/5)+1,b:run.axis[i%5],seed:0});
    s.seek(32);assert.equal(r.value,s.frames[1][32].returned/s.config.b);
  }
  const restored=Scan.read(run.export());
  restored.verify();while(restored.running)restored.step(Infinity);
  assert.ok(restored.checks.every(c=>c.status==='match'));
});

test('画布终点、切换指标、地图缩略图与回看只使用当前步以前的数据',()=>{
  const ops=[];
  const g=new Proxy({},{get:(obj,k)=>obj[k]??((...args)=>{
    for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v));
    ops.push([k,...args]);
  })});
  for(const dimension of [1,2,3]){
    const s=new Study(id,{dimension,b:64}),short=s.change({});s.seek(256);
    for(const [w,h] of [[75,50],[238,84],[305,156],[540,300]]){
      const draw=(study,i,event)=>{
        ops.length=0;
        const title=walkPlot.draw({g,w,h},study,i,event);
        assert.ok(ops.length>0&&title&&!title.includes('NaN'));
        return [title,ops.slice()];
      };
      for(const t of [0,1,4,256]){
        s.seek(t);
        for(const [i,event] of [[0],[1,'first'],[1,'home'],[1,'ever']]){
          const actual=draw(s,i,event);
          if(t===4){short.seek(t);assert.deepEqual(actual,draw(short,i,event));}
        }
      }
    }
  }
});

test('压入一个整数的三轴坐标与原分轴算法逐步一致，包括首返、零种子和回看',()=>{
  function mix(x){
    x=Math.imul(x^(x>>>16),0x21f0aaad);
    x=Math.imul(x^(x>>>15),0x735a2d97);
    return (x^(x>>>15))>>>0;
  }
  assert.ok(walk.limit<=256,'提高时限前须重新核对坐标位宽');
  for(const d of [1,2,3])for(const seed of [0,1234,4294967295]){
    const samples=137,s=new Study(id,{dimension:d,b:samples,seed});
    const paths=Array.from({length:samples},(_,i)=>({state:mix(seed^mix(i)),xyz:[0,0,0],first:null}));
    const choices=2*d,top=2**32-2**32%choices;
    s.seek(256);s.seek(37);s.seek(256);
    let returned=0;
    for(let t=1;t<=256;t++){
      let home=0,fresh=0;
      for(const p of paths){
        let word;
        do{p.state=(p.state+0x9e3779b9)>>>0;word=mix(p.state);}while(word>=top);
        const dir=word%choices;
        p.xyz[Math.floor(dir/2)]+=dir%2?1:-1;
        if(p.xyz.some(n=>n!==0))continue;
        home++;
        if(p.first===null){fresh++;p.first=t;returned++;}
      }
      const [x,y,z]=paths[0].xyz;
      assert.deepEqual(s.frames[1][t],{x,y,z,first:paths[0].first,home,fresh,returned,value:returned/samples});
    }
  }
});
