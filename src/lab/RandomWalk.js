/** 简单对称随机游走。精确计数、伪随机抽样和四步枚举互相独立。 */
(function(CA){
  'use strict';
  const limit=256,maxSamples=32768;
  const {labInteger:integer,checkLab:check}=CA;
  const central=[1n];
  for(let k=1;k<=limit/2;k++)central.push(central[k-1]*BigInt(4*k-2)/BigInt(k));

  // 2k 步闭路。三维先指定其中 2j 步走在 xy 面内，其余步只沿 z 轴。
  function loops(d,k){
    if(d===1)return central[k];
    if(d===2)return central[k]**2n;
    let choose=1n,count=0n;
    for(let j=0;j<=k;j++){
      count+=choose*central[j]**2n*central[k-j];
      if(j<k)choose=choose*BigInt((2*k-2*j)*(2*k-2*j-1))/BigInt((2*j+1)*(2*j+2));
    }
    return count;
  }
  const tables=[[],[],[]];
  function exact(d,t){
    check(integer(d,1,3)&&integer(t,0,limit));
    const rows=tables[d-1],base=BigInt(2*d);
    while(rows.length<=t){
      const n=rows.length,prev=rows[n-1],total=n?prev.total*base:1n;
      const home=n%2?0n:loops(d,n/2);
      // 首次返回发生于 i 的闭路，后半段可以接任意 n-i 步闭路。
      let first=n?home:0n;
      if(n%2===0)for(let i=2;i<n;i+=2)first-=rows[i].first*rows[n-i].home;
      const returned=n?prev.returned*base+first:0n;
      const ratio=count=>Number(count)/Number(total);
      rows.push(Object.freeze({total,home,first,returned,
        pHome:ratio(home),pFirst:ratio(first),pReturned:ratio(returned)}));
    }
    return rows[t];
  }

  // 32 位整数混合。每条路径各有一个状态，增加样本不会改动前面的轨迹。
  const {imul}=Math;
  function mix(x){
    x=imul(x^(x>>>16),0x21f0aaad);
    x=imul(x^(x>>>15),0x735a2d97);
    return (x^(x>>>15))>>>0;
  }
  // 每轴 10 位，坐标加 256 后始终在 [0,512]，相加不会跨轴进位。
  // origin 同时表示三轴回零，只有作图的第 1 条路径需要拆出坐标。
  const stride=1<<10,offset=256,origin=offset*(1+stride+stride*stride);
  const moves=new Int32Array([-1,1,-stride,stride,-stride*stride,stride*stride]);
  function runner({dimension,seed},samples){
    const positions=new Int32Array(samples).fill(origin),states=new Uint32Array(samples);
    for(let i=0;i<samples;i++)states[i]=mix(seed^mix(i));
    const seen=new Uint8Array(samples),mask=2*dimension-1;
    // 2^32 不能被 6 整除，丢弃末尾四个值后再取余。
    const bound=dimension===3?4294967292:4294967296;
    let first=null,returned=0;
    return t=>{
      let home=t?0:samples,fresh=0;
      if(t)for(let i=0;i<samples;i++){
        let word;
        do{states[i]=(states[i]+0x9e3779b9)|0;word=mix(states[i]);}while(word>=bound);
        const dir=dimension===3?word%6:word&mask;
        positions[i]+=moves[dir];
        if(positions[i]!==origin)continue;
        home++;
        if(seen[i])continue;
        seen[i]=1;fresh++;returned++;
        if(i===0)first=t;
      }
      const p=positions[0];
      return {x:(p&1023)-offset,y:((p>>>10)&1023)-offset,z:(p>>>20)-offset,
        first,home,fresh,returned,value:returned/samples};
    };
  }

  function fourSteps(){
    return Array.from({length:16},(_,i)=>{
      const positions=[0];
      let x=0,first=null,path='';
      for(let step=1;step<=4;step++){
        const dx=i&(1<<(4-step))?1:-1;
        x+=dx;path+=dx===1?'→':'←';
        positions.push(x);
        if(x===0&&first===null)first=step;
      }
      return {path,x,first,positions};
    });
  }
  // 在长时限下仍要区分很小的正概率和奇数步的零。
  const percent=p=>p>0&&p<.0001?'<0.01%':(100*p).toFixed(2)+'%';
  CA.randomWalk={exact,fourSteps,percent,limit,maxSamples};
  CA.models.set('random-walk',{
    name:'随机游走',title:'随机游走会回家吗？',short:'游走',label:'样本数',limit,demo:32,
    min:1,max:maxSamples,step:1,a:1,b:4096,defaults:{dimension:2,seed:4},
    presets:[['64 条',64],['1,024 条',1024],['4,096 条',4096],['32,768 条',maxSamples]],
    metric:'累计回返频率',
    help:'从原点出发，每步独立地从 2d 个方向中等概率选一个，沿该轴走一格。A 是 B 的第一条路径。一维图向右是时间，二维图俯视平面，三维图是斜投影，重合时以坐标为准。第 0 步在家，首次返回从第 1 步算起。每走一步，坐标和的奇偶性就翻转一次，所以只有偶数步可能回家。B 图从第 1 步画起，每根柱以全部样本为分母。把闭路按第一次回家的时刻分组，扣除更早回家又回到原点的路径，就得到本步首次返回数。有限步的精确值来自整数计数，无限步的结论来自波利亚回返定理。',
    guide:'起点不算返回。切换维度，观察同一时限内有多少条路径回过家。',
    validate(c){check(integer(c.b,1,maxSamples)&&integer(c.dimension,1,3)&&integer(c.seed,0,4294967295));},
    runner
  });
})(window.CA);
