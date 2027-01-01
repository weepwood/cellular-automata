/** 无向简单图。点号在删点后保持稳定，边按小端点、大端点排序，坐标只用于绘图。 */
(function(CA){
  'use strict';
  const {labInteger:integer,checkLab:check}=CA;
  const maxNodes=32,maxEdges=96,maxEdits=256;
  const names=['六点环','六点树','九点网格','小世界','随机图','小世界邮局','双三角','双三角加边','开口环'];
  const edge=(a,b)=>a<b?[a,b]:[b,a];
  const key=(a,b)=>edge(a,b).join('–');
  const order=(a,b)=>a[0]-b[0]||a[1]-b[1];
  const has=(g,id)=>g.nodes.some(p=>p.id===id);
  const linked=(g,a,b)=>g.edges.some(([u,v])=>u===a&&v===b||v===a&&u===b);
  const node=(id,x,y)=>({id,x:Math.round(x),y:Math.round(y)});
  const validSeed=seed=>integer(seed,0,4294967295);
  function requireEdit(condition,message){if(!condition)throw Error(message);}
  function preset(type,seed=42){
    check(integer(type,0,names.length-1)&&validSeed(seed));
    let nodes=[],edges=[],from=1,to=3;
    const link=(a,b)=>edges.push(edge(a,b));
    const circle=n=>Array.from({length:n},(_,i)=>{
      const a=2*Math.PI*i/n;
      return node(i+1,500+440*Math.sin(a),500-440*Math.cos(a));
    });
    const ring=n=>{nodes=circle(n);for(let i=1;i<=n;i++)link(i,i%n+1);};
    // 只在预设构造时取随机数，回放和重绘不改变下一次抽样。
    let state=seed;
    const next=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state/4294967296*n);};
    function extras(k,allowed){
      const pool=[];
      for(let a=1;a<=nodes.length;a++)for(let b=a+1;b<=nodes.length;b++)if(allowed(a,b))pool.push([a,b]);
      while(k--)edges.push(pool.splice(next(pool.length),1)[0]);
    }
    if(type===0||type===8){
      ring(6);
      if(type===8)edges=edges.filter(([a,b])=>a!==4||b!==5);
    }else if(type===1){
      nodes=[[500,70],[240,480],[760,480],[55,930],[400,930],[790,930]].map(([x,y],i)=>node(i+1,x,y));
      edges=[[1,2],[1,3],[2,4],[2,5],[3,6]];from=4;to=6;
    }else if(type===2){
      for(let i=0;i<9;i++){
        nodes.push(node(i+1,70+430*(i%3),70+430*Math.floor(i/3)));
        if(i%3!==2)link(i+1,i+2);
        if(i<6)link(i+1,i+4);
      }
      to=9;
    }else if(type===3){
      // 环上各点连左右两名邻居，再从环距至少为 4 的点对中无放回选三条捷径。
      ring(12);
      for(let i=1;i<=12;i++)link(i,(i+1)%12+1);
      extras(3,(a,b)=>b-a>=4&&b-a<=8);to=7;
    }else if(type===4){
      nodes=circle(10);extras(12,()=>true);to=6;
    }else if(type===5){
      const post=window.MV.postGraph();
      nodes=post.nodes.map(([x,y],i)=>node(i+1,500+490*x,500+490*y));
      for(const [a,b] of post.links)link(a+1,b+1);
      to=14;
    }else{
      nodes=[[80,160],[80,840],[350,500],[650,500],[920,840],[920,160]].map(([x,y],i)=>node(i+1,x,y));
      edges=[[1,2],[1,3],[2,3],[3,4],[4,5],[4,6],[5,6]];
      if(type===7)link(2,5);
      from=3;to=4;
    }
    return {type,seed,nodes,edges:edges.sort(order),from,to};
  }

  // 一次 DFS 同时划分连通分量和找桥。简单图中跳过唯一的父边即可。
  function analyze(g){
    const ids=g.nodes.map(p=>p.id),adj={},degree={},group={},groups=[],tin={},low={},bridges=[];
    for(const u of ids)adj[u]=[];
    for(const [u,v] of g.edges){adj[u].push(v);adj[v].push(u);}
    let clock=0;
    function dfs(u,parent,component){
      tin[u]=low[u]=++clock;
      group[u]=groups.length-1;component.push(u);degree[u]=adj[u].length;
      for(const v of adj[u]){
        if(v===parent)continue;
        if(tin[v])low[u]=Math.min(low[u],tin[v]);
        else{
          dfs(v,u,component);
          low[u]=Math.min(low[u],low[v]);
          if(low[v]>tin[u])bridges.push(edge(u,v));
        }
      }
    }
    for(const u of ids)if(!tin[u]){
      const component=[];groups.push(component);dfs(u,0,component);
      component.sort((a,b)=>a-b);
    }
    bridges.sort(order);
    // 每点一次 BFS，只累计 u < v 的可达点对。相同长度时保留按编号首先发现的路径。
    let reachable=0,sum=0,path=[];
    for(const start of ids){
      const queue=[start],distance={[start]:0},prev={};
      for(const u of queue)for(const v of adj[u])if(distance[v]===undefined){
        distance[v]=distance[u]+1;prev[v]=u;queue.push(v);
        if(start<v){sum+=distance[v];reachable++;}
      }
      if(start===g.from&&distance[g.to]!==undefined){
        for(let u=g.to;u!==undefined;u=prev[u])path.push(u);
        path.reverse();
      }
    }
    const pairs=ids.length*(ids.length-1)/2 || 0;
    return {graph:g,degree,groups,group,components:groups.length,bridges,value:bridges.length,path,
      distance:path.length?path.length-1:null,reachable,unreachable:pairs-reachable,sum,mean:reachable?sum/reachable:null};
  }

  const fields={preset:'preset seed',copy:'',add:'x y',remove:'id',move:'id x y',path:'u v',
    link:'u v',cut:'u v',rewire:'u v w'};
  function edit(pair,e){
    check(e&&typeof e==='object'&&!Array.isArray(e)&&integer(e.side,0,1)&&typeof e.type==='string'&&Object.hasOwn(fields,e.type));
    const {side,type,id,x,y,u,v,w}=e,g=pair[side];
    const keys=('side type '+fields[type]).trim().split(' ');
    check(keys.length===Object.keys(e).length&&keys.every(k=>Object.hasOwn(e,k)));
    let next={...g};
    if(type==='preset'){
      check(validSeed(e.seed));
      next=preset(e.preset,e.seed);
    }else if(type==='copy'){
      next=pair[1-side];
    }else if(type==='add'||type==='move'){
      check(integer(x,0,1000)&&integer(y,0,1000));
      if(type==='move')check(has(g,id));
      requireEdit(g.nodes.every(p=>p.id===id||Math.hypot(p.x-x,p.y-y)>=60),'位置太近，请和其他节点留出空隙。');
      if(type==='add'){
        requireEdit(g.nodes.length<maxNodes,'最多 32 个节点，请先删除一个。');
        let n=1;while(has(g,n))n++;
        next.nodes=[...g.nodes,node(n,x,y)].sort((a,b)=>a.id-b.id);
        if(g.from===null)next.from=next.to=n;
      }else next.nodes=g.nodes.map(p=>p.id===id?node(id,x,y):p);
    }else if(type==='remove'){
      check(has(g,id));
      next.nodes=g.nodes.filter(p=>p.id!==id);
      next.edges=g.edges.filter(ab=>!ab.includes(id));
      if(g.from===id)next.from=next.nodes[0]?.id??null;
      if(g.to===id)next.to=next.nodes.at(-1)?.id??null;
    }else{
      check(has(g,u)&&has(g,v));
      if(type==='path'){next.from=u;next.to=v;}
      else{
        if(type==='cut'||type==='rewire'){
          requireEdit(linked(g,u,v),'请先选择一条现有边。');
          next.edges=g.edges.filter(ab=>!(ab.includes(u)&&ab.includes(v)));
        }
        if(type!=='cut'){
          const target=type==='rewire'?w:v;
          check(has(g,target));
          requireEdit(u!==target,'两个端点必须不同。');
          requireEdit(!linked(g,u,target),'两点之间已有边。');
          requireEdit(next.edges.length<maxEdges,'最多 96 条边，请先删边。');
          next.edges=[...next.edges,edge(u,target)].sort(order);
        }
      }
    }
    const result=pair.slice();result[side]=next;
    return result;
  }

  // 历史共用未修改侧的图，载入时连游标之后的记录也必须逐项合法。
  function prepare(c){
    check(integer(c.a,0,names.length-1)&&integer(c.b,0,names.length-1)&&validSeed(c.seedA)&&validSeed(c.seedB));
    check(Array.isArray(c.edits)&&c.edits.length<=maxEdits);
    const pairs=[[preset(c.a,c.seedA),preset(c.b,c.seedB)]];
    for(const e of c.edits)pairs.push(edit(pairs.at(-1),e));
    return {limit:c.edits.length,
      init:(config,p,side)=>analyze(pairs[0][side]),
      next:(prev,p,config,t,side)=>pairs[t][side]===pairs[t-1][side]?prev:analyze(pairs[t][side])};
  }
  function append(study,e){
    requireEdit(study.t<maxEdits,'已记录 256 次编辑。可先导出配方，再回到较早的步骤分支编辑。');
    const next=study.change({edits:[...study.config.edits.slice(0,study.t),e]});
    // 已经核算过的前缀没有改变。只算最后一次编辑，避免长历史回放时又接收下一次编辑。
    next.frames=study.frames.map(series=>series.slice(0,study.t+1));
    return next;
  }
  // 地图的每列从未编辑的预设开始。删除顺序不读取桥判定结果。
  function cuts(b,seed,count){
    const edges=preset(b,seed).edges;
    return edges.slice(0,count).map(([u,v])=>({side:1,type:'cut',u,v}));
  }
  CA.network={maxNodes,maxEdges,maxEdits,names,preset,edge,key,has,linked,analyze,edit,append,cuts};
  CA.models.set('network-bridge',{
    name:'网络断边',short:'网络',title:'拔掉哪条边会断网？',label:'拓扑',metric:'桥的条数',
    min:0,max:names.length-1,step:1,a:1,b:0,demo:0,limit:maxEdits,
    defaults:{a:1,seedA:42,seedB:42,edits:[]},presets:names.map((name,i)=>[name,i]),prepare,
    guide:'点选节点或边 · 拖点排版 · 拖边改接 · 方向键选点 · 时间条回看编辑',
    help:'无向简单图，每条边长度为 1。删去一条边使连通分量增加，这条边就是桥。红色虚线和菱形标桥，浅色底线标出一条最短路，外圈标记起终点。不同分量以颜色和编号区分。平均距离只统计互相可达的不同节点对，每对算一次。孤点单独算一个分量。删点同时删去关联边，移动只改变位置。时间条按编辑顺序回放，撤回后做新编辑会替换后续记录。'
  });
})(window.CA=window.CA||{});
