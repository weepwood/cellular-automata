'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','lab/LSystem','lab/Plots','lab/LSystemView','lab/Scan','lab/RuleAtlas','lab/Witness','mathverse/Core','mathverse/Transport','lab/Challenge'])
  require('../src/'+file);
const {Study,Scan,Challenge,lsystem:L,lsystemPlot:plot}=window.CA;
const koch=L.preset('koch');
const both=g=>new Study('l-system',L.config(g,g));
const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' ≈ '+b);

test('科赫 0–6 代的起点、终点、长度和逐符号来源都可独立核算',()=>{
  const s=new Study('l-system');
  assert.deepEqual(s.spec.limits,[6,6]);
  s.seek(6);
  let expected='F';
  for(const [t,p] of s.frames[0].entries()){
    assert.equal(p.symbols,expected);
    assert.equal(p.count,4**t);
    assert.equal(p.step,81/3**t);
    assert.equal(p.x[0],0);assert.equal(p.y[0],0);
    near(p.x.at(-1),81);near(p.y.at(-1),0);near(p.distance,81);
    near(p.maxY,t?81*Math.sqrt(3)/6:0);
    assert.equal(p.closed,false);
    const prev=s.frames[0][t-1];
    if(prev){
      let j=0;
      for(const [i,ch] of [...prev.symbols].entries()){
        for(const child of ch==='F'?'F+F--F+F':ch){
          assert.equal(p.parents[j],i);
          assert.equal(p.symbols[j++],child);
        }
      }
      assert.equal(j,p.parents.length);
    }else assert.equal(p.parents,null);
    expected=expected.replaceAll('F','F+F--F+F');
  }
  assert.equal(s.frames[0][4].symbols.length,596);
  assert.equal(s.frames[0][4].count,256);
  assert.equal(s.frames[0][4].step,1);
  assert.throws(()=>s.seek(7));
  assert.equal(s.t,6);
});

test('四套预设逐代符合独立的计数递推，预估在分配超大字符串之前停止',()=>{
  const expected={koch:[6,596,256,0],sierpinski:[7,405,243,0],dragon:[12,62,16,0],plant:[6,1551,360,8]};
  assert.deepEqual(Object.keys(L.presets),Object.keys(expected));
  for(const [key,[limit,len,count,peak]] of Object.entries(expected)){
    const g=L.preset(key),spec=L.compile(g),s=both(g);
    assert.equal(L.title(g),L.presets[key].name);
    assert.equal(spec.limit,limit);
    assert.equal(s.spec.limit,limit);
    s.seek(limit);
    const f=s.frames[0][4];
    assert.deepEqual([f.symbols.length,f.count,f.peak],[len,count,peak]);
    let branches=1,stems=0;
    for(const [n,p] of s.frames[0].entries()){
      assert.equal(p.symbols.length,spec.sizes[n]);
      assert.equal(p.depth.at(-1),0);
      assert.equal(p.count,p.ordinal.at(-1));
      assert.equal(p.count,{koch:4**n,sierpinski:3**(n+1),dragon:2**n,plant:stems}[key]);
      if(key==='sierpinski'){assert.equal(p.closed,true);near(p.distance,0);}
      if(key==='dragon'){near(p.x.at(-1),64*Math.cos(n*Math.PI/4));near(p.y.at(-1),64*Math.sin(n*Math.PI/4));}
      if(key==='plant')assert.equal(p.peak,2*n);
      stems=stems*2+branches*3;branches*=4;
    }
    if(limit<12)assert.throws(()=>L.rewrite(s.frames[0][limit].symbols,spec.map),/32768/);
  }
  assert.throws(()=>L.preset('missing'));
});

test('公理为第 0 代，字母同时替换，未定义变量原样保留，符号和规则支持常用写法',()=>{
  const g={...koch,axiom:' X G + f [−F] Z ',rules:'X -> GF； G => X\r\nF = G; f → FF'};
  const s=both(g);
  s.seek(2);
  const [start,first,second]=s.frames[0];
  assert.equal(start.symbols,'XG+f[-F]Z');
  assert.equal(first.symbols,'GFX+FF[-G]Z');
  assert.equal(second.symbols,'XGGF+GG[-X]Z');
  assert.deepEqual([...first.parents],[0,0,1,2,3,3,4,5,6,7,8]);
  assert.equal(first.count,5);
  assert.equal(second.count,5);
  assert.equal(s.spec.limit,12);
});

test('海龟嵌套分枝恢复朝向与位置，G 画线，f 空走，出栈不连线，点击只命中实线',()=>{
  const g={...koch,angle:90,step:1};
  const p=L.trace('F[+G[-f]F]F',g,0);
  assert.deepEqual(p.segments,[0,3,8,10]);
  assert.deepEqual([...p.depth],[0,0,1,1,1,2,2,2,1,1,0,0]);
  assert.deepEqual([...p.heading],[0,0,0,90,90,90,0,0,90,90,0,0]);
  const points=[[0,0],[1,0],[1,0],[1,0],[1,1],[1,1],[1,1],[2,1],[1,1],[1,2],[1,0],[2,0]];
  points.forEach(([x,y],i)=>{near(p.x[i],x);near(p.y[i],y);});
  assert.equal(p.peak,2);assert.equal(p.distance,2);
  const projection={ox:20,oy:300,scale:100};
  assert.equal(plot.hit(p,projection,120,150),8);
  assert.equal(plot.hit(p,projection,170,200),-1);
  assert.equal(plot.hit(p,projection,170,305),10);
  assert.equal(plot.hit(p,projection,20,50),-1);
  const lines=[],g2=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    lineTo:(x,y)=>lines.push([x,y])
  },{get:(obj,k)=>obj[k]??(()=>{})});
  const transform=plot.paint({w:400,h:300,g:g2},p,0);
  assert.equal(lines.length,p.count);
  assert.equal(plot.hit(p,transform,200,80),8);
  assert.equal(L.trace('X',g,0).closed,false);
});

test('第 1 代恰好 32768 个符号可用，多一个公理字母即拒绝。两侧共同上限只影响当前实验',()=>{
  const big={...koch,axiom:'F'.repeat(128),rules:'F→'+'F'.repeat(256)};
  const s=new Study('l-system',L.config(koch,big));
  assert.deepEqual(s.spec.limits,[6,1]);
  assert.equal(s.spec.limit,1);
  s.seek(1);
  assert.equal(s.frames[1][1].count,32768);
  assert.equal(s.frames[1][1].parents.at(-1),127);
  assert.throws(()=>s.seek(2));
  assert.throws(()=>both({...big,axiom:big.axiom+'F'}),/第 1 代.*32768/);
  assert.equal(both(L.preset('dragon')).spec.limit,12);
  assert.equal(new Study('l-system').spec.limit,6);
  // 不可达的巨长规则不会错误地截断实际公理。
  assert.equal(L.compile({...big,axiom:'X'}).limit,12);
});

test('坏文法和损坏配方不会替换已验证的 A/B 轨迹，回读重新校验两侧和目标代数',()=>{
  const s=new Study('l-system');
  s.seek(4);
  const saved=s.export(),{study,step}=Study.read(saved);
  study.seek(step);
  assert.deepEqual(study.frames,s.frames);
  assert.equal(study.export(),saved);
  for(const [patch,re] of [
    [{axiom:''},/不能为空/],[{axiom:']F['},/缺少/],[{axiom:'F[+F'},/未配对/],
    [{axiom:'F'.repeat(257)},/256/],[{axiom:'😀'},/无效/],[{rules:' '},/至少/],
    [{rules:'F=FF\nF=G'},/第 2 行重复/],[{rules:'GG=F'},/第 1 行/],
    [{rules:'F→[]]'},/缺少/],[{rules:'F→[\nG→]'},/未配对/],[{rules:'F→'},/不能为空/],
    [{rules:'f→<tag>'},/无效/],[{rules:'F→'+' '.repeat(2048)},/2048/],
    [{angle:-.1},/转角/],[{angle:1.001},/两位/],[{heading:361},/方向/],
    [{step:0},/步长/],[{step:NaN},/步长/],[{divisor:.5},/除数/],[{divisor:Infinity},/除数/]
  ])assert.throws(()=>L.compile({...koch,...patch}),re);
  for(const alter of [
    d=>d.step=7,d=>d.config.a=360.1,d=>d.config.b=1.005,d=>delete d.config.left,
    d=>d.config.left.angle=30,d=>d.config.right.rules='F = F[',d=>d.config.right.extra=1,
    d=>d.config.left.step='3',d=>d.config.right.rules='X='+'X'.repeat(32)
  ]){
    const d=JSON.parse(saved);alter(d);
    assert.throws(()=>Study.read(JSON.stringify(d)));
    assert.equal(s.export(),saved);
  }
});

test('地图逐格复核转角与端距，按共同代数约束第 0 代默认扫描，保留已选配方',()=>{
  const s=both(koch);
  assert.equal(new Scan(s).target,6);
  s.seek(4);
  const scan=new Scan(s);
  scan.start();while(scan.running)scan.step(Infinity);
  assert.deepEqual(scan.rows.map(r=>r.t),[2,3,4]);
  assert.deepEqual(scan.axis,[30,45,60,90,120]);
  for(const r of scan.batch){
    assert.equal(r.status,'done');
    near(r.value,81*((2+2*Math.cos(r.b*Math.PI/180))/3)**r.target);
    const {study}=Study.read(r.recipe);
    assert.equal(study.params[0],60);assert.equal(study.params[1],r.b);
    assert.equal(L.get(study.config,1).rules,koch.rules);
  }
  const json=scan.export(),copy=Scan.read(json);
  copy.verify();while(copy.running)copy.step(Infinity);
  assert.ok(copy.checks.every(r=>r.status==='match'));
  assert.equal(copy.export(),json);
  assert.equal(s.t,4);assert.equal(s.params[1],60);
});

test('第十二张卡按题目取样，五种变体逐代与几何公式相符。盲猜时只画公理，导出不含答案',()=>{
  const id='l-system-count';
  assert.equal(Challenge.cards[11].id,id);
  const seek=Study.prototype.seek;
  let seeks=0;
  Study.prototype.seek=function(...args){seeks++;return seek.apply(this,args);};
  try{
    for(const [key,n,unit,answer] of [['default',4,'段',256],['earlier',3,'段',64],['distance',4,'单位',81],['closed',2,'单位',0],['counter',2,'单位',105]]){
      const before=seeks,c=Challenge.create(id,key);
      c.frame(0);Challenge.followUpPlan(id,key);
      assert.equal(seeks,before);
      const {angle,axiom}=c.variant,multi=axiom!=='F';
      for(const t of [0,1,4,3,2,0]){
        const p=c.frame(t);
        assert.equal(p.count,(multi?3:1)*4**t);
        near(p.distance,multi&&angle===60?0:81*((2+2*Math.cos(angle*Math.PI/180))/3)**t);
        assert.equal(p.closed,multi&&angle===60);
      }
      assert.equal(c.card.unit,unit);
      assert.equal(c.revealStep(),n);
      assert.equal(c.evaluate().answerText,answer+' '+unit);
      assert.equal(c.score(answer+1).error,1);
      assert.throws(()=>c.score(.01));
      const {study,step}=Study.read(c.recipe);
      assert.equal(step,n);
      study.seek(step);
      assert.deepEqual(study.frames[1][step],c.frame(n));
      assert.equal(study.params[0],60);
      if(key==='counter')assert.equal(study.frames[0][step].closed,true);
      const text=Challenge.serialize({cardId:id,variantKey:key,senderGuess:answer,followUp:true});
      assert.doesNotMatch(text,/answer|recipe|result|explain|symbols/);
      assert.equal(Challenge.read(text).variantKey,key);
    }
  }finally{Study.prototype.seek=seek;}
});
