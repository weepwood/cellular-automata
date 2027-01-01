'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','mathverse/Core','lab/Network','lab/NetworkView','lab/Scan','lab/RuleAtlas',
  'lab/Witness','mathverse/Transport','lab/Challenge'])require('../src/'+file);
const {network:G,Study,Scan,Challenge}=window.CA;
const model='network-bridge',study=patch=>new Study(model,patch);
function change(s,type,args={},side=1){
  const next=G.append(s,{side,type,...args});
  next.seek(next.spec.limit);return next;
}
const read=(s,i=1)=>s.frames[i][s.t];

// 独立复算。逐边忽略后直接遍历边表，计算分量。用 Floyd–Warshall 核对 BFS 距离。
function count(g,skip=-1){
  const unseen=new Set(g.nodes.map(p=>p.id));let total=0;
  for(const u of unseen){
    total++;const stack=[u];unseen.delete(u);
    while(stack.length){
      const x=stack.pop();
      for(let i=0;i<g.edges.length;i++){
        if(i===skip)continue;
        const [a,b]=g.edges[i],v=a===x?b:b===x?a:null;
        if(unseen.delete(v))stack.push(v);
      }
    }
  }
  return total;
}
function verify(g){
  const f=G.analyze(g),components=count(g);
  const bridges=g.edges.filter((e,i)=>count(g,i)>components);
  assert.equal(f.components,components);
  assert.deepEqual(f.bridges,bridges);
  const ids=g.nodes.map(p=>p.id),d={};
  assert.deepEqual(f.groups.flat().sort((a,b)=>a-b),ids);
  for(const u of ids){
    d[u]={};
    for(const v of ids)d[u][v]=u===v?0:Infinity;
    assert.equal(f.degree[u],g.edges.filter(e=>e.includes(u)).length);
  }
  for(const [u,v] of g.edges)d[u][v]=d[v][u]=1;
  for(const w of ids)for(const u of ids)for(const v of ids)d[u][v]=Math.min(d[u][v],d[u][w]+d[w][v]);
  let sum=0,reachable=0,unreachable=0;
  for(const u of ids)for(const v of ids)if(u<v){
    assert.equal(f.group[u]===f.group[v],Number.isFinite(d[u][v]));
    if(d[u][v]===Infinity)unreachable++;
    else{reachable++;sum+=d[u][v];}
  }
  assert.equal(f.sum,sum);assert.equal(f.reachable,reachable);assert.equal(f.unreachable,unreachable);
  assert.equal(f.mean,reachable?sum/reachable:null);
  const shortest=d[g.from]?.[g.to];
  if(Number.isFinite(shortest)){
    assert.equal(f.distance,shortest);
    assert.equal(f.path.length,shortest+1);
    assert.equal(f.path[0],g.from);assert.equal(f.path.at(-1),g.to);
    for(let i=1;i<f.path.length;i++)assert.equal(d[f.path[i-1]][f.path[i]],1);
  }else{assert.equal(f.distance,null);assert.deepEqual(f.path,[]);}
}

test('六点环删一条边仍然连通，再删一条分成两组，撤回后逐项恢复',()=>{
  const a=study(),b=change(a,'cut',{u:2,v:1}),c=change(b,'cut',{u:4,v:5});
  for(const [s,value,components,reachable,unreachable,sum,distance] of [
    [a,0,1,15,0,27,2],[b,5,1,15,0,35,4],[c,4,2,6,9,8,null]]){
    const f=read(s);
    assert.deepEqual([f.value,f.components,f.reachable,f.unreachable,f.sum,f.distance],
      [value,components,reachable,unreachable,sum,distance]);
    assert.deepEqual(read(s,0),read(a,0));
    verify(f.graph);
  }
  assert.deepEqual(read(c).groups,[[1,5,6],[2,3,4]]);
  assert.deepEqual(read(b).path,[1,6,5,4,3]);
  c.seek(1);assert.deepEqual(read(c),read(b));
  c.seek(0);assert.deepEqual(read(c),read(a));
  for(const [u,v] of read(a).graph.edges){
    const once=change(a,'cut',{u,v});
    assert.equal(read(once).components,1);
    for(const [u,v] of read(once).graph.edges)assert.equal(read(change(once,'cut',{u,v})).components,2);
  }
});

test('穷举六个带编号节点的全部 32,768 张无向简单图，桥、分量、度数、点对与最短路独立复算',()=>{
  const base=G.preset(0),edges=[];
  for(let i=1;i<=6;i++)for(let j=i+1;j<=6;j++)edges.push([i,j]);
  for(let mask=0;mask<1<<edges.length;mask++)
    verify({...base,edges:edges.filter((_,i)=>mask&(1<<i))});
});

test('九种预设的结构和随机复现性，邮局图与展馆共用源数据',()=>{
  for(const [type,[n,m]] of [[6,6],[6,5],[9,12],[12,27],[10,12],[24,30],[6,7],[6,8],[6,5]].entries()){
    const g=G.preset(type);
    assert.equal(g.nodes.length,n);assert.equal(g.edges.length,m);
    assert.equal(new Set(g.edges.map(String)).size,m);
    assert.ok(g.edges.every(([u,v])=>u<v&&u>=1&&v<=n));
    assert.deepEqual(g,G.preset(type));verify(g);
    if(type===3||type===4){
      assert.notDeepEqual(g.edges,G.preset(type,43).edges);
      for(const seed of [0,1,17,4294967295])verify(G.preset(type,seed));
    }
  }
  const post=G.preset(5);
  for(const [u,v] of window.MV.postGraph().links)assert.ok(G.linked(post,u+1,v+1));
  assert.equal(G.analyze(post).distance,4);
});

test('不同画布尺寸下九套预设的节点和边都可点选，邮局短边中点不会误删节点',()=>{
  for(const [w,h] of [[280,188],[290,245],[305,204],[370,245],[390,270],[680,400]]){
    for(const type of G.names.keys()){
      const g=G.preset(type),p=window.CA.networkPlot.projection(w,h,g);
      for(const {id,x,y} of g.nodes){
        assert.deepEqual(p.hit(...p.points[id]),{id});
        assert.deepEqual(p.at(...p.points[id]),{x,y});
      }
      for(const [u,v] of g.edges){
        const at=t=>p.hit(...p.points[u].map((x,i)=>x*t+p.points[v][i]*(1-t)));
        const matches=t=>{
          const hit=at(t);
          return hit?.u&&G.key(hit.u,hit.v)===G.key(u,v);
        };
        // 有些长边在中点交叉，沿边挪开一点即可单独选中。
        assert.ok([.5,.4,.6,.3,.7].some(matches),G.names[type]+' '+u+'–'+v);
        if(type===5)assert.ok(matches(.5),'邮局 '+u+'–'+v);
      }
    }
  }
});

test('稳定编号、拖移不改边、拖边改接、同点路径、孤点及空图',()=>{
  let s=change(study(),'add',{x:500,y:500});
  assert.equal(read(s).components,2);assert.equal(read(s).degree[7],0);
  s=change(s,'path',{u:1,v:7});assert.equal(read(s).distance,null);
  s=change(s,'link',{u:7,v:1});assert.equal(read(s).value,1);
  s=change(s,'rewire',{u:7,v:1,w:2});assert.equal(read(s).distance,2);
  const before=read(s);
  s=change(s,'move',{id:7,x:400,y:430});
  assert.deepEqual({...read(s),graph:null},{...before,graph:null});
  assert.deepEqual(read(s).graph.edges,before.graph.edges);
  s=change(s,'remove',{id:2});assert.ok(!G.has(read(s).graph,2));verify(read(s).graph);
  s=change(s,'add',{x:10,y:10});assert.ok(G.has(read(s).graph,2));
  s=change(s,'path',{u:7,v:7});assert.deepEqual(read(s).path,[7]);assert.equal(read(s).distance,0);
  for(let id=1;id<=7;id++){s=change(s,'remove',{id});verify(read(s).graph);}
  assert.equal(read(s).components,0);assert.equal(read(s).mean,null);
  s=change(s,'add',{x:350,y:520});assert.equal(read(s).distance,0);
});

test('复制后两侧编辑隔离，时间条分支与配方保留历史，隐藏的非法后续记录也拒绝',()=>{
  let s=change(study(),'copy',{},0);
  assert.deepEqual(read(s,0),read(s));
  s=change(s,'cut',{u:1,v:2});assert.equal(read(s,0).value,0);
  s.seek(1);const text=s.export(),data=Study.read(text);
  data.study.seek(data.step);assert.equal(data.study.export(),text);
  data.study.seek(2);assert.deepEqual(data.study.frames,s.frames);
  const alt=change(s,'preset',{preset:4,seed:99});
  assert.equal(alt.spec.limit,2);assert.deepEqual(read(alt).graph,G.preset(4,99));
  const bad=JSON.parse(text);bad.config.edits.push({side:1,type:'cut',u:1,v:2});
  assert.throws(()=>Study.read(JSON.stringify(bad)));
  for(const patch of [{edits:null},{seedA:4294967296},{seedB:-1},{a:1.5},{b:99},{edits:Array(257).fill({side:0,type:'copy'})}])
    assert.throws(()=>study(patch));
  for(const e of [{type:'move',id:1,x:1001,y:10},{type:'remove',id:7},{type:'add',x:500,y:60},
    {type:'link',u:1,v:1},{type:'link',u:2,v:1},{type:'cut',u:1,v:3},{type:'path',u:0,v:3},
    {type:'copy',extra:0},{type:'copy',side:2},{type:'rewire',u:1,v:2,w:6},{type:'preset',preset:0,seed:null}]){
    assert.throws(()=>study({edits:[{side:1,...e}]}));
  }
});

test('32 点、96 边和 256 步边界，满图改接、回看分支和配方重放',()=>{
  let s=study();
  for(let y=100;y<=900&&read(s).graph.nodes.length<32;y+=125){
    for(let x=100;x<=900&&read(s).graph.nodes.length<32;x+=125){
      if(read(s).graph.nodes.every(n=>Math.hypot(n.x-x,n.y-y)>=60))s=change(s,'add',{x,y});
    }
  }
  assert.equal(read(s).graph.nodes.length,32);
  assert.throws(()=>change(s,'add',{x:0,y:0}),/32 个节点/);
  for(let u=1;u<=32;u++)for(let v=u+1;v<=32&&read(s).graph.edges.length<96;v++){
    if(!G.linked(read(s).graph,u,v))s=change(s,'link',{u,v});
  }
  assert.equal(read(s).graph.edges.length,96);
  assert.throws(()=>change(s,'link',{u:31,v:32}),/96 条边/);
  s=change(s,'rewire',{u:32,v:1,w:31});
  assert.equal(read(s).graph.edges.length,96);verify(read(s).graph);
  while(s.t<256)s=change(s,'path',{u:1,v:s.t%32+1});
  assert.throws(()=>change(s,'copy'),/256 次编辑/);
  const full=s.export(),{study:restored,step}=Study.read(full);
  assert.equal(step,256);restored.seek(step);
  assert.deepEqual(read(restored),read(s));
  restored.seek(255);
  const branch=change(restored,'cut',{u:31,v:32});
  assert.equal(branch.t,256);assert.equal(read(branch).graph.edges.length,95);
  assert.equal(s.export(),full);
});

test('第十四张卡真值、反例、单变量追问、接力和原图 / 删后配方',()=>{
  const cardId='network-cut';
  for(const [variantKey,answer,second,max] of [
    ['default',2,0,3],['counter',0,2,3],['ring',0,1,1],['open',1,0,1],['distance',4,2,5],['other',2,4,5]]){
    const q=Challenge.create(cardId,variantKey),pair=Challenge.followUp(cardId,variantKey);
    assert.equal(q.card.max,max);assert.equal(q.t,0);assert.equal(q.revealStep(),1);
    assert.equal(q.score(answer).error,0);assert.equal(pair.evaluate().answer,second);
    assert.equal(q.frame(0).components,1);assert.equal(q.frame(1).graph.edges.length,q.frame(0).graph.edges.length-1);
    const {study:s,step}=Study.read(q.recipe);s.seek(step);
    assert.deepEqual(read(s,0),q.frame(0));assert.deepEqual(read(s),q.frame(1));
    verify(read(s).graph);verify(read(s,0).graph);
    const data={cardId,variantKey,senderGuess:max,followUp:true,note:'看看绕路'};
    const json=Challenge.serialize(data);
    assert.deepEqual(Challenge.read(json),data);
    assert.doesNotMatch(json,/answer|recipe|summary|explain|distance":/);
    for(const n of [max+1,-1,.5]){
      assert.throws(()=>q.score(n));assert.throws(()=>Challenge.serialize({...data,senderGuess:n}));
      assert.throws(()=>Challenge.read(JSON.stringify({...JSON.parse(json),guess:n})));
    }
  }
  const counter=Challenge.create(cardId,'counter');
  assert.deepEqual(counter.frame(1).path,[3,2,5,4]);
  assert.match(counter.evaluate().explain,/3 → 2 → 5 → 4/);
});

test('参数地图每列重建预设，按点号依次删边，导入复算不污染手绘图',()=>{
  const s=change(study(),'remove',{id:3}),original=s.export(),scan=new Scan(s);
  scan.start();
  assert.equal(Scan.read(scan.export()).export(),scan.export());
  while(scan.running)scan.step(Infinity);
  assert.deepEqual(scan.batch.map(r=>r.value),[0,5,0,0,2,5,4,1,0,3,4,3,0,0,2]);
  for(const [i,r] of scan.batch.entries()){
    const {study:sample,step}=Study.read(r.recipe);sample.seek(step);
    const g=read(sample).graph,base=G.preset(i%5);
    assert.deepEqual(read(sample,0).graph,base);
    assert.equal(step,Math.floor(i/5));assert.deepEqual(g.edges,base.edges.slice(step));verify(g);
  }
  const imported=Scan.read(scan.export());imported.verify();
  while(imported.running)imported.step(Infinity);
  assert.ok(imported.checks.every(c=>c.status==='match'));
  assert.equal(s.export(),original);
  const shuffled=change(s,'preset',{preset:4,seed:43}),map=new Scan(shuffled);
  map.start();
  const {study:random,step}=Study.read(map.batch[14].recipe);
  random.seek(step);
  assert.deepEqual(read(random,0).graph,G.preset(4,43));
  assert.deepEqual(read(random).graph.edges,G.preset(4,43).edges.slice(2));
  map.stop();
  assert.equal(Scan.read(map.export()).export(),map.export());
  shuffled.seek(1);
  assert.equal(new Scan(shuffled).config.seedB,42);
});
