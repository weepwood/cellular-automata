/** 乌拉姆螺旋。数学坐标向右、向上为正，画面投影时才翻转 y。 */
(function(CA){
  'use strict';
  const maxLayer=128,max=(2*maxLayer+1)**2;
  const {labInteger:integer,checkLab:check}=CA;
  const layer=n=>Math.ceil((Math.sqrt(n)-1)/2);
  const through=(upper,t)=>Math.min(upper,(2*t+1)**2);

  // 每圈的末数在右下角，从末数沿底、左、顶、右四条边倒数。
  function point(n){
    const r=layer(n),d=(2*r+1)**2-n;
    if(d<2*r)return {x:r-d,y:-r};
    if(d<4*r)return {x:-r,y:d-3*r};
    if(d<6*r)return {x:d-5*r,y:r};
    return {x:r,y:7*r-d};
  }
  function number(x,y){
    const r=Math.max(Math.abs(x),Math.abs(y));
    const d=y===-r?r-x:x===-r?3*r+y:y===r?5*r+x:7*r-y;
    return (2*r+1)**2-d;
  }

  // 首次打开时筛一次。前缀和让拖动游标和读取 π(N) 不必重新筛选。
  let primes,prefix;
  function init(){
    if(primes)return;
    primes=new Uint8Array(max+1).fill(1,2);
    prefix=new Uint16Array(max+1);
    for(let p=2;p*p<=max;p++)if(primes[p])
      for(let j=p*p;j<=max;j+=p)primes[j]=0;
    for(let n=2;n<=max;n++)prefix[n]=prefix[n-1]+primes[n];
  }
  function isPrime(n){init();return primes[n]===1;}
  function count(n){init();return prefix[n];}
  function factors(n){
    const divisors=[],large=[],parts=[];
    for(let k=1;k*k<=n;k++)if(n%k===0){
      divisors.push(k);
      if(k*k!==n)large.push(n/k);
    }
    let m=n;
    for(let p=2;p*p<=m;p++)while(m%p===0){parts.push(p);m/=p;}
    if(m>1)parts.push(m);
    return {divisors:divisors.concat(large.reverse()),parts};
  }

  // 局部 Fisher–Yates。每步从尚未抽到的整数中选一个，排除取模余段。
  // 当前范围单独抽样，回到同一范围只使用给定种子，与操作历史无关。
  function sample(n,seed){
    const order=new Uint32Array(n),mask=new Uint8Array(n+1);
    // 0 表示该槽还没交换过，原值就是下标 + 1。避免每次回看都填满整张表。
    function next(){
      seed=(seed+0x9e3779b9)>>>0;
      let a=seed;
      a=Math.imul(a^(a>>>16),0x21f0aaad);
      a=Math.imul(a^(a>>>15),0x735a2d97);
      return (a^(a>>>15))>>>0;
    }
    for(let k=count(n),left=n;k>0;k--,left--){
      const end=Math.floor(4294967296/left)*left;
      let a=next();while(a>=end)a=next();
      const j=a%left;
      mask[order[j]||j+1]=1;order[j]=order[left-1]||left;
    }
    return mask;
  }

  function diagonal(n,focus,line){
    const {x,y}=point(focus),r=layer(n),slope=line==='rise'?1:-1;
    const intercept=y-slope*x,values=[];
    for(let i=-r;i<=r;i++){
      const j=i*slope+intercept;
      if(Math.abs(j)>r)continue;
      const k=number(i,j);
      if(k<=n)values.push(k);
    }
    return {slope,intercept,values};
  }
  const euler=k=>k*k+k+41;
  function terms(n){
    const values=[];
    for(let k=0;euler(k)<=n;k++)values.push(euler(k));
    return values;
  }
  function frame(prev,c,t,side){
    const n=through(c.upper,t),total=count(n);
    if(!side||c.mode==='random')return {n,count:total,value:total};
    const m=c.b,r=c.residue,first=r||m;
    const size=n<first?0:1+Math.floor((n-first)/m);
    let value=prev?.value??0;
    for(let k=(prev?.n??0)+1;k<=n;k++)if(k%m===r)value+=primes[k];
    return {n,count:size,value};
  }
  CA.primeSpiral={max,layer,through,point,number,count,isPrime,factors,sample,diagonal,euler,terms};
  CA.models.set('prime-spiral',{
    name:'乌拉姆螺旋',short:'螺旋',title:'把整数排成螺旋，质数为什么会连成斜线？',
    label:'模数 m',min:2,max:60,step:1,a:2,b:6,demo:50,limit:maxLayer,
    defaults:{upper:10000,mode:'random',residue:1,seed:42,focus:1,line:'off'},
    presets:[['模 3',3],['模 6',6],['模 10',10],['模 12',12]],
    metric:'同余类中的质数个数',
    validate(c){
      check(integer(c.upper,1,max)&&integer(c.focus,1,c.upper)&&integer(c.seed,0,4294967295));
      check(integer(c.b,2,60)&&integer(c.residue,0,c.b-1)&&['residue','random'].includes(c.mode));
      check(['off','rise','fall','euler'].includes(c.line));
    },
    prepare:c=>({limit:layer(c.upper)}),
    init:(c,p,side)=>frame(null,c,0,side),
    next:(prev,p,c,t,side)=>frame(prev,c,t,side),
    guide:'点格查因子 · 方向键选格 · 滚轮或 ＋ / − 缩放 · 放大后拖移 · 0 复位',
    help:'中心为 1，向右写 2，再逆时针逐圈展开。A 用埃氏筛标出质数，1 既不是质数也不是合数。B 从同一范围无放回抽出相同数量的点，或标出除以 m 余 r 的整数。模 6 余 1 和 5 包含所有大于 3 的质数，也会包含合数。斜线穿过所选格，密度分母只计当前范围内的格子。每条对角线的每一臂在越过拐角后，数值随圈数呈二次变化。局部密集不能推出整条线都是质数。欧拉多项式的标记按函数值定位，并不要求它们在同一直线上。'
  });
})(window.CA=window.CA||{});
