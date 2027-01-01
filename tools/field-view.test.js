'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for(const file of ['ui/Keyboard','experiments/Comparison','lab/Experiments','fields/History','fields/Sand','fields/Brain','fields/Diffusion','fields/FieldView'])
  require('../src/'+file);
const {Study,FieldView}=window.CA;

function fixture(study){
  const nodes=new Map();
  global.document={getElementById(id){
    if(!nodes.has(id))nodes.set(id,{});
    return nodes.get(id);
  }};
  const lab={
    app:{pause(){}},study,active:true,views:[],draw(){},
    advance(){this.study.seek(this.study.t+1);},
    update(patch){
      const t=this.study.t;
      this.study=this.study.change(patch);
      this.study.seek(t);
    }
  };
  const view=new FieldView(lab);
  view.v={seed:true,zoom:1,layer:0,x:0,y:0,pick:null};
  return {lab,view,nodes};
}

test('沙堆回看后新投一粒，覆盖同一时刻的旧落点，保留过去并清掉未来',()=>{
  const events=[{at:0,x:5,y:5},{at:4,x:1,y:1},{at:9,x:6,y:6}];
  const study=new Study('sand',{events});
  const {view,nodes,lab}=fixture(study);
  study.seek(18);
  const original=study.export();
  study.seek(4);study.seek(18);
  assert.equal(study.export(),original,'仅回看保留原操作');
  study.seek(4);
  view.tap([[2,2]]);
  assert.equal(study.t,5);
  assert.deepEqual(study.config.events,[events[0],{at:4,x:2,y:2}]);
  assert.equal(study.history.marks.has(16),false);
  for(const side of study.frames){
    assert.equal(side.length,6);
    assert.equal(side[5].total+side[5].lost,side[0].total+2);
  }
  const copy=Study.read(study.export()).study;
  study.seek(18);copy.seek(18);
  assert.deepEqual(study.history.current,copy.history.current);
  nodes.get('field-undo').onclick();
  assert.deepEqual(lab.study.config.events,[events[0]]);
  for(const row of lab.study.frames)assert.equal(row[18].total+row[18].lost,row[0].total+1);
});

test('反应扩散回到初态再画一笔，同一笔多点与笔刷半径可复现、一起撤回',()=>{
  const study=new Study('rd',{start:'empty',events:[{at:0,x:1,y:1}]});
  const {view,nodes,lab}=fixture(study);
  study.seek(1);study.seek(0);
  view.tap([[3,4],[8,9]]);
  assert.deepEqual(study.config.events,[{at:0,x:3,y:4,r:4},{at:0,x:8,y:9,r:4}]);
  const copy=Study.read(study.export()).study;
  copy.seek(1);
  assert.deepEqual(study.history.current,copy.history.current);
  nodes.get('field-undo').onclick();
  assert.deepEqual(lab.study.config.events,[]);
});

function gestures(id){
  const setup=fixture(new Study(id)),handlers={},captures=[];
  const canvas={
    fieldProjection:{base:1,z:1,world:(x,y)=>[x,y]},
    addEventListener(type,fn){handlers[type]=fn;},
    setPointerCapture(pointer){captures.push(pointer);},
    getBoundingClientRect(){return {left:10,top:5};}
  };
  window.addEventListener=(type,fn)=>{handlers[type]=fn;};
  setup.view.bind(canvas);
  function send(type,x=4,options={}){
    handlers[type]({pointerType:'touch',pointerId:7,isPrimary:true,button:0,clientX:10+x,clientY:23,
      preventDefault(){},...options});
  }
  return {...setup,send,captures};
}

test('场画布手指连续播种只提交一笔，非主要指针抬起不抢占，取消和失焦不提交',()=>{
  const {send,captures,lab}=gestures('rd');
  for(const cancel of ['pointercancel','lostpointercapture','blur','pointerdown']){
    send('pointerdown');send('pointermove',24);
    send(cancel,24,cancel==='pointerdown'?{pointerId:8,isPrimary:false}:{});
    send('pointerup',24);
    assert.equal(lab.study.t,0,cancel);
  }
  send('pointerdown');
  send('pointerup',4,{pointerId:8});
  send('pointermove',24);send('pointerup',24);send('lostpointercapture');
  assert.ok(captures.every(id=>id===7));
  assert.equal(captures.length,5);
  assert.equal(lab.study.t,1);
  assert.deepEqual(lab.study.config.events.map(e=>e.x),[4,8,12,16,20,24]);
});

test('鼠标取样、触笔平移、旋转和键盘操作独立，切换或重算不会误投',()=>{
  const {send,lab,view}=gestures('sand');
  view.v.seed=false;
  send('pointerdown',4,{pointerType:'mouse'});send('pointerup',4,{pointerType:'mouse'});
  assert.deepEqual(view.v.pick,[4,18]);
  send('pointerdown',4,{pointerType:'pen'});send('pointermove',12,{pointerType:'pen'});send('pointerup',12);
  assert.equal(view.v.x,8);
  send('keydown',0,{code:'KeyD',ctrlKey:true});
  assert.deepEqual(view.v.pick,[4,18]);
  send('keydown',0,{code:'KeyD'});
  assert.deepEqual(view.v.pick,[5,18]);
  view.v.seed=true;
  send('pointerdown');lab.update({b:12});send('pointerup');
  assert.equal(lab.study.t,0);
  send('keydown',0,{key:'Enter'});
  assert.deepEqual(lab.study.config.events,[{at:0,x:5,y:18}]);
  require('../src/chaos/Systems');
  const rot=gestures('lorenz');
  rot.view.v.seed=false;
  rot.send('pointerdown');rot.send('pointermove',54);rot.send('pointerup',54);
  assert.equal(rot.view.v.yaw,-.27+50*.008);
  assert.equal(rot.view.v.pick,null);
});

test('三态拖绘时反复经过同一排不会耗尽格数上限或截断笔尾',()=>{
  const {send,lab}=gestures('brain');
  send('pointerdown',0);
  for(let i=0;i<40;i++){
    send('pointermove',64);
    send('pointermove',0);
  }
  send('pointerup',0,{clientY:24});
  const line=Array.from({length:65},(_,x)=>18*65+x);
  assert.deepEqual(lab.study.config.events,[{at:0,state:1,cells:[...line,19*65]}]);
  send('pointerdown',5,{clientY:10005});
  send('pointerup',5,{clientY:-9995});
  assert.deepEqual(lab.study.config.events[1].cells,Array.from({length:65},(_,i)=>(64-i)*65+5));
});

test('三态触摸画笔在当前帧连线，同步落到双侧，多次点按可逐笔撤回',()=>{
  const {send,lab,view,nodes}=gestures('brain');
  lab.study.seek(16);
  for(const cancel of ['pointercancel','lostpointercapture','blur','pointerdown']){
    send('pointerdown');send('pointermove',14);
    send(cancel,14,cancel==='pointerdown'?{isPrimary:false,pointerId:11}:{});
    send('pointerup',20);
    assert.equal(lab.study.config.events.length,0,cancel);
  }
  send('pointerdown');send('pointermove',10);send('pointerup',14);
  const line=Array.from({length:11},(_,i)=>18*65+4+i);
  assert.deepEqual(lab.study.config.events,[{at:16,state:1,cells:line}]);
  assert.equal(lab.study.t,16);
  for(const frame of lab.study.history.current)assert.ok(line.every(i=>frame.cells[i]===1));
  view.v.pen=2;
  send('pointerdown',8);send('pointerup',8);
  view.v.pen=0;
  send('pointerdown',8);send('pointerup',8);
  for(const expected of [0,2,1]){
    assert.equal(lab.study.t,16);
    for(const frame of lab.study.history.current)assert.equal(frame.cells[line[4]],expected);
    nodes.get('field-undo').onclick();
  }
  assert.equal(lab.study.config.events.length,0);
  const original=new Study('brain');original.seek(16);
  assert.deepEqual(lab.study.history.current,original.history.current);
  send('keydown',0,{code:'KeyD',key:'d'});
  view.v.pen=2;
  send('keydown',0,{code:'Enter',key:'Enter'});
  assert.deepEqual(lab.study.config.events,[{at:16,state:2,cells:[32*65+33]}]);
});
