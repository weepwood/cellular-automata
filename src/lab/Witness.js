/** 九格证人实验。初态用从左到右的 9 位字符串表示，边界外始终为零。 */
(function(CA){
  'use strict';
  const spec=CA.models.get('eca'),bits=CA.ruleAtlas.bits;
  const width=9,horizon=8,center=width>>1;
  const empty='0'.repeat(width);
  const count=seed=>seed.split('1').length-1;
  const span=seed=>seed.includes('1')?seed.lastIndexOf('1')-seed.indexOf('1')+1:0;
  const offset=seed=>Math.abs(seed.indexOf('1')+seed.lastIndexOf('1')-2*center);
  const order=(a,b)=>count(a)-count(b)||span(a)-span(b)||offset(a)-offset(b);
  const validRule=r=>Number.isInteger(r)&&r>=0&&r<=255;
  function check(a,b){
    if(!validRule(a)||!validRule(b))throw Error('规则编号应为 0 到 255 的整数。');
  }

  function run(a,b,seed){
    check(a,b);
    if(typeof seed!=='string'||!/^[01]{9}$/.test(seed))throw Error('种子必须是九个 0 或 1。');
    let left={cells:Uint8Array.from(seed)},right=left,first=null;
    const rows=[{a:left.cells,b:right.cells,diff:[]}];
    for(let t=1;t<=horizon;t++){
      left=spec.next(left,a);
      right=spec.next(right,b);
      const diff=[];
      for(let x=0;x<width;x++)if(left.cells[x]!==right.cells[x])diff.push(x);
      if(!first&&diff.length){
        const x=diff[0];
        first={t,x,neighborhood:bits(spec.key(rows[t-1].a,x)),a:left.cells[x],b:right.cells[x]};
      }
      rows.push({a:left.cells,b:right.cells,diff});
    }
    return {seed,count:count(seed),rows,first};
  }

  // 首步只读初态。让任意一位输出不同的邻域出现在中间，其余全暗即可达到下界。
  function direct(a,b){
    check(a,b);
    const seeds=[];
    for(let i=0;i<8;i++)if(((a^b)>>i)&1)seeds.push('000'+bits(i)+'000');
    return seeds.sort(order)[0]??null;
  }

  // 允许多步时，所需邻域可以后来长出。按亮格数从小到大试，平手优先短而居中的种子。
  let candidates;
  function minimum(a,b,limit=1){
    if(limit!==1&&limit!==horizon)throw Error('请选择首步或 8 步内。');
    const seed=direct(a,b);
    if(seed===null)return null;
    if(limit===1)return run(a,b,seed);
    if(!candidates)candidates=Array.from({length:2**width},(_,n)=>n.toString(2).padStart(width,'0')).sort(order);
    let lighter=0,previous=0;
    for(const [i,initial] of candidates.entries()){
      const trial=run(a,b,initial);
      if(trial.count!==previous){
        lighter=i;previous=trial.count;
      }
      if(trial.first)return {...trial,lighter};
    }
  }

  // 最小只按初始亮格数判定，镜像、移位和同样多的其他构造都接受。
  function task(a,b,limit){
    const best=minimum(a,b,limit);
    function trySeed(seed){
      const trial=run(a,b,seed);
      const success=!!trial.first&&trial.first.t<=limit;
      return {...trial,success,minimal:success&&trial.count===best.count};
    }
    return {a,b,limit,best,trySeed};
  }
  CA.Witness={width,horizon,empty,run,minimum,task};
})(window.CA=window.CA||{});
