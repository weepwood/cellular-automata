'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['core/Grid','core/RuleEngine','core/Automaton','rules/registry','rules/LifeGameRule',
  'templates/library','experiments/Comparison','lab/Experiments','lab/RandomWalk','lab/LSystem','lab/PrimeSpiral','lab/Network','lab/Mobius','lab/RuleAtlas','lab/Witness','lab/Flocks','chaos/Systems',
  'fields/History','fields/Sand','fields/Brain','fields/Fireflies','fields/FireBeats','mathverse/Core','mathverse/Transport','lab/Challenge'])require('../src/'+file);
const C=window.CA.Challenge;

test('全部挑战卡与反例变体的真值精确可复现，盲测状态不改变模型读数',()=>{
  const expected={
    'life-split':{default:3,six:1,counter:0},
    'pendulum-split':{default:156,closer:214,counter:0},
    'fish-order':{default:99,counter:34,mid:66},
    'lorenz-threshold':{default:213,west:134,counter:0},
    'eca-difference':{default:31,earlier:0,edge:1,counter:0},
    'eca-witness':{default:3,later:2,gap:2,single:1,empty:0},
    'sand-loss':{default:4757,counter:0,inward:0,closer:7597},
    'brain-wave':{default:28,counter:0,glider:2,one:12},
    'fire-sync':{default:56,counter:0,coupled:15,strong:6},
    'arrow-turn':{default:-34,reverse:34,counter:0,square:-53,high:-15,back:0},
    'walk-return':{default:2,home:6,ever:10,counter:0},
    'l-system-count':{default:256,earlier:64,distance:81,closed:0,counter:105},
    'prime-count':{default:25,square:30,rise:6,fall:4,euler:40,counter:40},
    'network-cut':{default:2,counter:0,ring:0,open:1,distance:4,other:2},
    'mobius-cut':{default:1,counter:2,ring:2,third:2,turns:4,full:2}
  };
  assert.deepEqual(C.cards.map(c=>c.id),Object.keys(expected));
  for(const card of C.cards){
    assert.deepEqual(card.variants.map(v=>v.key),Object.keys(expected[card.id]));
    for(const variant of card.variants){
      const s=C.create(card.id,variant.key),truth=s.evaluate().answer;
      assert.equal(truth,expected[card.id][variant.key],card.id+'/'+variant.key);
      assert.equal(s.t,0,'新挑战游标必须停在初态');
      assert.equal(s.evaluate(),s.evaluate(),'重复读取使用同一结果对象');
      // 来回拖动、跑过头或负值都应限制在区间内，且读数不变。
      const horizon=card.id==='prime-count'&&variant.event!=='euler'?5:card.horizon;
      assert.equal(s.horizon,horizon);
      s.seek(card.horizon+500);assert.equal(s.t,horizon);
      s.seek(-20);assert.equal(s.t,0);
      assert.equal(s.evaluate().answer,truth);
      const twin=C.create(card.id,variant.key);
      assert.equal(twin.evaluate().answer,truth,'两次独立推演结果一致');
      assert.deepEqual(s.score(truth).verdict,'精确命中');
      assert.equal(s.score(truth).error,0);
    }
  }
});

test('雪崩四题的每一帧与从四邻收沙的独立算法相同，复现配方固定到第 8 步',()=>{
  // 模型从每个格子向外发沙。这里反向逐格收沙，用两次盘点之差核对边界流失。
  const n=101;
  for(const [key,b,closed] of [['default',42,false],['counter',42,true],['inward',26,false],['closer',44,false]]){
    const card=C.create('sand-loss',key);
    const {study,step}=window.CA.Study.read(card.recipe);
    assert.equal(step,8);
    assert.deepEqual(study.config,{a:0,b,closed,start:'flat',seed:42,events:[]});
    const center=50*n+50+b;
    let h=new Uint32Array(n*n).fill(2),previous=44402;
    h[center]+=24000;
    for(let t=0;t<=8;t++){
      let topples=0;
      for(let round=0;t>0&&round<12;round++){
        const out=new Uint32Array(h.length);
        for(let i=0;i<h.length;i++){
          const q=Math.floor(h[i]/4),wall=closed?q:0;
          topples+=q;
          out[i]=h[i]%4+(i<n?wall:Math.floor(h[i-n]/4))+
            (i>=h.length-n?wall:Math.floor(h[i+n]/4))+
            (i%n===0?wall:Math.floor(h[i-1]/4))+
            (i%n===n-1?wall:Math.floor(h[i+1]/4));
        }
        h=out;
      }
      const total=h.reduce((a,b)=>a+b,0),f=card.frame(t);
      assert.equal(f.center,center);
      assert.deepEqual(f.h,h,key+' 第 '+t+' 步');
      assert.deepEqual([f.value,f.total,f.stepLost,f.lost],[topples,total,previous-total,44402-total]);
      previous=total;
    }
    card.seek(2);
    assert.equal(card.revealStep(),8);
    assert.equal(card.evaluate().answer,44402-previous);
    study.seek(step);
    assert.deepEqual(study.history.current[1].h,h);
    assert.equal(study.frames[1][step].lost,card.evaluate().answer);
  }
});

test('雪崩按整粒判分，零流失也是数值，接力文件只携带题目、预测和留言',()=>{
  const session=C.create('sand-loss','counter');
  assert.equal(session.score(1).error,1);
  assert.equal(session.score(100).verdict,'非常接近');
  assert.equal(session.score(101).verdict,'方向有感，数值偏了一点');
  const data={cardId:'sand-loss',variantKey:'counter',senderGuess:0,note:'边缘向外的沙怎么办？'};
  const text=C.serialize(data);
  assert.deepEqual(C.read(text),data);
  const file=JSON.parse(text);
  assert.deepEqual(Object.keys(file).sort(),['card','format','guess','note','variant','version']);
  for(const guess of [-1,0.0000001,1.5,44403,'0']){
    assert.throws(()=>session.score(guess));
    assert.throws(()=>C.serialize({...data,senderGuess:guess}));
    assert.throws(()=>C.read(JSON.stringify({...file,guess})));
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
    for(const {key} of card.variants){
      // 质数题按整数集合大小、网络题按题型限制预测上限。
      const max=card.id==='prime-count'?{default:100,square:121,rise:11,fall:11,euler:40,counter:41}[key]:
        card.id==='network-cut'?{default:3,counter:3,ring:1,open:1,distance:5,other:5}[key]:
        card.id==='mobius-cut'?(key==='turns'||key==='full'?8:3):card.max;
      const challenge={cardId:card.id,variantKey:key,senderGuess:max,note:'再看一行'};
      assert.deepEqual(C.read(C.serialize(challenge)),challenge);
      assert.throws(()=>C.serialize({...challenge,senderGuess:max+card.step}),/预测值/);
    }
    const plain=C.read(C.serialize({cardId:card.id,variantKey:card.variants[0].key}));
    assert.deepEqual(plain,{cardId:card.id,variantKey:card.variants[0].key,senderGuess:null,note:''});
    const full=C.read(C.serialize({cardId:card.id,variantKey:card.variants[1].key,senderGuess:card.id==='mobius-cut'?1:card.min,note:' 试试缩小十倍？ '}));
    assert.deepEqual(full,{cardId:card.id,variantKey:card.variants[1].key,senderGuess:card.id==='mobius-cut'?1:card.min,note:' 试试缩小十倍？ '});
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
  const limit=JSON.stringify(base).padEnd(16384);
  assert.equal(C.read(limit).senderGuess,3);
  assert.throws(()=>C.read(limit+' '),/16384 个字符/);
  assert.throws(()=>C.serialize({cardId:'life-split',senderGuess:99}),/预测值/);
  assert.throws(()=>C.serialize({cardId:'life-split',note:'长'.repeat(121)}),/120/);
});

test('HTML 与脚本片段附言原样作为字符串保留，不产生解析副作用',()=>{
  const note='<img src=x onerror="globalThis.__pwned=1"><script>alert(1)</script>';
  const parsed=C.read(C.serialize({cardId:'fish-order',variantKey:'default',senderGuess:40,note}));
  assert.equal(parsed.note,note);
  assert.equal(globalThis.__pwned,undefined);
});

test('揭晓位置按题意区分首次事件、未触发的观察终点与固定步读数',()=>{
  assert.equal(C.create('pendulum-split','closer').revealStep(),214);
  assert.equal(C.create('life-split','counter').revealStep(),12);
  for(const {key} of C.cards.find(c=>c.id==='fish-order').variants)
    assert.equal(C.create('fish-order',key).revealStep(),120);
  const earlier=C.create('eca-difference','earlier'),later=C.create('eca-difference');
  assert.equal(earlier.revealStep(),31);
  assert.equal(later.revealStep(),32);
  assert.doesNotMatch(earlier.score(12).verdict,/没有发生/);
  assert.doesNotMatch(later.score(0).verdict,/不会发生/);
  assert.throws(()=>later.score(66));
  assert.throws(()=>C.serialize({cardId:'eca-difference',senderGuess:1.5}));
});

test('一位之差的金色标记与整行实测一致，中央 65 格外无遗漏',()=>{
  for(const v of C.cards.find(c=>c.id==='eca-difference').variants){
    const s=C.create('eca-difference',v.key),lab=new window.CA.Study('eca',{b:v.b});
    lab.seek(s.horizon);
    assert.equal(lab.params[0]^lab.params[1],1<<parseInt(v.pattern,2));
    for(let t=0;t<=s.horizon;t++){
      const {a,b,diff}=s.frame(t);
      assert.deepEqual(a,lab.frames[0][t].cells);
      assert.deepEqual(b,lab.frames[1][t].cells);
      const changed=a.reduce((n,c,x)=>n+Number(c!==b[x]),0);
      assert.equal(diff,changed);
      assert.equal(diff,a.slice(96,161).filter((c,x)=>c!==b[96+x]).length);
    }
    assert.equal(s.frame(v.at).diff,s.evaluate().answer);
    assert.equal(s.frame(-1).diff,0);
    assert.equal(s.frame(100).diff,s.frame(32).diff);
  }
  const s=C.create('eca-difference');
  assert.deepEqual([1,2,31,32].map(t=>s.frame(t).diff),[0,1,0,31]);
});

test('找证人卡先猜数量，示例种子的首次分歧在时限内，零亮格和空预测区分保存',()=>{
  const id='eca-witness';
  const card=C.cards.find(c=>c.id===id);
  for(const {key,limit} of card.variants){
    const s=C.create(id,key),{answer,sampleStep}=s.evaluate();
    assert.ok(sampleStep>=1&&sampleStep<=limit);
    assert.equal(s.revealStep(),sampleStep);
    assert.ok(s.task.trySeed(s.task.best.seed).minimal);
    assert.equal(s.frame(0).a.reduce((n,v)=>n+v,0),answer);
    assert.equal(s.frame(sampleStep-1).diff.length,0);
    assert.ok(s.frame(sampleStep).diff.length>0);
    assert.equal(s.t,0);
  }
  const plain={cardId:id,variantKey:'empty'};
  assert.equal(C.read(C.serialize(plain)).senderGuess,null);
  assert.equal(C.read(C.serialize({...plain,senderGuess:0})).senderGuess,0);
  for(const senderGuess of [-1,1.5,10])assert.throws(()=>C.serialize({...plain,senderGuess}));
  assert.throws(()=>C.read(JSON.stringify({...JSON.parse(C.serialize(plain)),seed:'000000000'})));
});

test('事件题猜错发生与否时不报时间差，数值题保留零值与容差',()=>{
  for(const id of ['life-split','pendulum-split','lorenz-threshold']){
    const never=C.create(id,'counter');
    const happens=C.create(id,id==='life-split'?'six':'default');
    for(const result of [never.score(1),happens.score(0)]){
      assert.match(result.verdict,/没有发生|不会发生/);
      assert.equal(result.error,null);
      assert.equal(result.abs,null);
      assert.doesNotMatch(result.text,/偏差|接近/);
    }
    assert.equal(never.score(0).verdict,'精确命中');
    assert.equal(happens.score(happens.evaluate().answer+1).verdict,'非常接近');
  }
  for(const [card,variant] of [['eca-difference','earlier'],['eca-witness','empty']]){
    assert.equal(C.create(card,variant).score(1).error,1);
  }
  assert.equal(C.create('fish-order','counter').score(0).error,-34);
});

test('规则分歧默认题保持原五格斜角种子，图库的 R 五连格首差为另一代',()=>{
  const {Templates,Automaton,RuleRegistry}=window.CA;
  const original=C.create('life-split','default');
  const {a,w,h}=original.frame(0);
  const points=Array.from(a).flatMap((v,i)=>v?[[i%w,Math.floor(i/w)]]:[]);
  assert.deepEqual(points,[[7,4],[6,5],[5,6],[6,6],[7,6]]);
  assert.match(original.variant.label,/五格斜角/);
  assert.match(original.variant.summary,/001 \/ 010 \/ 111/);
  assert.equal(original.evaluate().answer,3);
  const r=Templates.find(t=>t.id==='rpentomino');
  const [left,right]=['B3/S23','B36/S23'].map(rule=>{
    const board=new Automaton(w,h,RuleRegistry.create('life',{rule,wrap:false}));
    for(const [x,y] of r.cells)board.grid.set(x+5,y+4,1);
    return board;
  });
  left.step();right.step();
  assert.deepEqual(left.grid.data,right.grid.data);
  left.step();right.step();
  assert.notDeepEqual(left.grid.data,right.grid.data);
});

test('沿路带回一支箭按有符号整度判分，接力保留负值和零，复现固定终点',()=>{
  const id='arrow-turn';
  assert.equal(C.cards[9].id,id);
  for(const v of C.cards[9].variants){
    const s=C.create(id,v.key),angle=s.frame(s.horizon).angle,answer=s.evaluate().answer;
    assert.equal(s.frame(0).angle,0);
    assert.equal(Math.round(angle*180/Math.PI),answer);
    assert.equal(s.revealStep(),120);
    assert.equal(s.score(0).error,0-answer);
    assert.ok(s.score(answer).text.includes('按 '+(answer>0?'+':'')+answer+'° 判分'));
    if(answer)assert.match(s.score(-answer).verdict,/方向相反/);
    else assert.match(s.score(10).verdict,/方向不变/);
    for(const guess of [-180,-34,0,34,180]){
      const data={cardId:id,variantKey:v.key,senderGuess:guess,note:'先猜转角'};
      const json=C.serialize(data);
      assert.deepEqual(C.read(json),data);
      assert.deepEqual(Object.keys(JSON.parse(json)).sort(),['card','format','guess','note','variant','version']);
    }
    for(const guess of [-181,181,-.5,NaN,'-34']){
      assert.throws(()=>s.score(guess));
      assert.throws(()=>C.serialize({cardId:id,variantKey:v.key,senderGuess:guess}));
    }
  }
  assert.throws(()=>C.create(id,'unknown'));
});

test('第十一张卡按同一组 16 条完整路径判分，奇数步的 0 是条数，接力后按题目步数复现',()=>{
  const id='walk-return',card=C.cards[10];
  assert.equal(card.id,id);
  for(const {key,at,event} of card.variants){
    const s=C.create(id,key);
    const {study,step}=window.CA.Study.read(s.recipe);
    assert.equal(study.id,'random-walk');
    assert.equal(study.config.dimension,1);
    assert.equal(step,at);assert.equal(s.revealStep(),at);
    for(let t=0;t<=4;t++){
      const frame=s.frame(t),truth=window.CA.randomWalk.exact(1,t);
      const n=truth[event==='ever'?'returned':event];
      assert.equal(frame.routes.length,16);
      assert.ok(frame.routes.every(r=>r.points.length===t+1));
      assert.equal(frame.count,Number(n)*2**(4-t));
      assert.equal(frame.routes.filter(p=>p.hit).length,frame.count);
    }
    const answer=s.frame(at).count;
    assert.equal(s.score(answer).verdict,'精确命中');
    assert.equal(s.score(1).error,1-answer);
    const relay={cardId:id,variantKey:key,senderGuess:answer,note:'请逐条数'};
    assert.deepEqual(C.read(C.serialize(relay)),relay);
    for(const n of [1.3,-1,17])assert.throws(()=>s.score(n));
  }
});

test('15 张卡的 66 组起题都只改一个条件，追问由原模型复算，预告仅含条件',()=>{
  const expected={
    'life-split':{default:0,six:0,counter:3},
    'pendulum-split':{default:214,closer:156,counter:156},
    'fish-order':{default:34,counter:99,mid:34},
    'lorenz-threshold':{default:0,west:213,counter:213},
    'eca-difference':{default:0,earlier:31,edge:31,counter:31},
    'eca-witness':{default:2,later:3,gap:3,single:3,empty:3},
    'sand-loss':{default:0,counter:4757,inward:4757,closer:4757},
    'brain-wave':{default:0,counter:28,glider:28,one:28},
    'fire-sync':{default:6,counter:15,coupled:0,strong:56},
    'arrow-turn':{default:34,reverse:-34,counter:-34,square:-34,high:-34,back:-34},
    'walk-return':{default:6,home:2,ever:6,counter:8},
    'l-system-count':{default:64,earlier:256,distance:256,closed:105,counter:0},
    'prime-count':{default:30,square:25,rise:4,fall:6,euler:40,counter:40},
    'network-cut':{default:0,counter:2,ring:1,open:0,distance:2,other:4},
    'mobius-cut':{default:2,counter:1,ring:1,third:1,turns:2,full:4}
  };
  // 独立比较原始模型参数，排除变体标题、说明、标签和派生的文字。
  function parameters(id,v){
    if(id==='arrow-turn')return window.MV.transport.preset(v.key);
    const fields=['ruleA','ruleB','six','b','seed','start','at','a','limit','closed','event','axiom','angle','cut'];
    return Object.fromEntries(fields.map(k=>[k,v[k]]));
  }
  assert.deepEqual(C.cards.map(c=>c.id),Object.keys(expected));
  let total=0;
  for(const {id,variants} of C.cards){
    assert.deepEqual(variants.map(v=>v.key),Object.keys(expected[id]));
    for(const v of variants){
      const plan=C.followUpPlan(id,v.key);
      assert.deepEqual(Object.keys(plan).sort(),['change','fixed','variable']);
      assert.ok(plan.fixed&&plan.change.startsWith(plan.variable)&&plan.change.includes(' → '));
      assert.doesNotMatch(JSON.stringify(plan),/实测|答案|命中|首次达到|流失为零|转角变号|已同步/);
      const s=C.followUp(id,v.key),twin=C.followUp(id,v.key);
      const a=parameters(id,v),b=parameters(id,s.variant);
      assert.equal(Object.keys(a).filter(k=>a[k]!==b[k]).length,1,id+'/'+v.key);
      assert.equal(s.id,id);assert.notEqual(s.variant.key,v.key);
      assert.equal(s.t,0);
      const answer=expected[id][v.key];
      assert.equal(s.evaluate().answer,answer,id+'/'+v.key);
      s.seek(s.horizon);s.seek(0);
      assert.equal(twin.evaluate().answer,answer);
      assert.equal(s.score(answer).verdict,'精确命中');
      assert.ok(s.evaluate().lesson&&s.evaluate().explain&&s.evaluate().boundary);
      if(s.recipe){
        const {study,step}=window.CA.Study.read(s.recipe);
        assert.equal(study.id,s.card.modelId);assert.equal(step,s.revealStep());
      }
      total++;
    }
  }
  assert.equal(total,66);
  assert.throws(()=>C.followUp('life-split','missing'));
  assert.throws(()=>C.followUpPlan('missing'));
});

test('追问保留原统计时刻、阈值、方向符号和零值语义',()=>{
  const walk=C.followUp('walk-return','home');
  assert.equal(walk.variant.event,'first');
  assert.equal(walk.frame(4).count,2);
  assert.deepEqual(walk.frame(4).routes.map(r=>r.points),C.create('walk-return','home').frame(4).routes.map(r=>r.points));
  const odd=C.followUp('walk-return','counter');
  assert.equal(odd.revealStep(),3);
  assert.match(odd.evaluate().boundary,/4\/8 和 8\/16/);
  const six=C.followUp('life-split','six');
  assert.equal(six.w,9);assert.deepEqual(six.frame(0).a,C.create('life-split','six').frame(0).a);
  const sealed=C.followUp('sand-loss');
  for(let t=0;t<=8;t++)assert.equal(sealed.frame(t).lost,0);
  assert.equal(sealed.score(1).error,1);
  assert.equal(sealed.revealStep(),8);
  for(const key of ['default','counter','coupled','strong']){
    const fire=C.followUp('fire-sync',key);
    const {study}=window.CA.Study.read(fire.recipe);
    // 相位图的采样值保留六位。判分应对照模型中尚未舍入的集中度。
    const first=Array.from({length:120},(_,i)=>i+1).find(t=>{
      study.seek(t);
      return study.history.current[1].order>=.90;
    });
    assert.equal(fire.evaluate().answer,first??0);
    assert.equal(fire.revealStep(),first??120);
  }
  const reversed=C.followUp('arrow-turn');
  assert.equal(reversed.evaluate().answer,-C.create('arrow-turn').evaluate().answer);
  assert.equal(reversed.score(-34).verdict,'转角方向相反');
  const seed=C.followUp('eca-witness');
  assert.equal(seed.task.best.count,2);
  assert.equal(seed.task.best.first.t,2);
});

test('旧六字段接力与可选两问邀请严格往返，不接收答案、进度或自选追问',()=>{
  const old={format:'oc-challenge',version:1,card:'walk-return',variant:'home',guess:0,note:'再看一次'};
  const data=C.read(JSON.stringify(old));
  assert.deepEqual(data,{cardId:'walk-return',variantKey:'home',senderGuess:0,note:'再看一次'});
  assert.deepEqual(JSON.parse(C.serialize(data)),old);
  for(const followUp of [true,false]){
    const relay={...old,followUp};
    assert.deepEqual(C.read(JSON.stringify(relay)),{...data,followUp});
    assert.deepEqual(JSON.parse(C.serialize({...data,followUp})),relay);
    for(const field of ['answer','followGuess','completed','second','step','key'])
      assert.throws(()=>C.read(JSON.stringify({...relay,[field]:1})));
  }
  for(const followUp of ['default',null,0,1,{answer:2},[]]){
    assert.throws(()=>C.read(JSON.stringify({...old,followUp})));
    assert.throws(()=>C.serialize({...data,followUp}));
  }
  assert.throws(()=>C.read(JSON.stringify({...old,variant:'ever3'})));
});
