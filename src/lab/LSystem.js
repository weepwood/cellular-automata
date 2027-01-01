/** 确定性、上下文无关的 L 系统。先算符号数，再同步改写，最后解释海龟指令。 */
(function(CA){
  'use strict';
  const maxSymbols=32768,maxGeneration=12;
  const presets={
    koch:{name:'科赫折线',axiom:'F',rules:'F → F+F--F+F',angle:60,step:81,divisor:3,heading:0},
    sierpinski:{name:'谢尔宾斯基三角形',axiom:'F-G-G',rules:'F → F-G+F+G-F\nG → GG',angle:120,step:64,divisor:2,heading:60},
    dragon:{name:'龙曲线',axiom:'FX',rules:'X → X+YF+\nY → -FX-Y',angle:90,step:64,divisor:Math.SQRT2,heading:0},
    plant:{name:'分枝植物',axiom:'X',rules:'X → F+[[X]-X]-F[-FX]+X\nF → FF',angle:25,step:48,divisor:2,heading:90}
  };
  for(const p of Object.values(presets))Object.freeze(p);
  const preset=key=>{
    if(!Object.hasOwn(presets,key))throw Error('请选择已有的文法预设。');
    const {name,...data}=presets[key];
    return data;
  };
  function config(left,right){
    const {angle:a,...l}=left,{angle:b,...r}=right;
    return {a,b,left:l,right:r};
  }
  const get=(c,side)=>({...(side?c.right:c.left),angle:side?c.b:c.a});
  const title=g=>Object.values(presets).find(p=>Object.keys(g).every(k=>p[k]===g[k]))?.name||'自定义文法';
  function word(input,label){
    const s=input.replace(/\s/g,'').replace(/[−–]/g,'-');
    if(!s)throw Error(label+'不能为空。');
    if(s.length>256)throw Error(label+'最多 256 个符号。');
    let depth=0;
    for(const [i,ch] of [...s].entries()){
      if(!/[A-Zf+\-\[\]]/.test(ch))throw Error(label+'第 '+(i+1)+' 个符号「'+ch+'」无效。请用大写字母、f、+、−、[ 或 ]。');
      if(ch==='[')depth++;
      if(ch===']'&&--depth<0)throw Error(label+'第 '+(i+1)+' 个符号 ] 缺少对应的 [。');
    }
    if(depth)throw Error(label+'的方括号未配对，缺少 '+depth+' 个 ]。');
    return s;
  }
  function parse(axiom,rules){
    if(typeof axiom!=='string'||axiom.length>512)throw Error('公理须为 512 字以内的文本。');
    if(typeof rules!=='string'||rules.length>2048)throw Error('产生式须为 2048 字以内的文本。');
    const start=word(axiom,'公理'),map=new Map();
    for(const [i,line] of rules.split(/\r\n?|\n|[;；]/).entries()){
      if(!line.trim())continue;
      const m=line.match(/^\s*([A-Zf])\s*(?:→|->|=>|=)(.*)$/u),label='产生式第 '+(i+1)+' 行';
      if(!m)throw Error(label+'请写成 F → F+F，每行只写一条。');
      if(map.has(m[1]))throw Error(label+'重复定义了 '+m[1]+'。每个字母只能有一条规则。');
      map.set(m[1],word(m[2],label+'右侧'));
    }
    if(!map.size)throw Error('请至少写一条产生式，例如 F → F+F。');
    return {start,map};
  }
  // 只传播各字母的展开长度，超限时不分配下一代字符串。
  function lengths({start,map}){
    let sizes=new Map();
    const result=[start.length];
    function size(s){
      let n=0;
      for(const ch of s){
        n+=sizes.get(ch)??1;
        if(n>maxSymbols)break;
      }
      return n;
    }
    while(result.length<=maxGeneration){
      const next=new Map();
      for(const [key,value] of map)next.set(key,size(value));
      sizes=next;
      const n=size(start);
      if(n>maxSymbols)break;
      result.push(n);
    }
    return result;
  }
  function compile(g){
    if(!g||typeof g!=='object'||Object.keys(g).length!==6||
      !['axiom','rules','angle','step','divisor','heading'].every(k=>Object.hasOwn(g,k)))throw Error('文法配方字段不完整或含有多余字段。');
    for(const [value,lo,hi,name] of [[g.angle,0,360,'转角'],[g.heading,-360,360,'起始方向'],
      [g.step,.01,1000,'初始步长'],[g.divisor,1,10,'每代缩尺除数']]){
      if(!Number.isFinite(value)||value<lo||value>hi)throw Error(name+'应在 '+lo+' 至 '+hi+' 之间。');
    }
    if(Math.abs(g.angle*100-Math.round(g.angle*100))>1e-8)throw Error('转角最多保留两位小数。');
    const grammar=parse(g.axiom,g.rules),sizes=lengths(grammar);
    if(sizes.length===1)throw Error('第 1 代将超过 '+maxSymbols+' 个符号。请缩短公理或产生式。');
    return {...grammar,...g,sizes,limit:sizes.length-1};
  }
  function rewrite(previous,map,parents){
    const result=[];
    let size=0;
    for(let i=0;i<previous.length;i++){
      const ch=previous[i];
      const part=map.get(ch)??ch;
      size+=part.length;
      if(size>maxSymbols)throw Error('下一代超过 '+maxSymbols+' 个符号，已停止展开。');
      parents?.fill(i,size-part.length,size);
      result.push(part);
    }
    return result.join('');
  }
  const draws=ch=>ch==='F'||ch==='G';
  // 第 i 个符号作用前后的位置分别记在 i 和 i+1。弹栈只恢复位置与方向，不连线。
  function trace(symbols,grammar,t){
    const step=grammar.step/grammar.divisor**t,n=symbols.length;
    const x=new Float64Array(n+1),y=new Float64Array(n+1),heading=new Float64Array(n+1);
    const depth=new Uint16Array(n+1),ordinal=new Uint32Array(n+1),stack=[],segments=[];
    let minX=0,minY=0,maxX=0,maxY=0,peak=0;
    heading[0]=grammar.heading;
    for(let i=0;i<n;i++){
      const ch=symbols[i],j=i+1;
      let from=i;
      if(ch==='[')stack.push(i);
      if(ch===']')from=stack.pop();
      x[j]=x[from];y[j]=y[from];heading[j]=heading[from];
      if(ch==='+'||ch==='-')heading[j]=(heading[j]+(ch==='+'?1:-1)*grammar.angle)%360;
      if(draws(ch)||ch==='f'){
        const angle=heading[j]*Math.PI/180;
        x[j]+=step*Math.cos(angle);y[j]+=step*Math.sin(angle);
        minX=Math.min(minX,x[j]);minY=Math.min(minY,y[j]);maxX=Math.max(maxX,x[j]);maxY=Math.max(maxY,y[j]);
        if(draws(ch))segments.push(i);
      }
      depth[j]=stack.length;peak=Math.max(peak,stack.length);ordinal[j]=segments.length;
    }
    const count=segments.length,distance=Math.hypot(x[n],y[n]);
    return {symbols,step,x,y,heading,depth,ordinal,segments,peak,count,distance,minX,minY,maxX,maxY,
      closed:count>0&&distance<=step*1e-9*Math.max(1,Math.sqrt(n))};
  }
  function frame(g,t,previous){
    // 每个位置都可以追溯到上代的一个符号，连同原样保留的转向和括号。
    const parents=t?new Uint16Array(g.sizes[t]):null;
    const symbols=t?rewrite(previous.symbols,g.map,parents):g.start;
    if(symbols.length!==g.sizes[t])throw Error('展开长度与预估不符。');
    const path=trace(symbols,g,t);
    return {...path,parents,value:path.distance};
  }
  function prepare(c){
    const pair=[0,1].map(i=>{
      const side=i?c.right:c.left;
      if(!side||typeof side!=='object'||Array.isArray(side)||Object.hasOwn(side,'angle'))throw Error('请检查两侧文法的配方字段。');
      return compile(get(c,i));
    });
    return {limit:Math.min(...pair.map(p=>p.limit)),limits:pair.map(p=>p.limit),
      init:(c,p,i)=>frame(pair[i],0),next:(prev,p,c,t,i)=>frame(pair[i],t,prev)};
  }
  const defaults=config(preset('koch'),preset('plant'));
  Object.freeze(defaults.left);Object.freeze(defaults.right);
  CA.lsystem={presets:Object.freeze(presets),preset,config,get,title,parse,lengths,compile,rewrite,trace,draws,maxGeneration,maxSymbols};
  CA.models.set('l-system',{
    name:'L 系统',short:'文法',title:'给分形森林写一条文法',label:'转角 °',metric:'端点距离',
    min:0,max:360,step:.01,digits:2,limit:maxGeneration,demo:4,a:defaults.a,b:defaults.b,
    defaults,presets:[],prepare,
    guide:'点线段查符号，聚焦画布后按左右键逐个看。青点是起点，橙点是终点，黄色标出当前动作。',
    help:'第 0 代是公理。每一代同时替换上一代的所有字母，没写规则的符号保留。F 和 G 画一步，f 空走，+ 左转，− 右转，[ 保存位置与方向，] 取回。其余大写字母只参与改写。第 n 代步长等于初始步长除以缩尺除数的 n 次方。端点距离从起点量到执行完最后一个符号时的位置。每侧最多 32768 个符号，两侧取共同可达的代数。'
  });
})(window.CA);
