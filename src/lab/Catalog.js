/** 实验台与探索页的单一目录配置。纯数据与筛选函数，不持有 DOM。 */
(function(CA){
  'use strict';
  const labOrder=['eca','brain','map','snow','dla','rd','sand','fish','birds','fire','traffic','particles','lorenz','pendulum','flow','magnet'];
  const short={eca:'一维',map:'映射',snow:'雪晶',dla:'聚集',rd:'反应',sand:'沙堆',fire:'萤火',traffic:'环路',particles:'粒子',flow:'流场'};
  const categories=[
    {label:'全部',ids:['grid',...labOrder]},
    {label:'群体协作',ids:['fish','birds','fire','traffic','particles']},
    {label:'晶体与生长',ids:['snow','dla','sand']},
    {label:'图案形成',ids:['grid','eca','brain','rd','particles']},
    {label:'秩序与突变',ids:['eca','brain','map','sand','traffic']},
    {label:'混沌动力学',ids:['lorenz','pendulum','flow','magnet']}
  ];
  const explorePriority=['m:forest','lorenz','m:maze','fish','m:city','m:fourier','snow','m:loop','pendulum','m:cube','grid','rd'];
  const exploreTags={
    grid:'生命游戏 Life HighLife Seeds 昼夜 兰顿蚂蚁 Langton 无界平面 三维 体素 RLE',
    eca:'规则图鉴 同图异规 左右对称 找证人 九格 隐形开关 最小种子 一位之差 镜像 规则 90',
    brain:"Brian's Brain Brian’s Brain Brians Brain 布莱恩 三态元胞 会熄灭的波 波前 不应期 兴奋 濒死 滑翔机",
    map:'混沌 Logistic 逻辑斯蒂 蛛网图',lorenz:'混沌 洛伦兹 Lorenz 蝴蝶',pendulum:'混沌 双摆 混沌摆',
    flow:'混沌 双涡流场',magnet:'混沌 三磁体摆 落点图',dla:'生长 扩散 DLA',snow:'生长 雪花 Reiter',
    rd:'豹纹 斑马纹 Gray-Scott',sand:'雪崩去了哪里 守恒账本 边界流失',fish:'鱼群 3D 环游度',birds:'鸟群 3D',
    fire:'萤火虫 同步 听见同步 反相双峰 节拍 相位集中度 闪光 声音',
    'm:city':'沿路带回一支箭 带箭走一圈 和乐 平行移动 角亏 三角形 曲率 欧氏对照'
  };
  const searchKey=text=>text.toLowerCase().replace(/[‐‑‒–—−]/g,'-');
  const matches=(item,query)=>searchKey([item.name,item.group,item.text,item.tags,item.id].join(' '))
    .includes(searchKey(query.trim()));
  const exploreTopics={
    all:['全部',()=>true],
    walk:['3D 漫游',item=>item.walk],
    growth:['自然生长',item=>item.h?.theme===0||['snow','dla','rd','sand','grid','brain'].includes(item.id)],
    chaos:['混沌动力学',item=>item.h?.key==='pendulum'||item.tags.includes('混沌')],
    space:['几何空间',item=>item.h?.theme===1],
    flock:['群体行为',item=>['birds','fish','fire','traffic','particles','m:sync','m:post'].includes(item.id)]
  };
  CA.catalog={labOrder,short,categories,explorePriority,exploreTags,exploreTopics,matches};
})(window.CA=window.CA||{});
