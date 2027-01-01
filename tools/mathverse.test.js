'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['core/Grid','lab/Experiments','chaos/Systems'])require('../src/'+file);
for(const file of ['Core','Guide','Forest','Geometry','Projection','Dynamics','Drawing','Waves','Corridor','Walkway','Explore','Horizon','Grove','Spires','Connections','Artwork','Drafts'])
  require('../src/mathverse/'+file);
const M=window.MV,{hypot,abs}=Math;
const close=(x,y,eps=1e-8)=>assert.ok(abs(x-y)<eps,x+' vs '+y);
const dist=(a,b)=>2*Math.atanh(hypot(...M.center(a,b)));
const scene=key=>M.create(M.halls.find(h=>h.key===key));

test('十二个入口都有独立状态和主动作，离线打包不引入网络依赖',()=>{
  assert.equal(new Set(M.halls.map(h=>h.key)).size,12);
  for(const h of M.halls){
    const s=M.create(h);assert.equal(typeof s.paint,'function');
    assert.equal(typeof s.action,'function');s.action();
    assert.ok(s.v>=h.tune[1]&&s.v<=h.tune[2]);
  }
  const pack=require('./mathverse');
  assert.doesNotMatch(pack(),/<script src=|rel="stylesheet"/);
  assert.match(pack('实验台.html'),/实验台.html#grid/);
  assert.throws(()=>pack('../x.html'));
});
test('双曲圆盘的等距变换和每段测地线的弧长比例',()=>{
  for(const city of [false,true]){
    const {nodes,edges}=M.streets(city?6:3,city),o=nodes.at(-1);
    assert.equal(nodes.length,city?379:29);close(hypot(...M.center(o,o)),0);
    for(const [i,j] of edges){
      const a=nodes[i],b=nodes[j],length=dist(a,b);
      close(dist(M.center(a,o),M.center(b,o)),length);
      close(dist(a,M.geodesic(a,b,.42)),.42*length);
    }
    if(!city)for(let i=13;i<=28;i++){
      let n=i;
      for(let k=0;k<3;k++)n=edges.find(([,b])=>b===n)[0];
      assert.equal(n,0);
    }
  }
});
test('超立方体每个顶点四条棱，相邻两点只差一个符号',()=>{
  assert.equal(M.vertices.length,16);assert.equal(M.edges.length,32);
  for(let i=0;i<16;i++)assert.equal(M.edges.filter(([a,b])=>a===i||b===i).length,4);
  for(const [a,b] of M.edges)assert.equal(M.vertices[a].filter((v,i)=>v!==M.vertices[b][i]).length,1);
});
test('投影正视闭合，偏转时缺口正比于视角正弦',()=>{
  for(const a of [0,.31,-.43]){
    const [x,y]=M.project(8,8,8,a);
    close(y,0);close(x,24/Math.SQRT2*Math.sin(a));
  }
});
test('回廊一圈后，两条边是否互换由半扭转数的奇偶性决定',()=>{
  for(let n=0;n<=4;n++){
    M.strip(M.tau,.21,n).forEach((v,i)=>close(v,M.strip(0,n%2?-.21:.21,n)[i]));
    M.strip(2*M.tau,.21,n).forEach((v,i)=>close(v,M.strip(0,.21,n)[i]));
  }
});
test('生命花园的滑翔机四代后平移一格',()=>{
  const g=scene('garden');g.grid.clear();
  g.pointer('down',{x:0,y:0});const before=g.grid.clone();
  for(let i=0;i<4;i++)g.advance(g.step);
  assert.equal(g.grid.population(),5);
  before.data.forEach((v,i)=>{if(v)assert.equal(g.grid.data[i+122],1);});
});
test('傅里叶全项重建与轮廓一致，增加项数不增加总平方误差',()=>{
  const samples=M.resample([[1,1],[1,1],[1,2],[2,2],[2,1]],192);
  const terms=M.coefficients(samples);
  let previous=Infinity;
  for(const n of [2,6,19,97,192]){
    let total=0;
    samples.forEach(([u,v],i)=>{
      const [x,y]=M.sum(terms.slice(0,n),M.tau*i/192);
      total+=(x-u)**2+(y-v)**2;
    });
    assert.ok(total<=previous+1e-10);previous=total;
  }
  close(previous,0);assert.equal(M.resample([[0,0],[0,0]],192),null);
});
test('等距点反相相消。合拍后同步度为 1，强耦合能自行收敛',()=>{
  const sources=[[-.49,0],[.49,0]];
  for(let i=0;i<100;i++)close(M.wave(0,.13*i,sources,Math.PI,i*.29),0);
  const s=scene('sync');
  s.q.fill(0);close(M.order(s.q).R,1);
  s.action();s.v=4;s.advance(8);assert.ok(M.order(s.q).R>.95);
});
test('任意添加一条联系不会增加最短路，直连终点只需一次',()=>{
  for(let i=1;i<24;i++){
    assert.deepEqual(M.shortest(i,[0,i]),[0,i]);
    for(let j=1;j<24;j++)assert.ok(M.shortest(i,[j,0]).length<=M.shortest(i).length);
  }
});
test('参观顺序保留首次选择，忽略无效、重复或不足两站的路线',()=>{
  assert.deepEqual(M.route('forest,fourier,forest,unknown,loop'),[0,8,6]);
  for(const [i,h] of M.halls.entries())assert.deepEqual(M.route(h.key),[i]);
  assert.deepEqual(M.route('unknown'),[]);
  assert.deepEqual(M.route('unknown,post'),[]);
  assert.deepEqual(M.route(null),[]);
});

test('曲面标架垂直归一，沿半扭转带行走一圈翻面、两圈复原，视角跟随带面',()=>{
  const {dot,cross}=M.vector;
  const near=(a,b)=>a.forEach((n,i)=>close(n,b[i]));
  for(let n=0;n<=4;n++)for(const v of [0,.15,-.15])for(const t of [0,1.7,-.67,9]){
    const {normal,forward,across,foot}=M.basis(t,v,n);
    for(const q of [normal,forward,across])close(dot(q,q),1);
    close(dot(normal,forward),0);close(dot(normal,across),0);close(dot(across,forward),0);
    const sign=n%2?-1:1;
    const one=M.basis(t+M.tau,v*sign,n),two=M.basis(t+2*M.tau,v,n);
    near(foot,one.foot);near(one.normal,normal.map(x=>sign*x));
    near(foot,two.foot);near(normal,two.normal);
    const {eye,right,look,up}=M.camera({angle:t,lane:v,v:n,yaw:1.5,pitch:.4});
    near(eye,foot.map((x,i)=>x+normal[i]*.063));near(cross(right,look),up);
  }
});
test('键盘漫游限制横移和俯仰，视角恢复保留进度，跨近裁面不会发散',()=>{
  const s=scene('loop');
  s.travel(2,new Set(['w','a','arrowup','arrowright']));
  close(s.lane,.165);close(s.pitch,1.34);
  const angle=s.angle;s.face();close(s.angle,angle);close(s.lane,0);close(s.yaw,0);
  s.action();close(s.angle,angle+M.tau);
  s.wheel(120);assert.ok(s.angle<angle+M.tau);
  const poly=M.clip([[0,0,-1],[1,1,1],[0,1,2]],true);
  assert.equal(poly.length,4);assert.ok(poly.every(p=>p[2]>=.018&&p.every(Number.isFinite)));
  assert.deepEqual(M.clip([[1,1,-2],[2,2,-1]],false),[]);
});
test('截取最近的摆迹，重建及播种不写回原场景，保存后恢复相同代数并继续',()=>{
  const source=scene('pendulum'),trace=source.capture(4),original=JSON.stringify(trace);
  assert.equal(trace.points.length,401);
  const art=new M.Artwork(trace);
  source.advance(.12);assert.equal(JSON.stringify(art.source),original);
  assert.notDeepEqual(source.capture().points,trace.points);
  const start=art.garden.grid.data.slice();
  assert.ok(art.seed.count>0);
  const err=art.drawing.error;
  art.drawing.v=55;art.drawing.adjust();assert.ok(art.drawing.error<err);
  const preview=art.preview(17);
  assert.deepEqual(start,art.garden.grid.data);
  art.sow(17);assert.deepEqual(preview.data,art.garden.grid.data);
  assert.equal(art.garden.generation,0);
  art.garden.advance(7);const saved=art.encode(),copy=M.Artwork.read(saved);
  assert.equal(copy.garden.generation,42);assert.equal(saved,copy.encode());
  assert.deepEqual(art.garden.grid.data,copy.garden.grid.data);
  for(let i=0;i<100;i++){art.garden.advance(.04);copy.garden.advance(.04);}
  assert.deepEqual(art.garden.grid.data,copy.garden.grid.data);
  assert.equal(JSON.stringify(trace),original);
  copy.garden.advance(200);assert.equal(copy.garden.generation,600);
  copy.garden.action();assert.equal(copy.garden.generation,0);
});
test('创作文件拒绝畸形、越界、退化、超大及错误版本，防止无界回放',()=>{
  const p=scene('pendulum');p.action();
  assert.throws(()=>new M.Artwork(p.capture()));
  p.advance(.04);assert.throws(()=>new M.Artwork(p.capture()));
  p.advance(.36);assert.equal(new M.Artwork(p.capture()).source.points.length,41);
  const art=new M.Artwork(scene('pendulum').capture(8));
  assert.equal(art.source.points.length,801);
  const base=JSON.parse(art.encode());
  for(const patch of [{terms:0},{margin:null},{generation:601},{generation:-1},{rate:99},{wrap:false},{samples:180},
    {terms:1.5},{version:2},{type:'other'},{closure:'other'},{rule:'B8/S4'},{source:null},
    {source:{...base.source,points:Array(10).fill([0,0])}},
    {source:{...base.source,points:Array(802).fill([0,1])}},
    {source:{...base.source,points:[[100,0],...base.source.points.slice(1)]}}])
    assert.throws(()=>M.Artwork.read(JSON.stringify({...base,...patch})));
  for(const text of ['null','{',' '.repeat(65537)])assert.throws(()=>M.Artwork.read(text));
  assert.equal(JSON.parse(art.encode()).generation,0);
});
test('单人测点与振子交互，展馆和策展内容不含旧的角色控制',()=>{
  const w=scene('waves');w.pointer('down',{x:.2,y:.4});w.pointer('up',{x:.2,y:.4});
  assert.deepEqual(w.sources,[[-.49,0],[.49,0]]);
  const s=scene('sync'),before=s.q.slice();s.pointer('down',{x:0,y:.6});
  assert.notDeepEqual(s.q,before);close(s.q[47],before[47]);
  const html=require('./mathverse')();
  assert.doesNotMatch(html,/双人同行|交换角色|甲先手|乙先手|\.beat\(|A \/ L/);
  assert.equal(M.halls.some(h=>'pair' in h),false);
});

test('三维分枝长度、种子稳定性及森林行走边界',()=>{
  const wood=M.branches(42,26,8);
  assert.deepEqual(wood,M.branches(42,26,8));
  assert.notDeepEqual(wood,M.branches(43,26,8));
  assert.equal(wood.length,255);
  for(const {a,b,k} of wood)close(hypot(...b.map((x,i)=>x-a[i])),.74**k);
  const f=scene('forest'),r=f.roam;
  r.travel(50,new Set(['w','d','shift']));
  close(hypot(...r.p),17);assert.ok(f.trail.length>1);
  const old=r.p.slice();r.face();assert.deepEqual(r.p,old);
  f.action();assert.notEqual(f.seed,42);assert.deepEqual(old,r.p);
});
test('双曲步长、平行移动与城市半径在换图和缩小后保持有效',()=>{
  const c=scene('city'),r=c.roam;
  for(const a of [[0,0],[.3,-.5],[-.38,.87]]){
    const b=M.diskStep(a,1.25,.42);close(dist(a,b),.42);
    const t=M.geodesic(a,b,.65);
    close(M.bearing(M.center(b,t)),1.25+M.turn(a,t));
    assert.deepEqual(M.ground([0,0]),[0,0]);
  }
  for(let j=0;j<50;j++)r.travel(.1,new Set(['w','shift']));
  assert.ok(M.dist(r.p)<=.78*5+.361);
  c.v=2;c.adjust();r.constrain();assert.ok(M.dist(r.p)<1.921);
  c.choose(12,true);assert.deepEqual(r.p,c.graph.nodes[12]);
  assert.deepEqual(c.position,r.p);c.action();close(M.dist(r.p),0);
});
test('逐个走通十六个出口，只允许相邻门，中途可以停住、后退和原路返回',()=>{
  for(let target=13;target<=28;target++){
    const m=scene('maze'),r=m.roam;
    assert.equal(m.choose(target),false);r.through(target,true);assert.equal(m.at,0);
    const via=[target];
    while(via[0])via.unshift(m.graph.edges.find(([,j])=>j===via[0])[0]);
    for(const id of via.slice(1)){
      r.through(id);
      r.tick(.05);assert.ok(r.edge.d>0);r.cancel();
      const p=r.p;r.tick(.25);assert.deepEqual(r.p,p);
      r.through(id);r.tick(3);assert.equal(m.at,id);assert.deepEqual(r.p,m.graph.nodes[id]);
    }
    assert.deepEqual(m.route,via);assert.ok(m.trail.length>=4);
    m.action();m.action();m.action();assert.deepEqual(m.route,[0]);
    r.through(via[1],true);assert.equal(m.at,via[1]);
    r.stopped=false;r.travel(.1,new Set(['w']));assert.ok(r.edge);
    r.travel(.2,new Set(['s']));assert.equal(r.edge,null);
    assert.deepEqual(m.route,[0,via[1]]);
  }
});

test('四馆线条与手绘画稿均可以创建作品，原场景和取样保持独立',()=>{
  for(const key of [...M.worlds,'fourier']){
    const s=scene(key);
    if(key==='loop'){for(let i=0;i<60;i++){s.advance(.2);s.record();}}
    else if(s.roam){
      for(const k of ['w','d','w'])for(let i=0;i<12;i++)s.roam.travel(.04,new Set([k]));
    }
    const src=s.ink?s.ink():{kind:key,points:s.trail};
    const a=new M.Artwork(src);
    const saved=a.encode();
    assert.equal(JSON.parse(saved).version,2);
    assert.equal(M.Artwork.read(saved).encode(),saved);
    if(s.trail){
      s.clearTrail();assert.equal(s.trail.length,1);
      assert.equal(a.encode(),saved);
    }
  }
});
test('排布、种子与三种演化规则可逆，单线兼容第一版',()=>{
  const a=new M.Artwork(scene('pendulum').capture(4));
  const single=a.encode();
  assert.equal(JSON.parse(single).version,1);
  const snapshots=new Set();
  for(const n of M.symmetries){
    const preview=a.preview(9,n);
    for(const rule of M.rules){
      a.sow(9,0,n,rule);
      assert.deepEqual(preview.data,a.garden.grid.data);
      a.garden.advance(4);
      const restored=M.Artwork.read(a.encode());
      assert.equal(restored.copies,n);assert.equal(restored.rule,rule);
      assert.deepEqual(a.garden.grid.data,restored.garden.grid.data);
      snapshots.add(a.garden.grid.data.join(''));
    }
  }
  assert.ok(snapshots.size>=9);
  assert.equal(M.Artwork.read(single).encode(),single);
});
test('拒绝伪造来源、超长足迹及错误的规则和排布',()=>{
  const doc=JSON.parse(new M.Artwork(scene('fourier').ink()).encode());
  for(const patch of [{copies:0},{copies:7},{copies:'1'},{rule:'B3/S2'},{source:{...doc.source,kind:'constructor'}},
    {source:{...doc.source,kind:'toString'}},{source:{...doc.source,points:Array(601).fill([1,0])}},{version:1},{version:3}]){
    assert.throws(()=>M.Artwork.read(JSON.stringify({...doc,...patch})));
  }
});
test('同一作品恢复相同林间曲线与种子，终点闭合，复位和回放不改写花园',()=>{
  const a=new M.Artwork(scene('fourier').ink());
  a.sow(12,19,3,'B36/S23');
  const before=a.encode(),s=M.artForest(a),copy=M.artForest(M.Artwork.read(before));
  assert.deepEqual(s.course,copy.course);assert.equal(s.seed,copy.seed);
  assert.deepEqual(s.roam.p,s.course[0]);
  for(let i=0;i<350;i++){
    s.advance(.08);assert.ok(hypot(...s.roam.p)<17);assert.ok(Number.isFinite(s.roam.yaw));
  }
  assert.ok(s.finished);assert.deepEqual(s.roam.p,s.course[0]);
  s.action();assert.equal(s.finished,false);assert.equal(s.trail.length,1);assert.equal(a.encode(),before);
});

test('投影格雷码与邮路取线可合成，v3 可重新调节，嵌套交织文件有界',()=>{
  const cube=scene('cube'),post=scene('post');
  assert.equal(cube.ink().points.length,16);
  assert.ok(post.ink().points.length>=2);
  const a=M.voice(cube.ink()),b=M.voice(post.ink());
  let source=M.weave(a,b,38,21,true);
  for(let i=0;i<192;i++){
    for(let j=0;j<2;j++)close(source.points[i][j],.62*a.points[i][j]+.38*b.points[(213-i)%192][j]);
  }
  for(let i=0;i<10;i++)source=M.weave(M.voice(source),b,20,i,false);
  const art=new M.Artwork(source);
  art.sow(13,10,3,'B36/S23');
  const text=art.encode(),again=M.Artwork.read(text);
  assert.ok(Buffer.byteLength(text)<65536);
  assert.equal(JSON.parse(text).version,3);
  assert.equal(text,again.encode());
  assert.deepEqual(again.garden.grid.data,art.garden.grid.data);
  for(const patch of [{weight:0},{offset:-1},{reverse:1},{a:{kind:'unknown',points:a.points}},{b:null}]){
    const doc=JSON.parse(text);Object.assign(doc.source,patch);
    assert.throws(()=>M.Artwork.read(JSON.stringify(doc)));
  }
});
test('草稿可回到未播种的画室与林间相机，可恢复失败且保留其他记录',()=>{
  let value=null;
  const shelf=M.shelf(()=>({getItem:()=>value,setItem:(_,v)=>{value=v;}}));
  const art=new M.Artwork(scene('post').ink());
  art.drawing.v=36;art.drawing.adjust();art.drawing.original=false;
  assert.throws(()=>art.encode());
  shelf.begin();shelf.save(art,'drawing',{},true);
  const restored=shelf.restore(shelf.rows()[0]).art;
  assert.equal(restored.drawing.v,36);assert.equal(restored.drawing.original,false);
  art.sow(11,4,6);const park=M.artForest(art);park.advance(3);park.roam.travel(.1,new Set(['d']));
  shelf.save(art,'park',{pose:park.pose()},true);
  const [row]=shelf.rows();
  const copy=shelf.restore(row);
  assert.deepEqual(copy.park.pose(),park.pose());assert.equal(copy.art.encode(),art.encode());
  assert.throws(()=>shelf.restore({...row,pose:{...row.pose,p:[100,12]}}));
  assert.equal(shelf.rows().length,1);
  for(let i=0;i<9;i++){shelf.begin();shelf.save(art,'garden',{},true);}
  assert.equal(shelf.rows().length,6);
  value='{bad';shelf.begin();assert.match(shelf.save(art,'garden',{},true),/失败/);assert.equal(value,'{bad');
  assert.deepEqual(shelf.rows(),[]);
});
test('浏览器禁用存储、配额不足与多窗口保存冲突不会破坏现有作品',()=>{
  const art=new M.Artwork(scene('fourier').ink());
  for(const store of [()=>{throw Error();},()=>({getItem:()=>null,setItem(){throw Error();}})]){
    const s=M.shelf(store);s.begin();assert.match(s.save(art,'garden',{},true),/失败/);
  }
  let v;
  const backend=()=>({getItem:()=>v,setItem:(_,text)=>{v=text;}});
  const a=M.shelf(backend),b=M.shelf(backend);
  a.begin();a.save(art,'garden',{},true);b.begin(a.rows()[0]);
  art.sow(10,1);a.save(art,'garden',{},true);
  art.sow(10,2);b.save(art,'garden',{},true);
  assert.deepEqual(b.rows().map(r=>r.generation),[2,1]);
});
