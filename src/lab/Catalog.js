/** 实验台与探索页的单一目录配置。纯数据与筛选函数，不持有 DOM。 */
(function(CA){
  'use strict';
  const labOrder=['eca','brain','map','snow','dla','rd','sand','fish','birds','fire','traffic','particles','lorenz','pendulum','flow','magnet','random-walk','l-system','prime-spiral','network-bridge','mobius'];
  const short={eca:'一维',map:'映射',snow:'雪晶',dla:'聚集',rd:'反应',sand:'沙堆',fire:'萤火',traffic:'环路',particles:'粒子',flow:'流场'};
  const categories=[
    {label:'全部',ids:['grid',...labOrder]},
    {label:'几何空间',ids:['mobius']},
    {label:'图论与网络',ids:['network-bridge','traffic']},
    {label:'群体协作',ids:['fish','birds','fire','traffic','particles']},
    {label:'概率与随机',ids:['random-walk','dla','prime-spiral']},
    {label:'晶体与生长',ids:['snow','dla','sand','l-system']},
    {label:'图案形成',ids:['grid','eca','brain','rd','particles','prime-spiral']},
    {label:'秩序与突变',ids:['eca','brain','map','sand','traffic']},
    {label:'混沌动力学',ids:['lorenz','pendulum','flow','magnet']}
  ];
  const explorePriority=['m:forest','lorenz','m:maze','fish','m:city','m:fourier','snow','m:loop','pendulum','m:cube','grid','rd'];
  const exploreTags={
    'mobius':'剪开莫比乌斯带 莫比乌斯回廊 Möbius Mobius strip 拓扑 纸带 半扭转 整扭转 单侧 双侧 互锁 链接数 中线 偏心 1/3 三分之一 连通分量 展开 接缝 涂色',
    'c:mobius-cut':'莫比乌斯带 Möbius 半扭转 整扭转 反例 中线 偏心 1/3 纸带 连通分量',
    'network-bridge':'拔掉哪条边会断网 图论 网络 拓扑 图编辑 网络断边 桥 割边 连通分量 度数 最短路径 最短路 平均距离 不可达 BFS DFS Tarjan 断网 六点环 六点树 九点网格 小世界邮局 随机图 双三角加边 开口环 graph network bridge',
    'c:network-cut':'桥 割边 断网 双三角 六点环 开口环 反例 图论 最短路径 连通性 小世界',
    'prime-spiral':'把整数排成螺旋 乌拉姆螺旋 乌兰螺旋 Ulam spiral prime spiral 质数螺旋 素数螺旋 埃氏筛 埃拉托斯特尼筛 同余类 模数 余数 因子 因数 对角线 数论 等密度随机散布 等量随机 欧拉多项式 Euler n²+n+41',
    'c:prime-count':'质数个数 素数密度 乌拉姆螺旋 数论 对角线 反例 欧拉多项式 Euler n²+n+41',
    'l-system':'L系统 L 系统 L-System LSystem Lindenmayer 分形森林 自相似 公理 产生式 文法 重写 海龟绘图 科赫折线 Koch 谢尔宾斯基 Sierpinski 龙曲线 Dragon 分枝植物 栈 端点距离',
    'c:l-system-count':'L系统 文法 分形 科赫折线 雪花 闭合 反例 端点距离 段数 代数',
    'random-walk':'随机游走会回家吗 回返性 回家概率 返乡 首次回家 首次返回 首次回返 在原点 概率 一维 二维 三维 1D 2D 3D Pólya Polya 波利亚 随机漫步 random walk 直方图 抽样',
    'c:walk-return':'随机游走 第四步 第4步 数四步 首次回家 首次返回 首次回返 概率 三维 反例',
    grid:'生命游戏 Life HighLife Seeds 昼夜 兰顿蚂蚁 Langton 无界平面 三维 体素 RLE',
    eca:'规则图鉴 同图异规 左右对称 找证人 九格 隐形开关 最小种子 一位之差 镜像 规则 90',
    brain:"Brian's Brain Brian’s Brain Brians Brain 布莱恩 三态元胞 会熄灭的波 波前 不应期 兴奋 濒死 滑翔机",
    map:'混沌 Logistic 逻辑斯蒂 蛛网图',lorenz:'混沌 洛伦兹 Lorenz 蝴蝶',pendulum:'混沌 双摆 混沌摆',
    flow:'混沌 双涡流场',magnet:'混沌 三磁体摆 落点图',dla:'生长 扩散 DLA',snow:'生长 雪花 Reiter',
    rd:'豹纹 斑马纹 Gray-Scott 参数地图的结果稳不稳 重复采样 多种子 稳定性 极差 中位数 最稳格',sand:'雪崩去了哪里 守恒账本 边界流失',fish:'鱼群 3D 环游度',birds:'鸟群 3D',
    fire:'萤火虫 同步 听见同步 反相双峰 节拍 相位集中度 闪光 声音',
    'm:city':'双曲城市 沿路带回一支箭 带箭走一圈 和乐 平行移动 角亏 三角形 曲率 欧氏对照',
    'm:forest':'树枝 递归 自相似 分枝','m:garden':'生命游戏 Life 播种',
    'm:cube':'四维 超立方体 4D','m:stairs':'错视 视觉错觉','m:loop':'拓扑 莫比乌斯带 Möbius',
    'm:pendulum':'混沌 双摆 初值敏感性','m:fourier':'傅里叶级数 Fourier 频率 手绘',
    'm:waves':'波动 叠加 振幅','m:sync':'同步 节拍 耦合 振子','m:post':'图论 网络 最短路径',
    'c:arrow-turn':'角亏 双曲几何城市'
  };
  const tools=[
    {id:'t:atlas',name:'规则图鉴',text:'对比 256 条一维元胞规则，找到只差一位的图案。',tags:'一维元胞 ECA 同图异规 镜像 规则 90'},
    {id:'t:witness',name:'九格证人实验',text:'自己摆一颗种子，找出两条规则第一次分开的地方。',tags:'一维元胞 ECA 找证人 隐形开关 最小种子 自由实验'},
    {id:'t:arrow',name:'带箭走一圈',text:'沿测地线搬箭，比较双曲三角形的角亏和转角。',tags:'双曲城市 平行移动 沿路带回一支箭 闭路 俯瞰图'},
    {id:'t:journey',name:'一条线的旅行',text:'收集展馆里的轨迹，交织成图案，再种进花园。',tags:'创作 作品 画室 取线 交织'}
  ];
  // 搜索只载入标题和简介，打开工作台后再构造实验配方。
  const taskEntries=[
    {id:'q:editor',name:'策展工作台',text:'编排探索任务，导入或导出 JSON，继续上次的观察。',tags:'路线 组装 配方 续走 离线 可携带'},
    {id:'q:pendulum',name:'双摆的一条线',text:'从双摆实验到混沌摆装置，再预测初角差怎样改变分离时间。',tags:'摆迹 创作 初角 实验 示范'},
    {id:'q:order',name:'秩序的三种面孔',text:'在规则 90、元胞花园和规则分歧中寻找秩序。',tags:'生命游戏 元胞 示范'},
    {id:'q:paper',name:'剪刀走过接缝',text:'从莫比乌斯回廊出发，预测中剪，再沿偏心剪线追踪边界。',tags:'纸带 拓扑 示范'}
  ].map(t=>({...t,type:'task',group:'策展任务'}));
  // 目录与直达搜索复用同一批条目。挑战只索引提问，不读取答案或创建实验。
  function entries(models,museum,cards){
    const lab=['grid',...labOrder].map(id=>{
      const spec=models.get(id);
      return {id,type:'lab',name:spec?.name||'元胞棋盘',text:spec?.title||'二维生命、无界平面与三维元胞',
        group:'实验台',tags:exploreTags[id]||''};
    });
    const halls=museum.halls.map(h=>{
      const walk=museum.worlds.includes(h.key),id='m:'+h.key;
      const tags=[museum.themes[h.theme],'展馆',walk?'3D 漫游':'',['maze','city'].includes(h.key)?'双曲 无限':'',exploreTags[id]].join(' ');
      return {id,type:'museum',name:h.name,text:h.question,h,group:'数学宇宙',walk,tags};
    });
    const rank=item=>explorePriority.indexOf(item.id)+1||100;
    const gallery=lab.concat(halls).sort((a,b)=>rank(a)-rank(b));
    const challenges=cards.map(c=>({id:'c:'+c.id,type:'challenge',group:'挑战卡',name:c.name,
      text:c.question,tags:['先猜后看 追问 再问一步',c.tag,models.get(c.modelId)?.name,exploreTags['c:'+c.id]].join(' ')}));
    return {gallery,all:gallery.concat(challenges,tools.map(t=>({...t,type:'tool',group:'工具'})),taskEntries)};
  }
  const searchKey=text=>text.normalize('NFKC').toLowerCase().replace(/[‐‑‒–—−]/g,'-')
    .replace(/[‘’]/g,"'").trim().replace(/\s+/g,' ');
  const words=item=>searchKey([item.name,item.group,item.text,item.tags,item.id].join(' '));
  function matchScore(item,key){
    if(!key)return 0;
    const name=searchKey(item.name||'');
    if(name===key)return 4;
    if(name.startsWith(key))return 3;
    if(name.includes(key))return 2;
    const text=words(item);
    return key.split(' ').every(term=>text.includes(term))?1:0;
  }
  const matches=(item,query)=>!query.trim()||matchScore(item,searchKey(query))>0;
  function search(items,query){
    const key=searchKey(query);
    if(!key)return items.slice();
    return items.map(item=>({item,score:matchScore(item,key)})).filter(row=>row.score)
      .sort((a,b)=>b.score-a.score).map(row=>row.item);
  }
  const exploreTopics={
    all:['全部',()=>true],
    walk:['3D 漫游',item=>item.walk],
    chance:['概率与随机',item=>['random-walk','dla','prime-spiral'].includes(item.id)],
    growth:['自然生长',item=>item.h?.theme===0||['snow','dla','rd','sand','grid','brain','l-system'].includes(item.id)],
    chaos:['混沌动力学',item=>item.h?.key==='pendulum'||item.tags.includes('混沌')],
    space:['几何空间',item=>item.h?.theme===1||item.id==='mobius'],
    network:['图论与网络',item=>['network-bridge','traffic','m:post'].includes(item.id)],
    flock:['群体行为',item=>['birds','fish','fire','traffic','particles','m:sync','m:post'].includes(item.id)]
  };
  CA.catalog={taskEntries,labOrder,short,categories,explorePriority,exploreTags,exploreTopics,entries,matches,search};
})(window.CA=window.CA||{});
