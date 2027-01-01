/** Brian's Brain。每一帧保存三态格值与由本帧开格贡献的八邻计数。 */
(function(CA){
  'use strict';
  const N=65,mid=(N>>1)*N+(N>>1);
  const OFF=0,ON=1,DYING=2,names=['关','开','濒死'];
  const labels={wave:'双格波前',triple:'三格短线',glider:'滑翔机',random:'随机场',empty:'空场'};
  const {labInteger:int,checkLab:check}=CA;
  const nextState=(state,count,birth)=>state===ON?DYING:state===OFF&&count===birth?ON:OFF;

  // 从开格向八邻分发贡献。濒死格不贡献，也不能在同一步重新开。
  function frame(cells,wrap){
    const n=Math.sqrt(cells.length),counts=new Uint8Array(cells.length);
    check(Number.isInteger(n)&&n>=3);
    let on=0,dying=0;
    for(let i=0;i<cells.length;i++){
      if(cells[i]===OFF)continue;
      if(cells[i]===DYING){dying++;continue;}
      check(cells[i]===ON);
      on++;
      const x=i%n,y=(i-x)/n;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(!dx&&!dy)continue;
        const u=x+dx,v=y+dy;
        if(wrap)counts[((v+n)%n)*n+(u+n)%n]++;
        else if(u>=0&&v>=0&&u<n&&v<n)counts[v*n+u]++;
      }
    }
    return {cells,counts,on,dying};
  }
  function stamp(cells,events){
    for(const stroke of events)for(const i of stroke.cells)cells[i]=stroke.state;
    return cells;
  }
  function nextCells(f,birth,events){
    const cells=new Uint8Array(f.cells.length);
    for(let i=0;i<cells.length;i++)cells[i]=nextState(f.cells[i],f.counts[i],birth);
    return stamp(cells,events);
  }
  function evolve(f,birth,wrap,events=[]){
    return frame(nextCells(f,birth,events),wrap);
  }
  // 回看时下一帧可能已经有落笔。复用实际更新顺序，预判不移动历史游标。
  function preview(f,c,t,side){
    return nextCells(f,side?c.b:c.a,c.events.filter(e=>e.at===t+1));
  }
  function probe(f,i,c,t,side){
    const rule=nextState(f.cells[i],f.counts[i],side?c.b:c.a);
    const next=c.events.length?preview(f,c,t,side)[i]:rule;
    return names[f.cells[i]]+' · 开邻 '+f.counts[i]+' · 下步'+names[next]+
      (next===rule?'':'（画笔覆盖，按规则应为'+names[rule]+'）');
  }
  function init(c){
    const cells=new Uint8Array(N*N);
    if(c.start==='random'){
      let seed=c.seed;
      for(let i=0;i<cells.length;i++){
        seed=CA.fieldRandom(seed);
        if(seed<0x40000000)cells[i]=ON;
      }
    }else if(c.start!=='empty'){
      cells[mid]=cells[mid+N]=ON;
      if(c.start==='triple')cells[mid-N]=ON;
      // 一列开格，左侧紧贴一列濒死格。经典规则下每步向右平移一格。
      if(c.start==='glider')cells[mid-1]=cells[mid+N-1]=DYING;
    }
    return frame(stamp(cells,c.events.filter(e=>e.at===0)),c.wrap);
  }
  // 以一笔为一个事件，同一步的多笔按落笔顺序覆盖。限制整轮大小以便 15 格地图也能分享。
  function validateEvents(events){
    check(Array.isArray(events)&&events.length<=128);
    let last=0,total=0;
    for(const e of events){
      check(e&&Object.keys(e).length===3&&int(e.at,last,512)&&int(e.state,OFF,DYING));
      check(Array.isArray(e.cells)&&e.cells.length>0);
      total+=e.cells.length;
      check(total<=4096&&e.cells.every(i=>int(i,0,N*N-1))&&new Set(e.cells).size===e.cells.length);
      last=e.at;
    }
  }
  function paint(study,points,state){
    const {t,history:h,config}=study;
    check(points.every(([x,y])=>study.spec.valid(x,y)));
    const cells=[...new Set(points.map(([x,y])=>y*N+x))];
    const stroke={at:t,state,cells},events=config.events.filter(e=>e.at<=t).concat(stroke);
    validateEvents(events);
    const current=h.current.map(f=>frame(stamp(f.cells.slice(),[stroke]),config.wrap));
    study.config={...config,events};
    h.truncate(current);
  }
  CA.brain={OFF,ON,DYING,names,frame,evolve,nextState,paint,preview};
  CA.models.set('brain',{
    field:true,name:'三态元胞',title:'波前为何只往前走？',label:'出生邻数',size:N,span:69,limit:512,demo:22,
    min:1,max:8,step:1,a:1,b:2,starts:Object.keys(labels),labels,init,editAtCursor:true,validateEvents,
    next:(f,b,c,t,side,events)=>evolve(f,b,c.wrap,events),
    defaults:{a:1,seed:42,start:'wave',wrap:true,events:[]},
    validate:c=>check(typeof c.wrap==='boolean'&&typeof c.start==='string'&&Object.hasOwn(labels,c.start)&&
      int(c.a,1,8)&&int(c.b,1,8)),
    valid:(x,y)=>int(x,0,N-1)&&int(y,0,N-1),
    presets:[['单邻',1],['经典',2],['三邻',3]],
    action:'画笔',layers:['三态','预判'],metric:'开格数',
    hints:['探针看八邻与下一态','金色十字标记下步将开的关格，含已记录的画笔'],
    hint:'点按或拖绘 · 两侧同步修改当前步',
    measure:f=>({value:f.on,dying:f.dying}),
    summary:f=>'开 '+f.on+'　濒死 '+f.dying+'　关 '+(N*N-f.on-f.dying),
    probe,
    describe:c=>labels[c.start]+' · '+(c.wrap?'环绕':'外侧恒关')+' · 开 → 濒死 → 关',
    help:'Brian’s Brain 在 65 × 65 格上同步更新。只数上一步八邻中的开格，含斜角。关格恰好有指定数量的开邻时才开，经典值为 2。开格必变濒死，濒死格经历一步不应期后必关。实心青格为开，紫色空框为濒死，暗格为关。环绕时对边相接，固定时场外恒关。换起点会清空画笔回到第 0 步。画笔直接改当前步，回看后落笔会舍弃未来的操作。每份配方最多 128 笔，共 4096 格。'
  });
})(window.CA=window.CA||{});
