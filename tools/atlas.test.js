'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','lab/RuleAtlas'])require('../src/'+file);
const {ruleAtlas:atlas,Study}=window.CA;

test('一维图鉴枚举全部规则，单比特和镜像对称分组按真值表核对',()=>{
  assert.deepEqual(atlas.list(),Array.from({length:256},(_,i)=>i));
  assert.equal(atlas.base,90);
  const distance=r=>(r^90).toString(2).replaceAll('0','').length;
  assert.deepEqual(atlas.list('one'),atlas.list().filter(r=>distance(r)===1));
  assert.equal(atlas.list('one').length,8);
  assert.equal(atlas.mirror(30),86);
  const symmetric=[];
  for(const rule of atlas.list()){
    const mirror=atlas.mirror(rule);
    assert.equal(atlas.mirror(mirror),rule);
    for(let i=0;i<8;i++){
      const j=parseInt(atlas.bits(i).split('').reverse().join(''),2);
      assert.equal((rule>>i)&1,(mirror>>j)&1);
    }
    if(rule===mirror)symmetric.push(rule);
  }
  assert.equal(symmetric.length,64);
  assert.deepEqual(atlas.list('symmetric'),symmetric);
});

test('同图异规的可达邻域判据与全部 256 组 128 步逐格对照相符',()=>{
  const same=[];
  for(const rule of atlas.list()){
    const study=new Study('eca',{b:rule});
    study.seek(128);
    if(!study.diff&&rule!==90)same.push(rule);
  }
  assert.deepEqual(same,[18,26,82,146,154,210,218]);
  assert.deepEqual(atlas.list('same'),same);
  const changed=atlas.list('same');
  changed.pop();
  assert.deepEqual(atlas.list('same'),same,'筛选结果不共享可变数组');
});

test('缩略图为原宽度的中心裁片，镜像反转后每一行都相同',()=>{
  for(const rule of atlas.list()){
    const thumb=atlas.thumbnail(rule),reflection=atlas.thumbnail(atlas.mirror(rule));
    const study=new Study('eca',{b:rule});
    study.seek(32);
    assert.equal(thumb.length,33);
    for(let t=0;t<=32;t++){
      assert.deepEqual(thumb[t],study.frames[1][t].cells.slice(96,161));
      assert.deepEqual(thumb[t],reflection[t].reverse());
    }
  }
});

test('首差给出最左侧证据，含 000 出生的边界与不同规则在单点初态下的重合',()=>{
  for(const [rule,expected] of [[90,null],[218,null],[91,{t:1,x:0,neighborhood:'000'}],
    [94,{t:1,x:128,neighborhood:'010'}],[122,{t:2,x:128,neighborhood:'101'}]]){
    const {rows,first}=atlas.compare(rule);
    assert.equal(rows.length,129);
    assert.deepEqual(first,expected);
    for(const {a,b,diff} of rows)assert.equal(diff,a.filter((cell,x)=>cell!==b[x]).length);
  }
  assert.throws(()=>atlas.compare(-1));
  assert.throws(()=>atlas.compare(256));
  assert.throws(()=>atlas.compare(90,129));
});
