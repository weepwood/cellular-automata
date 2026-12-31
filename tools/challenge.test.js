'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['core/Grid','core/RuleEngine','core/Automaton','rules/registry','rules/LifeGameRule',
  'lab/Experiments','lab/Flocks','chaos/Systems','lab/Challenge'])require('../src/'+file);
const C=window.CA.Challenge;

test('四张挑战卡与反例变体的真值精确可复现，盲测状态不改变模型读数',()=>{
  const expected={
    'life-split':{default:3,six:1,counter:0},
    'pendulum-split':{default:156,closer:214,counter:0},
    'fish-order':{default:99,counter:34,mid:66},
    'lorenz-threshold':{default:213,west:134,counter:0}
  };
  assert.equal(C.cards.length,4);
  for(const card of C.cards){
    for(const variant of card.variants){
      const s=C.create(card.id,variant.key),truth=s.evaluate().answer;
      assert.equal(truth,expected[card.id][variant.key],card.id+'/'+variant.key);
      assert.equal(s.t,0,'新挑战游标必须停在初态');
      assert.equal(s.evaluate(),s.evaluate(),'重复读取使用同一结果对象');
      // 来回拖动、跑过头或负值都应限制在区间内，且读数不变。
      s.seek(card.horizon+500);assert.equal(s.t,card.horizon);
      s.seek(-20);assert.equal(s.t,0);
      assert.equal(s.evaluate().answer,truth);
      const twin=C.create(card.id,variant.key);
      assert.equal(twin.evaluate().answer,truth,'两次独立推演结果一致');
      assert.deepEqual(s.score(truth).verdict,'精确命中');
      assert.equal(s.score(truth).error,0);
    }
  }
});

test('判分覆盖偏差方向、容差和零答案反例，非法预测被拒绝',()=>{
  const s=C.create('pendulum-split','closer'); // answer 214, tolerance 12
  assert.equal(s.score(214).verdict,'精确命中');
  assert.equal(s.score(226).verdict,'非常接近');
  assert.equal(s.score(260).verdict,'方向有感，数值偏了一点');
  assert.equal(s.score(10).verdict,'直觉与实测相差较远，正好看看原因');
  const zero=C.create('life-split','counter');
  assert.match(zero.score(5).verdict,/没有发生/);
  assert.match(zero.score(0).text,/精确命中/);
  for(const bad of [-1,301,2.5,NaN,Infinity,'3',null])assert.throws(()=>s.score(bad));
});

test('挑战 JSON 规范序列化与往返一致，未附预测和带预测均可读回',()=>{
  for(const card of C.cards){
    const plain=C.read(C.serialize({cardId:card.id,variantKey:card.variants[0].key}));
    assert.deepEqual(plain,{cardId:card.id,variantKey:card.variants[0].key,senderGuess:null,note:''});
    const full=C.read(C.serialize({cardId:card.id,variantKey:card.variants[1].key,senderGuess:card.min,note:' 试试缩小十倍？ '}));
    assert.deepEqual(full,{cardId:card.id,variantKey:card.variants[1].key,senderGuess:card.min,note:' 试试缩小十倍？ '});
  }
});

test('挑战 JSON 严格拒绝坏版本、未知变体、越界预测、多余字段与超限文本',()=>{
  const base={format:'oc-challenge',version:1,card:'life-split',variant:'default',guess:3,note:'hi'};
  const bad=[
    '', '   ', 'not json', JSON.stringify(null), JSON.stringify([base]),
    JSON.stringify({...base,format:'other'}), JSON.stringify({...base,version:2}),
    JSON.stringify({...base,card:'missing'}), JSON.stringify({...base,variant:'other'}),
    JSON.stringify({...base,guess:-1}), JSON.stringify({...base,guess:13}), JSON.stringify({...base,guess:1.5}),
    JSON.stringify({...base,guess:'3'}), JSON.stringify({...base,note:123}), JSON.stringify({...base,note:'x'.repeat(121)}),
    JSON.stringify({...base,extra:1}), JSON.stringify({card:'life-split',variant:'default'}),
    ' '.repeat(20000)
  ];
  for(const text of bad)assert.throws(()=>C.read(text),undefined,'应当拒绝: '+String(text).slice(0,60));
  assert.throws(()=>C.serialize({cardId:'life-split',senderGuess:99}),/预测值/);
  assert.throws(()=>C.serialize({cardId:'life-split',note:'长'.repeat(121)}),/120/);
});

test('HTML 与脚本片段附言原样作为字符串保留，不产生解析副作用',()=>{
  const note='<img src=x onerror="globalThis.__pwned=1"><script>alert(1)</script>';
  const parsed=C.read(C.serialize({cardId:'fish-order',variantKey:'default',senderGuess:40,note}));
  assert.equal(parsed.note,note);
  assert.equal(globalThis.__pwned,undefined);
});
