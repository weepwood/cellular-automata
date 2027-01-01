/** 六行纸带。沿纵向剪，只断开相邻行间的连接，横向接缝始终粘好。 */
(function(CA){
  'use strict';
  const rows=6,steps=120;
  // 横坐标为一圈中的格号，纵坐标为网格线（0…6）或格心（0.5…5.5）。
  const seam=(y,n)=>n%2?rows-y:y;
  const side=n=>n%2?'单侧':'双侧';
  const position=cut=>cut==='center'?'中线':'偏心 1/3';
  const twist=n=>n===0?'普通圆环':n===1?'半扭':n===2?'整扭':n+' 次半扭';

  function groups(n,cutTo){
    // 每一行的 120 个格子横向全通，先缩成一个点。只要还剩一格没剪，两行就相连。
    const labels=new Array(rows).fill(-1),parts=[];
    function visit(y){
      if(labels[y]!==-1)return;
      labels[y]=parts.length-1;
      parts.at(-1).rows.push(y);
      visit(seam(y+.5,n)-.5);
      if(y>0&&cutTo[y]<steps)visit(y-1);
      if(y<rows-1&&cutTo[y+1]<steps)visit(y+1);
    }
    for(let y=0;y<rows;y++)if(labels[y]===-1){
      parts.push({rows:[]});visit(y);
    }
    for(const part of parts){
      const ys=part.rows.sort((a,b)=>a-b);
      // 同一分量在展开图上分为两段时，中心线要跨接缝两次；中剪的两半恰好相邻。
      const long=n%2&&(ys.some((y,i)=>i&&y!==ys[i-1]+1)||cutTo[rows/2]===steps);
      part.laps=long?2:1;
      part.width=ys.length/part.laps;
      // 用双侧带两条边的链接数计整扭。两圈长带是 (2,n) 环面曲线的平行带，
      // 两边链接数 2n，换算为 4n 个半扭。结的形状不计作额外的扭转。
      part.halfTurns=long?4*n:n;
      part.sides=side(part.halfTurns);
    }
    return {labels,parts};
  }

  // 每条边记录所贴的网格线 y 和纸张所在侧 lip。奇接缝同时翻转位置与侧别。
  function trace(n,paths,closed,labels){
    const edges=[],seen=new Set();
    function cycle(y,lip,fresh){
      if(seen.has(y+','+lip))return;
      const spans=[],part=labels[Math.floor(y+lip/2)];
      do{
        seen.add(y+','+lip);
        spans.push({y,lip,from:0,to:steps});
        y=seam(y,n);
        if(n%2)lip=-lip;
      }while(!seen.has(y+','+lip));
      edges.push({fresh,part,spans});
    }
    cycle(0,1,false);cycle(rows,-1,false);
    if(closed){
      for(const {y} of paths){cycle(y,-1,true);cycle(y,1,true);}
    }else if(paths[0]?.to){
      // 未闭合的狭缝只有一圈新边界，沿一侧走到刀尖再从另一侧折返。
      const out=paths.filter(p=>p.to>0).map(({y,to},i)=>({y,lip:i?1:-1,from:0,to}));
      const back=out.slice().reverse().map(({y,lip,to})=>({y,lip:-lip,from:to,to:0}));
      edges.push({fresh:true,part:0,spans:out.concat(back)});
    }
    return edges;
  }

  function frame(n,cut,mode,t){
    CA.checkLab(CA.labInteger(n,0,6)&&['center','third'].includes(cut)&&
      ['paint','cut'].includes(mode)&&CA.labInteger(t,0,steps));
    const paint=mode==='paint',closed=!paint&&t===steps;
    const y=cut==='center'?3:2,other=seam(y,n);
    const levels=paint?[3]:y===other?[y]:[y,other];
    const paths=levels.map((y,i)=>({y,to:Math.min(steps,Math.max(0,t*levels.length-i*steps))}));
    const cutTo=new Array(rows+1).fill(0);
    if(!paint)for(const p of paths)cutTo[p.y]=p.to;
    const {labels,parts}=groups(n,cutTo);
    const edges=trace(n,paint?[]:paths,closed,labels);
    // 两条单圈中心线每两次交换产生一次互绕；偏心长带绕中心线 n 次。
    const linking=parts.length<2?null:n%2?n:n/2;
    return {n,cut,mode,t,paths,cutTo,labels,parts,edges,linking,closed,
      sides:side(n),flipped:paint&&t===steps&&seam(0,n)!==0,value:parts.length};
  }

  function result(f){
    const names=f.parts.map(p=>(p.laps===2?'长带':'原长带')+' '+p.halfTurns+' 次半扭（'+p.sides+'）');
    const link=f.linking===null?'':f.linking?' · 互锁，链接数 '+f.linking:' · 不互锁';
    return f.value+' 条 · '+names.join(' + ')+link;
  }
  function progress(f){
    if(f.closed)return result(f);
    if(f.mode==='paint'&&f.t===steps)return (f.flipped?'回到反面':'回到同面')+' · '+f.sides;
    const laps=f.paths.length;
    return (f.mode==='paint'?'涂色':f.t?'剪开中':'待剪')+' · '+f.t*laps+' / '+steps*laps+' 格 · '+f.value+' 条';
  }

  CA.mobius={rows,steps,seam,side,position,twist,frame,result,progress};
  CA.models.set('mobius',{
    name:'拓扑纸带',short:'纸带',title:'剪开莫比乌斯带，会得到几条？',label:'半扭转数',metric:'连通分量',
    min:0,max:6,step:1,a:0,b:1,defaults:{a:0,cut:'center',mode:'cut'},demo:0,limit:steps,
    presets:[['圆环',0],['半扭',1],['整扭',2],['三次半扭',3]],
    help:'每次半扭是 180°。沿中线涂色，比较起点与走完一圈时的法向。剪纸时保持离边的距离，直到回到同一条剪线的起点。奇数次半扭会把第 1 行接到第 6 行，偏心剪要接着走另一侧。双侧带的整扭数按两条边的链接数计。长度按绕原环的圈数计。',
    guide:'金线是接缝。展开看两端的同号格怎样接合，拖时间轴逐格检查。',
    validate(c){CA.checkLab(CA.labInteger(c.a,0,6));},
    init(c,n){return frame(n,c.cut,c.mode,0);},
    next(prev,n,c,t){return frame(n,c.cut,c.mode,t);}
  });
})(window.CA=window.CA||{});
