'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const name of ['Experiments','RuleAtlas','Witness'])require('../src/lab/'+name);
const W=window.CA.Witness;
const seeds=Array.from({length:512},(_,n)=>n.toString(2).padStart(9,'0'));
const pop=s=>s.replaceAll('0','').length;

// 独立逐字符取邻域，避免用被测的 key 或 minimum 计算预期结果。
function next(seed,rule){
  const padded='0'+seed+'0';
  return Array.from(seed,(_,i)=>(rule>>parseInt(padded.slice(i,i+3),2))&1).join('');
}

test('90 与 218 从单点一致，连续三格在首步中央分歧，双格到第二步才分开',()=>{
  const first=W.task(90,218,1),later=W.task(90,218,8);
  assert.equal(first.trySeed('000010000').first,null);
  const triple=first.trySeed('000111000');
  assert.equal(triple.minimal,true);
  assert.deepEqual(triple.first,{t:1,x:4,neighborhood:'111',a:0,b:1});
  assert.deepEqual(triple.rows[1].diff,[4]);
  assert.equal(first.trySeed('011100000').minimal,true,'接受平移');
  const extra=first.trySeed('011110000');
  assert.ok(extra.success&&!extra.minimal);
  assert.deepEqual(extra.rows[1].diff,[2,3]);
  const pair=first.trySeed('000011000');
  assert.equal(pair.first.t,2);
  assert.ok(!pair.success&&!pair.minimal);
  assert.equal(later.trySeed(pair.seed).minimal,true);
  assert.equal(later.trySeed(triple.seed).minimal,false);
  assert.equal(first.best.count,3);
  assert.equal(later.best.count,2);
  assert.equal(later.best.lighter,10);
  for(const seed of seeds)if(pop(seed)<3)assert.equal(first.trySeed(seed).success,false);
});

test('全部单比特规则对，正反两个方向都能构造出理论最小三格邻域',()=>{
  for(let a=0;a<256;a++)for(let bit=0;bit<8;bit++){
    const b=a^(1<<bit),pattern=bit.toString(2).padStart(3,'0');
    const best=W.minimum(a,b);
    assert.equal(best.count,pop(pattern));
    assert.equal(best.seed.slice(3,6),pattern);
    assert.equal(best.first.t,1);
    assert.equal(best.first.neighborhood,pattern);
    assert.equal(best.first.a,(a>>bit)&1);
    assert.equal(best.first.b,(b>>bit)&1);
    assert.ok(best.rows[1].diff.includes(4));
  }
});

test('空盘可以是最小证人，等规则没有证人，边缘格的邻域固定补零',()=>{
  const zero=W.task(90,91,1),result=zero.trySeed(W.empty);
  assert.equal(zero.best.count,0);
  assert.equal(result.minimal,true);
  assert.deepEqual(result.rows[1].diff,[0,1,2,3,4,5,6,7,8]);
  assert.equal(result.first.x,0);
  assert.equal(W.run(90,94,'100000000').first.neighborhood,'010');
  assert.equal(W.run(90,94,'000000001').first.x,8);
  for(let a=0;a<256;a++)for(const limit of [1,8])assert.equal(W.minimum(a,a,limit),null);
  const equal=W.task(90,90,8);
  for(const seed of seeds){
    const run=equal.trySeed(seed);
    assert.equal(run.first,null);
    assert.ok(!run.success&&!run.minimal);
  }
});

test('首差与九行对照逐格正确，8 步最小值与独立穷举一致，覆盖多位差异',()=>{
  for(const [a,b] of [[90,218],[90,122],[90,18],[90,26],[90,82],[90,146],[90,154],[90,210],[30,86],[91,219],[0,255]]){
    let min=Infinity,immediate=Infinity;
    for(const seed of seeds){
      const {rows,first}=W.run(a,b,seed);
      let x=seed,y=seed,firstStep=null;
      for(let t=0;t<=8;t++){
        assert.equal(rows[t].a.join(''),x);
        assert.equal(rows[t].b.join(''),y);
        const diff=Array.from(x,(_,i)=>i).filter(i=>x[i]!==y[i]);
        assert.deepEqual(rows[t].diff,diff);
        if(diff.length&&firstStep===null){
          firstStep=t;
          assert.equal(first.x,diff[0]);
          min=Math.min(min,pop(seed));
          if(t===1)immediate=Math.min(immediate,pop(seed));
        }
        x=next(x,a);y=next(y,b);
      }
      assert.equal(first?.t??null,firstStep);
    }
    const best=W.minimum(a,b,8);
    assert.equal(best.count,min);
    assert.equal(best.lighter,seeds.filter(seed=>pop(seed)<min).length);
    assert.equal(W.minimum(a,b,1).count,immediate);
  }
});

test('证人实验拒绝无效规则、种子和观察范围',()=>{
  for(const n of [-1,256,.5,'90',NaN,null]){
    assert.throws(()=>W.minimum(n,90));
    assert.throws(()=>W.run(90,n,W.empty));
  }
  for(const seed of ['','00000000','1000000000','000000002',511,null,[]])
    assert.throws(()=>W.run(90,218,seed));
  for(const n of [0,2,-1,9,'1'])assert.throws(()=>W.minimum(90,218,n));
});

test('差一位的全部规则对在 8 步内的最小值与 512 种初态全扫一致',()=>{
  // 每对规则共享已枚举的单侧转移表，避免为每个种子重复生成同一行。
  const transitions=Array.from({length:256},(_,rule)=>
    Uint16Array.from(seeds,s=>parseInt(next(s,rule),2)));
  const population=seeds.map(pop);
  for(let a=0;a<256;a++)for(let bit=0;bit<8;bit++){
    const b=a^(1<<bit);
    if(a>b)continue;
    let min=Infinity;
    for(let n=0;n<seeds.length;n++){
      let x=n,y=n;
      for(let t=1;t<=8;t++){
        x=transitions[a][x];y=transitions[b][y];
        if(x!==y){min=Math.min(min,population[n]);break;}
      }
    }
    for(const [left,right] of [[a,b],[b,a]]){
      const best=W.minimum(left,right,8);
      assert.equal(best.count,min,'规则 '+left+' / '+right);
      assert.ok(best.first.t>=1&&best.first.t<=8);
    }
  }
});
