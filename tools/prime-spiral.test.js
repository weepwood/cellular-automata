'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','lab/PrimeSpiral','lab/Plots','lab/PrimeSpiralView',
  'lab/Scan','lab/RuleAtlas','lab/Witness','mathverse/Core','mathverse/Transport','lab/Challenge'])require('../src/'+file);
const {Study,Scan,Challenge,primeSpiral:S,spiralPlot:plot,plots}=window.CA;

// 独立的两份参照。直接按右、上、左、下走 1、1、2、2、3、3… 步，不使用圈数公式。
function* walk(upper){
  let x=0,y=0,k=1;
  yield {x,y,k};
  for(let length=1;k<upper;length++){
    const sign=length%2?1:-1;
    for(let i=0;i<length&&k<upper;i++){x+=sign;yield {x,y,k:++k};}
    for(let i=0;i<length&&k<upper;i++){y+=sign;yield {x,y,k:++k};}
  }
}
function trial(k){
  if(k<2)return false;
  for(let d=2;d*d<=k;d++)if(k%d===0)return false;
  return true;
}
const study=patch=>new Study('prime-spiral',patch);

test('逐格走完 257 × 257，独立试除对照筛、前缀计数、坐标与逆变换',()=>{
  assert.equal(S.max,66049);
  assert.equal(S.count(0),0);
  let total=0;
  for(const {x,y,k} of walk(S.max)){
    const expected=trial(k);
    total+=Number(expected);
    assert.deepEqual(S.point(k),{x,y},'整数 '+k);
    assert.equal(S.number(x,y),k);
    assert.equal(S.layer(k),Math.max(Math.abs(x),Math.abs(y)));
    assert.equal(S.isPrime(k),expected,'整数 '+k);
    assert.equal(S.count(k),total);
  }
  assert.deepEqual([1,2,9,100,121,10000,S.max].map(S.count),[0,1,4,25,30,1229,6595]);
  assert.deepEqual(S.point(10000),{x:-49,y:50});
});

test('1 的正因子只有 1，质数只有两因子，平方根不重复，分解的乘积等于原数',()=>{
  assert.deepEqual(S.factors(1),{divisors:[1],parts:[]});
  assert.deepEqual(S.factors(97),{divisors:[1,97],parts:[97]});
  assert.deepEqual(S.factors(1681),{divisors:[1,41,1681],parts:[41,41]});
  for(let k=1;k<=10000;k++){
    const {parts,divisors}=S.factors(k);
    assert.ok(parts.every(trial));
    assert.equal(parts.reduce((p,n)=>p*n,1),k);
    assert.ok(divisors.every((d,i)=>k%d===0&&(!i||divisors[i-1]<d)));
    assert.equal(divisors.length===2,trial(k));
  }
});

test('同种子不依赖操作历史，非整圈与边界种子也保持无放回等量取点',()=>{
  for(const n of [1,2,25,26,100,9999,10000,S.max]){
    for(const seed of [0,42,4294967295]){
      const mask=S.sample(n,seed);
      assert.equal(mask.length,n+1);
      assert.equal(mask[0],0);
      assert.ok(mask.every(bit=>bit===0||bit===1));
      assert.equal(mask.reduce((a,b)=>a+b),S.count(n));
      if(n>=25)assert.notDeepEqual(mask,S.sample(n,(seed+1)>>>0));
      S.sample(n-1,seed);
      assert.deepEqual(mask,S.sample(n,seed));
    }
  }
});

test('逐圈同步展开，余 0 从第一个正倍数算，末圈截断，回看不污染重播',()=>{
  for(const [upper,b,residue] of [[1,2,0],[2,60,59],[100,6,1],[100,6,5],[121,6,0],[10000,10,7],[66049,60,59]]){
    const s=study({upper,b,residue,mode:'residue'});
    s.seek(s.spec.limit);
    assert.equal(s.frames[0][s.t].n,upper);
    let count=0,value=0,total=0,k=1;
    for(let t=0;t<=s.t;t++){
      const n=Math.min(upper,(2*t+1)**2);
      for(;k<=n;k++){
        total+=trial(k);
        if(k%b===residue){count++;value+=trial(k);}
      }
      assert.deepEqual(s.frames[0][t],{n,count:total,value:total});
      assert.deepEqual(s.frames[1][t],{n,count,value});
    }
    const saved=s.export();
    s.seek(0);s.seek(s.spec.limit);
    assert.equal(s.export(),saved);
    const {study:copy,step}=Study.read(saved);
    copy.seek(step);assert.deepEqual(copy.frames,s.frames);
  }
  const pair=study();pair.seek(50);
  assert.deepEqual(pair.frames[0],pair.frames[1]);
});

test('偏心斜线按独立坐标方程筛取，分母排除最外圈未填格',()=>{
  for(const n of [1,2,9,100,121,10000]){
    const grid=[...walk(n)];
    for(const focus of [1,Math.ceil(n/2),n])for(const slope of [-1,1]){
      const {x,y}=grid[focus-1],intercept=y-slope*x;
      const values=grid.filter(p=>p.y===slope*p.x+intercept).sort((a,b)=>a.x-b.x).map(p=>p.k);
      assert.deepEqual(S.diagonal(n,focus,slope===1?'rise':'fall'),{slope,intercept,values});
    }
  }
  assert.deepEqual(S.diagonal(121,1,'rise').values.filter(trial),[73,43,7,3,13,31]);
  assert.deepEqual(S.diagonal(121,1,'fall').values.filter(trial),[101,37,17,5]);
});

test('实际画布填色和点击坐标逐格核对至 10,000，1 不亮，未填格不可选',()=>{
  const n=10000,config=study().config;
  for(const side of [0,1]){
    const mask=S.sample(n,42),drawn=new Set();
    const g={save(){},restore(){},strokeRect(){},fillRect(x,y,w,h){
      if(this.fillStyle===plots.inks[side])drawn.add([Math.round(x+w/2),Math.round(y+h/2)].join(','));
    }};
    const p=plot.paint({g,w:1026,h:1026},n,config,side);
    assert.equal(drawn.size,1229);
    for(const {x,y,k} of walk(n)){
      const u=513+10*x,v=513-10*y;
      assert.equal(drawn.has([u,v].join(',')),side?!!mask[k]:trial(k),'格 '+k);
      assert.equal(p.pick(u,v),k);
    }
    assert.equal(p.pick(1013,1013),null);
    assert.equal(p.pick(0,0),null);
  }
});

test('横竖视区缩放、平移后的双向投影对每一个格心和格内偏移都一致',()=>{
  for(const [w,h,zoom,x,y] of [[319,253,1,0,0],[517,286,3.7,8.5,-12.3],[288,720,96,-48,42]]){
    const p=plot.projection(w,h,10000,{x,y,zoom});
    for(const cell of walk(10000)){
      const [u,v]=p.screen(cell.x,cell.y);
      assert.equal(p.pick(u+.49*p.cell,v-.49*p.cell),cell.k);
    }
  }
});

test('参数地图 3 × 5 各格按试除复核，中心单格、未完成快照和最大范围都能导入',()=>{
  for(const upper of [1,100,66049]){
    const s=study({upper,b:60,residue:59,focus:upper,line:'fall'}),before=s.export();
    const run=new Scan(s);
    assert.equal(run.canRepeat,false);
    run.start();
    assert.equal(Scan.read(run.export()).export(),run.export());
    while(run.running)run.step(Infinity);
    assert.equal(run.batch.length,15);
    for(const [i,r] of run.batch.entries()){
      const {study:copy,step}=Study.read(r.recipe),c=copy.config;
      assert.equal(c.mode,'residue');
      assert.equal(c.b,[3,4,6,8,12][i%5]);
      assert.equal(c.residue,Math.floor(i/5));
      assert.equal(step,S.layer(upper));
      let hits=0;
      for(let k=1;k<=upper;k++)if(k%c.b===c.residue&&trial(k))hits++;
      assert.equal(r.value,hits);
    }
    const restored=Scan.read(run.export());
    restored.verify();while(restored.running)restored.step(Infinity);
    assert.ok(restored.checks.every(r=>r.status==='match'));
    assert.equal(s.export(),before);
  }
});

test('拒绝越界上限、选格、种子、模数、余数、非整数和超过实际圈数的配方',()=>{
  for(const patch of [{upper:0},{upper:66050},{upper:10.5},{focus:0},{upper:1,focus:2},{focus:'1'},
    {seed:-1},{seed:4294967296},{seed:0.1},{b:1},{b:61},{b:3,residue:3},{residue:-1},{residue:1.2},
    {mode:'all'},{line:'left'},{extra:1}])assert.throws(()=>study(patch));
  const data=JSON.parse(study({upper:100}).export());
  assert.throws(()=>Study.read(JSON.stringify({...data,step:6})));
  delete data.config.seed;
  assert.throws(()=>Study.read(JSON.stringify(data)));
});

test('欧拉多项式从 n = 0 枚举到上限，第一个合数出现在 n = 40',()=>{
  const terms=S.terms(S.max);
  assert.equal(terms.length,257);
  assert.equal(terms.at(-1),65833);
  assert.equal(terms.findIndex(k=>!trial(k)),40);
  assert.deepEqual(S.terms(40),[]);
  assert.deepEqual(S.terms(41),[41]);
  assert.equal(S.euler(39),1601);
  assert.equal(S.euler(40),41*41);
});

test('第十三张卡六组条件逐圈独立验算，按实际圈数复现，预测与接力范围相同',()=>{
  for(const [variantKey,upper,max,answer,line] of [
    ['default',100,100,25,'off'],['square',121,121,30,'off'],['rise',121,11,6,'rise'],
    ['fall',121,11,4,'fall'],['euler',1601,40,40,'euler'],['counter',1681,41,40,'euler']]){
    const cardId='prime-count',q=Challenge.create(cardId,variantKey);
    const grid=[...walk(upper)];
    assert.equal(q.horizon,upper<=121?5:20);
    assert.equal(q.card.max,max);
    for(let t=0;t<=q.horizon;t++){
      const n=Math.min(upper,(2*t+1)**2);
      let list=grid.slice(0,n);
      if(line==='euler')list=Array.from({length:max},(_,j)=>j*(j+1)+41).filter(k=>k<=n);
      else list=list.filter(p=>line==='off'||p.y===(line==='rise'?p.x:-p.x)).map(p=>p.k);
      const frame=q.frame(t);
      assert.equal(frame.n,n);
      assert.equal(frame.total,list.length);
      assert.equal(frame.count,list.filter(trial).length);
    }
    assert.equal(q.revealStep(),q.horizon);
    assert.equal(q.score(answer).error,0);
    assert.equal(q.score(0).error,-answer);
    const {study:s,step}=Study.read(q.recipe);
    assert.equal(s.config.upper,upper);assert.equal(s.config.line,line);
    assert.equal(s.config.focus,line==='euler'?upper:1);
    s.seek(step);assert.equal(s.frames[0][step].n,upper);
    const pair={cardId,variantKey,senderGuess:max,note:'再猜一次',followUp:true};
    const text=Challenge.serialize(pair);
    assert.deepEqual(Challenge.read(text),pair);
    assert.doesNotMatch(text,/answer|explain|recipe|summary|result/);
    for(const n of [-1,.5,max+1]){
      assert.throws(()=>q.score(n));
      assert.throws(()=>Challenge.serialize({...pair,senderGuess:n}));
      assert.throws(()=>Challenge.read(JSON.stringify({...JSON.parse(text),guess:n})));
    }
  }
  assert.match(Challenge.followUp('prime-count','euler').evaluate().explain,/1681 = 41 × 41/);
});

test('延迟填表的随机点与完整 Fisher–Yates 初始排列一致，整圈双侧逐行核对绘图指令',()=>{
  function reference(n,seed){
    const order=Array.from({length:n},(_,i)=>i+1),mask=new Uint8Array(n+1);
    let remaining=S.count(n);
    for(let left=n;remaining>0;left--,remaining--){
      let a;
      do{
        a=seed=(seed+0x9e3779b9)>>>0;
        a=Math.imul(a^(a>>>16),0x21f0aaad);
        a=Math.imul(a^(a>>>15),0x735a2d97);
        a=(a^(a>>>15))>>>0;
      }while(a>=Math.floor(4294967296/left)*left);
      const j=a%left;
      mask[order[j]]=1;
      order[j]=order[left-1];
    }
    return mask;
  }
  for(const n of [1,9,51,10000,66048,66049])for(const seed of [0,42,4294967295])
    assert.deepEqual(S.sample(n,seed),reference(n,seed));
  const n=66049,c=study({upper:n}).config,mask=reference(n,c.seed);
  for(const view of [{x:0,y:0,zoom:1},{x:-40.5,y:20.25,zoom:3.25}])for(const side of [0,1]){
    const w=640,h=448,rects=[];
    const g={save(){},restore(){},strokeRect(){},fillRect(...args){
      if(this.fillStyle===plots.inks[side])rects.push(args);
    }};
    const {cell:d,x0,y0,r}=plot.paint({g,w,h},n,c,side,view);
    const size=Math.max(.85,d*(d<3?.86:.73));
    const minX=Math.max(-r,Math.floor(-x0/d)),maxX=Math.min(r,Math.ceil((w-x0)/d));
    const minY=Math.max(-r,Math.floor((y0-h)/d)),maxY=Math.min(r,Math.ceil(y0/d));
    let i=0;
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const k=S.number(x,y);
      if(side?mask[k]:trial(k))assert.deepEqual(rects[i++],[x0+x*d-size/2,y0-y*d-size/2,size,size]);
    }
    assert.equal(rects.length,i);
  }
});
