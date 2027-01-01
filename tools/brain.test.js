'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const name of ['core/Grid','core/RuleEngine','core/Automaton','rules/registry','rules/LifeGameRule',
  'experiments/Comparison','experiments/Experiment','experiments/RLE','lab/Experiments',
  'fields/History','fields/Brain','fields/BrainView','fields/Surfaces','lab/Plots',
  'lab/Scan','lab/RuleAtlas','lab/Witness','lab/Challenge'])require('../src/'+name);
const {brain,Study,Scan,Challenge,RLE,models}=window.CA;
const N=models.get('brain').size,M=N>>1;

// 独立参考实现逐格读取上一帧的邻居，不调用模型的计数、转换、起点或边界函数。
function reference(cells,n,birth,wrap){
  const out=new Uint8Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x;
    if(cells[i]===1){out[i]=2;continue;}
    if(cells[i]===2)continue;
    let count=0;
    for(const [dx,dy] of [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]){
      let u=x+dx,v=y+dy;
      if(u<0||u===n||v<0||v===n){
        if(!wrap)continue;
        u=u<0?n-1:u===n?0:u;
        v=v<0?n-1:v===n?0:v;
      }
      if(cells[v*n+u]===1)count++;
    }
    if(count===birth)out[i]=1;
  }
  return out;
}

test('三态转换只计开邻，濒死格在满足出生条件时仍必关',()=>{
  for(let birth=1;birth<=8;birth++)for(let count=0;count<=8;count++){
    assert.equal(brain.nextState(0,count,birth),Number(count===birth));
    assert.equal(brain.nextState(1,count,birth),2);
    assert.equal(brain.nextState(2,count,birth),0);
  }
  const f=brain.frame(Uint8Array.of(1,0,1,0,2,0,0,0,0),false);
  assert.equal(f.counts[4],2);
  assert.equal(f.counts[7],0);
  assert.equal(brain.evolve(f,2,false).cells[4],0);
  assert.throws(()=>brain.frame(Uint8Array.of(0,0,0,0,3,0,0,0,0),true));
});

test('穷举全部 19,683 种 3 × 3 小盘，固定与环绕边界同步推演逐格相符',()=>{
  for(let code=0;code<3**9;code++){
    const cells=new Uint8Array(9);
    for(let i=0,k=code;i<9;i++,k=Math.floor(k/3))cells[i]=k%3;
    for(const wrap of [false,true]){
      const expected=reference(cells,3,2,wrap);
      const after=brain.evolve(brain.frame(cells.slice(),wrap),2,wrap);
      assert.deepEqual(after.cells,expected,'小盘 '+code+' 环绕 '+wrap);
    }
  }
});

test('滑翔机以每步一格平移，环绕后完整复原，固定边缘留下一步不应期',()=>{
  for(const wrap of [false,true]){
    const s=new Study('brain',{start:'glider',wrap});
    const before=s.history.current[1],initial=before.cells.slice();
    for(let t=0;t<=N;t++){
      s.seek(t);
      const f=s.history.current[1],wanted=new Uint8Array(N*N);
      for(const y of [M,M+1]){
        if(wrap||M+t<N)wanted[y*N+(M+t)%N]=1;
        if(wrap||M+t-1<N)wanted[y*N+(M+t-1)%N]=2;
      }
      assert.deepEqual(f.cells,wanted,'第 '+t+' 步');
      assert.equal(f.on,wrap||t<=32?2:0);
      assert.equal(f.dying,wrap||t<=33?2:0);
    }
    assert.deepEqual(before.cells,initial);
  }
});

test('种子固定时 A/B 同初态，出生邻数 1 至 8 与独立算法相符',()=>{
  const config={start:'random',seed:4294967295};
  const start=new Study('brain',config).history.current[0].cells;
  assert.notDeepEqual(start,new Study('brain',{...config,seed:0}).history.current[0].cells);
  for(const wrap of [true,false])for(let birth=1;birth<=8;birth++){
    const s=new Study('brain',{...config,wrap,b:birth});
    assert.deepEqual(s.history.current[0].cells,start);
    assert.deepEqual(s.history.current[1].cells,start);
    let ref=start;
    for(let t=1;t<=4;t++){
      ref=reference(ref,N,birth,wrap);
      s.seek(t);
      assert.deepEqual(s.history.current[1].cells,ref);
      assert.equal(s.frames[1][t].value,ref.filter(x=>x===1).length);
      assert.equal(s.frames[1][t].dying,ref.filter(x=>x===2).length);
    }
  }
});

test('回看时预判与探针包含下一步的画笔覆盖，双侧十字与实走一步一致',()=>{
  const s=new Study('brain');
  s.seek(1);
  brain.paint(s,[[31,32],[0,0]],0);
  brain.paint(s,[[0,0]],1);
  brain.paint(s,[[1,1]],2);
  const after=s.history.current;
  s.seek(0);
  const before=s.export();
  for(const side of [0,1]){
    const f=s.history.current[side],probe=i=>s.spec.probe(f,i,s.config,s.t,side);
    assert.match(probe(0),/下步开.*画笔.*关/);
    assert.match(probe(N+1),/下步濒死.*画笔.*关/);
    if(side===1)assert.match(probe(32*N+31),/下步关.*画笔.*开/);
    // 采用每格 10 像素的投影，按金色十字的落点读取预判层。
    const marked=new Set(),g={
      setTransform(){},clearRect(){},setLineDash(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},strokeRect(){},
      fillText(text,x,y){
        const [col,row]=canvas.fieldProjection.world(x,y);
        assert.equal(s.spec.valid(col,row),false,'标尺文字不能遮住边缘格');
      },
      fillRect(x,y){
        if(this.fillStyle!=='#ffca72')return;
        const [col,row]=canvas.fieldProjection.world(x,y);
        marked.add(row*N+col);
      }
    };
    const canvas={clientWidth:690,clientHeight:690,getContext:()=>g};
    window.CA.fieldSurface.draw(canvas,s,side,{x:0,y:0,zoom:1,layer:1});
    const expected=new Set();
    after[side].cells.forEach((v,i)=>{if(!f.cells[i]&&v===1)expected.add(i);});
    assert.deepEqual(marked,expected);
  }
  assert.equal(s.export(),before);
  s.seek(1);
  assert.deepEqual(s.history.current,after);
});

test('同帧多笔、检查点回看后分叉、JSON 往返及续跑保留双侧完整盘面',()=>{
  const s=new Study('brain',{start:'empty',wrap:false});
  brain.paint(s,[[4,3],[4,4],[4,4]],1);
  brain.paint(s,[[3,3],[3,4]],2);
  assert.equal(s.t,0);
  assert.deepEqual(s.config.events[0].cells,[3*N+4,4*N+4]);
  s.seek(16);
  brain.paint(s,[[20,3]],0);
  brain.paint(s,[[1,1],[0,0]],1);
  const saved=s.export(),at16=s.history.current;
  s.seek(35);brain.paint(s,[[7,9]],2);
  s.seek(65);s.seek(16);
  assert.deepEqual(s.history.current,at16);
  brain.paint(s,[[1,1]],2);
  assert.equal(s.end,16);
  assert.equal(s.history.marks.has(32),false);
  assert.deepEqual(s.config.events.map(e=>e.at),[0,0,16,16,16]);
  assert.equal(s.history.current[0].cells[N+1],2);
  assert.equal(at16[0].cells[N+1],1);
  assert.equal(s.history.current[1].cells[3*N+20],0);
  const read=Study.read(s.export()),copy=read.study;
  assert.equal(read.step,16);copy.seek(read.step);
  assert.equal(copy.export(),s.export());
  assert.notEqual(saved,s.export());
  for(const t of [45,0,17,15,16,95,512]){
    s.seek(t);copy.seek(t);
    assert.deepEqual(s.history.current,copy.history.current);
    assert.deepEqual(s.frames,copy.frames);
  }
  brain.paint(s,[[0,0]],1);
  const end=Study.read(s.export()).study;
  end.seek(512);
  assert.deepEqual(end.history.current,s.history.current);
});

test('异常参数、笔画、额外字段、越界索引及二值 RLE 混用均拒绝',()=>{
  const s=new Study('brain'),stroke={at:0,state:1,cells:[0]};
  for(const change of [{wrap:1},{a:0},{b:9},{b:2.1},{a:2.0000000001},{start:'other'},{seed:-1},{events:null},
    {events:[stroke,stroke,{...stroke,at:-1}]},{events:[{...stroke,at:6},stroke]},{events:Array(129).fill(stroke)},
    ...[{cells:[]},{cells:[1,1]},{cells:[-1]},{cells:[N*N]},{cells:[1.5]},{state:3},{state:'1'},{at:513},{at:1.2},{extra:true}].map(x=>({events:[{...stroke,...x}]}))]){
    const data=JSON.parse(s.export());Object.assign(data.config,change);
    assert.throws(()=>Study.read(JSON.stringify(data)));
  }
  assert.throws(()=>brain.paint(s,[[-1,1]],1));
  assert.throws(()=>RLE.encode(s),/二值/);
  assert.throws(()=>RLE.parse(s.export()));
  assert.throws(()=>RLE.parse('x = 2, y = 2, rule = B2/S/C3\nAB$AB!'));
  const board=new window.CA.Automaton(5,5,window.CA.RuleRegistry.create('life'));
  board.grid.data[0]=2;
  assert.throws(()=>RLE.encode(board),/多态/);
});

test('128 笔共 4096 格的配方及 3 × 5 地图均不超限，整数差异可定位',()=>{
  const s=new Study('brain');
  for(let i=0;i<128;i++)brain.paint(s,Array.from({length:32},(_,x)=>[x+1,62]),i%3);
  assert.throws(()=>brain.paint(s,[[0,0]],1));
  const bad=JSON.parse(s.export());
  bad.config.events[0].cells.push(0);
  assert.throws(()=>Study.read(JSON.stringify(bad)));
  s.seek(2);
  assert.ok(Buffer.byteLength(s.export())<65536);
  const map=new Scan(s);map.start();
  while(map.running)map.step(Infinity);
  const file=map.export(),data=JSON.parse(file);
  assert.ok(Buffer.byteLength(file)<=Scan.maxBytes);
  assert.deepEqual(data.axes.columns.values,[1,2,3,4,5]);
  assert.deepEqual(data.axes.rows.map(r=>r.patch.start),['wave','glider','random']);
  assert.equal(Scan.read(file).export(),file);
  data.samples[0].value+=1e-10;
  const check=Scan.read(JSON.stringify(data));
  check.verify();while(check.running)check.step(Infinity);
  assert.equal(check.checks[0].status,'mismatch');
  assert.equal(check.checks.filter(c=>c.status==='match').length,14);
});

test('第八张卡四个变体的 36 帧均与独立盘面相同，答案只计开格，带回固定到第 8 步',()=>{
  assert.equal(Challenge.cards[7].id,'brain-wave');
  for(const [key,birth,answer,dying] of [['default',2,28,22],['counter',2,0,2],['glider',2,2,2],['one',1,12,24]]){
    const session=Challenge.create('brain-wave',key);
    const {study,step}=Study.read(session.recipe);
    assert.equal(study.id,'brain');assert.equal(step,8);assert.equal(study.config.b,birth);
    let cells=new Uint8Array(65*65);
    cells[32*65+32]=cells[33*65+32]=1;
    if(key==='counter')cells[31*65+32]=1;
    if(key==='glider')cells[32*65+31]=cells[33*65+31]=2;
    for(let t=0;t<=8;t++){
      study.seek(t);
      assert.deepEqual(session.frame(t).cells,cells);
      assert.deepEqual(study.history.current[1].cells,cells);
      assert.equal(session.frame(t).on,cells.filter(x=>x===1).length);
      cells=reference(cells,65,birth,true);
    }
    assert.equal(session.frame(8).dying,dying);
    assert.equal(session.revealStep(),8);
    assert.equal(session.evaluate().answer,answer);
    assert.equal(session.score(answer).error,0);
    assert.equal(session.score(0).error,0-answer);
    assert.throws(()=>session.score(1.5));
    if(key==='counter')assert.ok(cells.every(x=>x===0));
  }
});
