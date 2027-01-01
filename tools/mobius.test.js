'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const name of ['experiments/Comparison','lab/Experiments','lab/Mobius','lab/MobiusPlot','lab/Scan','lab/RuleAtlas','lab/Witness',
  'mathverse/Core','mathverse/Corridor','lab/Challenge'])require('../src/'+name);
const {CA,MV}=window,{mobius:M,mobiusPlot:plot,Study,Challenge}=CA;
const finish=(n,cut='center')=>M.frame(n,cut,'cut',120);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b);

test('中剪和三等分偏剪的条数、各带半扭数、宽、圈数、单侧性、边界与互锁',()=>{
  // [半扭转数，剪线，每条的 [半扭转数，宽度（六分之一），绕行圈数]，链接数，边界数]
  for(const [n,cut,expected,linking,edges] of [
    [0,'center',[[0,3,1],[0,3,1]],0,4],
    [1,'center',[[4,3,2]],null,2],
    [2,'center',[[2,3,1],[2,3,1]],1,4],
    [3,'center',[[12,3,2]],null,2],
    [4,'center',[[4,3,1],[4,3,1]],2,4],
    [0,'third',[[0,2,1],[0,4,1]],0,4],
    [1,'third',[[4,2,2],[1,2,1]],1,3],
    [2,'third',[[2,2,1],[2,4,1]],1,4],
    [3,'third',[[12,2,2],[3,2,1]],3,3],
    [5,'third',[[20,2,2],[5,2,1]],5,3],
    [6,'third',[[6,2,1],[6,4,1]],3,4]
  ]){
    const f=finish(n,cut);
    assert.equal(f.value,expected.length);
    assert.deepEqual(f.parts.map(p=>[p.halfTurns,p.width,p.laps]),expected);
    assert.equal(f.parts.reduce((sum,p)=>sum+p.width*p.laps,0),6);
    assert.equal(f.linking,linking);
    assert.equal(f.edges.length,edges);
    f.parts.forEach((p,i)=>{
      assert.equal(p.sides,expected[i][0]%2?'单侧':'双侧');
      assert.equal(f.edges.filter(e=>e.part===i).length,p.sides==='单侧'?1:2);
    });
  }
  assert.match(M.result(finish(2)),/2 条.*互锁，链接数 1/);
  assert.equal(finish(1,'third').edges.filter(e=>e.fresh).length,2);
  assert.deepEqual(M.frame(1,'third','cut',60).paths,[{y:2,to:120},{y:4,to:0}]);
});

// 独立展开 720 个格子，用上下左右四邻接直接遍历，不依赖模型的行收缩、接缝或剪口表。
function flood(n,cut,t){
  const w=120,h=6,labels=new Int8Array(w*h).fill(-1),q=[];
  const reverse=n%2===1,twice=reverse&&cut==='third';
  function slit(x,y){
    if(cut==='center')return y===3&&x<t;
    return y===2&&x<(twice?2*t:t)||twice&&y===4&&w+x<2*t;
  }
  let count=0;
  function add(x,y){
    if(x<0||x>=w){x=(x+w)%w;if(reverse)y=h-1-y;}
    const k=y*w+x;
    if(labels[k]!==-1)return;
    labels[k]=count;q.push(k);
  }
  for(let i=0;i<labels.length;i++){
    if(labels[i]!==-1)continue;
    add(i%w,Math.floor(i/w));
    while(q.length){
      const k=q.pop(),x=k%w,y=Math.floor(k/w);
      add(x-1,y);add(x+1,y);
      if(y>0&&!slit(x,y))add(x,y-1);
      if(y<h-1&&!slit(x,y+1))add(x,y+1);
    }
    count++;
  }
  return {count,labels:Array.from({length:h},(_,j)=>labels[j*w])};
}

test('全部 1,694 个裁剪状态逐格核对连通性，逐段核对边界闭合、归属和覆盖',()=>{
  for(let n=0;n<=6;n++)for(const cut of ['center','third'])for(let t=0;t<=120;t++){
    const ref=flood(n,cut,t),f=M.frame(n,cut,'cut',t);
    assert.equal(f.value,ref.count);assert.deepEqual(f.labels,ref.labels);
    if(t<120)assert.equal(f.value,1);
    const coverage=new Map();
    for(const edge of f.edges){
      for(const [i,s] of edge.spans.entries()){
        assert.equal(f.labels[Math.floor(s.y+s.lip/2)],edge.part);
        const next=edge.spans[(i+1)%edge.spans.length];
        const key=s.y+','+s.lip;
        assert.ok(!coverage.has(key));coverage.set(key,Math.abs(s.from-s.to));
        // 两段在接缝或折返点相遇，在立体图也必须接得上。
        const {point}=plot.projection(480,300,f,false,.42);
        const a=point(s.to,s.y,s.lip),b=point(next.from,next.y,next.lip);
        a.forEach((v,k)=>close(v,b[k]));
      }
    }
    assert.equal(coverage.get('0,1'),120);assert.equal(coverage.get('6,-1'),120);
    for(let y=1;y<6;y++)for(const lip of [1,-1])assert.equal(coverage.get(y+','+lip)??0,f.cutTo[y]);
  }
});

// 用回廊参数曲线在 xy 平面的有向交叉独立计算链接数。错开取样点避开顶点相交。
function curve(n,offset,laps=1){
  const count=193*laps;
  return Array.from({length:count+1},(_,i)=>MV.strip(2*Math.PI*(i+.271)/193,offset,n));
}
function link(a,b){
  const cross=(x,y,u,v)=>x*v-y*u;
  let sum=0;
  for(let i=1;i<a.length;i++)for(let j=1;j<b.length;j++){
    const [x,y,z]=a[i-1],[u,v,w]=b[j-1];
    const dx=a[i][0]-x,dy=a[i][1]-y,du=b[j][0]-u,dv=b[j][1]-v;
    const det=cross(dx,dy,du,dv);
    if(Math.abs(det)<1e-12)continue;
    const t=cross(u-x,v-y,du,dv)/det,r=cross(u-x,v-y,dx,dy)/det;
    if(t<0||t>=1||r<0||r>=1)continue;
    sum+=Math.sign(det*(z+t*(a[i][2]-z)-w-r*(b[j][2]-w)));
  }
  return Math.abs(sum)/2;
}
test('投影交叉法复核双侧带的扭转和两条带之间的互锁，回廊法向独立验证涂色翻面',()=>{
  for(let n=0;n<=6;n++){
    const painted=M.frame(n,'center','paint',120);
    const a=MV.basis(0,0,n).normal,b=MV.basis(2*Math.PI,0,n).normal;
    assert.equal(painted.flipped,MV.vector.dot(a,b)<0);
    assert.equal(painted.sides,n%2?'单侧':'双侧');
    assert.ok(painted.cutTo.every(v=>!v));assert.equal(painted.value,1);
    assert.equal(painted.edges.length,n%2?1:2);
    for(const cut of ['center','third']){
      const f=finish(n,cut),cores=[];
      for(const p of f.parts){
        const lo=(p.rows[0]-3)*.08,hi=lo+p.width*.08;
        cores.push(curve(n,(lo+hi)/2,p.laps));
        // 取略向内的平行线，避开正好位于中线的剪口。
        if(p.sides==='双侧')assert.equal(link(curve(n,lo+.02,p.laps),curve(n,hi-.02,p.laps))*2,p.halfTurns);
      }
      if(cores.length===2)assert.equal(link(...cores),f.linking);
    }
  }
});

test('两种视角的坐标有限，立体接缝无裂口，巡线起点终点重合，涂色没有新增边界',()=>{
  for(let n=0;n<=6;n++)for(const cut of ['center','third'])for(const mode of ['paint','cut']){
    for(const t of [0,1,59,60,61,119,120]){
      const f=M.frame(n,cut,mode,t);
      if(mode==='paint')assert.ok(f.edges.every(e=>!e.fresh));
      for(const flat of [true,false])for(const [w,h] of [[94,60],[248,180],[440,300],[1440,320]]){
        const {point}=plot.projection(w,h,f,flat,1.2);
        for(const e of f.edges){
          const points=[0,.25,.5,.75,1].map(k=>{
            const p=plot.tracePoint(e,k),xyz=point(p.x,p.y,p.lip);
            assert.ok(xyz.every(Number.isFinite)&&xyz[0]>=0&&xyz[0]<=w&&xyz[1]>=0&&xyz[1]<=h);
            return xyz;
          });
          if(!flat)points[0].forEach((x,i)=>close(x,points[4][i]));
        }
      }
    }
  }
});

test('两侧独立回看和配方校验，参数地图比较未剪、中线和 1/3，不污染涂色现场',()=>{
  const s=new Study('mobius',{a:3,b:4,cut:'third',mode:'paint'});
  s.seek(73);const original=s.export();
  const {study,step}=Study.read(original);study.seek(step);
  assert.deepEqual(study.frames,s.frames);
  for(const patch of [{a:-1},{a:'1'},{a:1.2},{b:7},{mode:'walk'},{cut:1/3},{a:null},{extra:1}]){
    const f=JSON.parse(original);Object.assign(f.config,patch);
    assert.throws(()=>Study.read(JSON.stringify(f)));
  }
  assert.throws(()=>s.seek(121));
  const map=new CA.Scan(s);
  map.start();while(map.running)map.step(Infinity);
  assert.deepEqual(map.batch.map(r=>r.value),[1,1,1,1,1,2,1,2,1,2,2,2,2,2,2]);
  const again=CA.Scan.read(map.export());
  again.verify();while(again.running)again.step(Infinity);
  assert.equal(again.checks.filter(c=>c.status==='match').length,15);
  assert.equal(s.export(),original);
  const both=s.change({a:1,b:2,mode:'cut'});
  both.seek(120);both.seek(60);
  assert.deepEqual(both.frames.map(a=>a[60].paths.map(p=>p.to)),[[120,0],[60]]);
  both.seek(120);
  assert.deepEqual(both.frames.map(a=>a[120].parts.map(p=>p.halfTurns)),[[4,1],[2,2]]);
});

test('第十五张卡分开判条数与扭转，整扭反例互锁，锁定后可由原配方复算',()=>{
  const id='mobius-cut';
  assert.equal(Challenge.cards[14].id,id);
  for(const [variantKey,answer,second] of [
    ['default',1,2],['counter',2,1],['ring',2,1],['third',2,1],['turns',4,2],['full',2,4]
  ]){
    const s=Challenge.create(id,variantKey),follow=Challenge.followUp(id,variantKey);
    assert.equal(s.t,0);assert.equal(s.frame(0).closed,false);
    assert.equal(s.evaluate().answer,answer);
    assert.equal(s.score(answer).error,0);
    assert.equal(follow.evaluate().answer,second);
    assert.equal(s.revealStep(),120);
    const {study,step}=Study.read(s.recipe);
    study.seek(step);assert.deepEqual(study.frames[1][step],s.frame(120));
    const relay=Challenge.serialize({cardId:id,variantKey,senderGuess:answer,followUp:true});
    assert.doesNotMatch(relay,/answer|result|链接|解释/);
    assert.equal(Challenge.read(relay).senderGuess,answer);
    for(const value of [s.card.min-1,s.card.max+1,1.1,'1']){
      assert.throws(()=>s.score(value));
      assert.throws(()=>Challenge.serialize({cardId:id,variantKey,senderGuess:value}));
      assert.throws(()=>Challenge.read(JSON.stringify({...JSON.parse(relay),guess:value})));
    }
  }
  assert.match(Challenge.create(id,'counter').evaluate().summary,/2 条.*互锁，链接数 1/);
  assert.match(Challenge.create(id,'third').evaluate().explain,/2\/3.*再走一圈/);
});
