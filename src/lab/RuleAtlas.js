/** 一维元胞规则图鉴。共用实验台的单点初态、固定边界和逐行更新。 */
(function(CA){
  'use strict';
  const spec=CA.models.get('eca'),base=spec.a;
  const rules=Array.from({length:spec.max+1},(_,i)=>i);
  const bits=n=>n.toString(2).padStart(3,'0');

  // 镜像交换邻域的左右格，中心格与输出值不变。
  function mirror(rule){
    let result=0;
    for(let i=0;i<8;i++){
      const j=((i&1)<<2)|(i&2)|(i>>2);
      result|=((rule>>i)&1)<<j;
    }
    return result;
  }

  // 只需检查 A 实际读取的规则位。若这些输出相同，由相同初态逐行归纳可知 B 全程相同。
  let used;
  function observed(){
    if(used!==undefined)return used;
    let row=spec.init();
    used=0;
    for(let t=0;t<spec.limit;t++){
      for(let x=0;x<row.cells.length;x++)used|=1<<spec.key(row.cells,x);
      row=spec.next(row,base);
    }
    return used;
  }

  function list(filter='all'){
    const tests={
      all:()=>true,
      one:r=>{const diff=r^base;return diff!==0&&(diff&(diff-1))===0;},
      same:r=>r!==base&&((r^base)&observed())===0,
      symmetric:r=>mirror(r)===r
    };
    return rules.filter(tests[filter]);
  }

  // 缩略图先在原宽度演化，再裁出中间 65 格。000 → 1 的规则也沿用原边界。
  function thumbnail(rule){
    let row=spec.init();
    const mid=row.cells.length>>1,rows=[];
    for(let t=0;t<=32;t++){
      if(t)row=spec.next(row,rule);
      rows.push(row.cells.slice(mid-32,mid+33));
    }
    return rows;
  }

  function compare(rule,steps=spec.limit){
    const study=new CA.Study('eca',{b:rule});
    study.seek(steps);
    const rows=study.frames[0].map((f,t)=>{
      const a=f.cells,b=study.frames[1][t].cells;
      let diff=0;
      for(let x=0;x<a.length;x++)diff+=a[x]^b[x];
      return {a,b,diff};
    });
    if(!study.diff)return {rows,first:null};
    const {t,x}=study.diff;
    return {rows,first:{t,x,neighborhood:bits(spec.key(rows[t-1].a,x))}};
  }

  CA.ruleAtlas={base,bits,mirror,list,thumbnail,compare};
})(window.CA=window.CA||{});
