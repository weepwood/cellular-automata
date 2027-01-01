/** 实验台与探索页的单一目录配置。纯数据与筛选函数，不持有 DOM。 */
(function(CA){
  'use strict';
  const labOrder=['eca','map','snow','dla','rd','sand','fish','birds','fire','traffic','particles','lorenz','pendulum','flow','magnet'];
  const short={eca:'一维',map:'映射',snow:'雪晶',dla:'聚集',rd:'反应',sand:'沙堆',fire:'萤火',traffic:'环路',particles:'粒子',flow:'流场'};
  const categories=[
    {label:'全部',ids:['grid',...labOrder]},
    {label:'群体协作',ids:['fish','birds','fire','traffic','particles']},
    {label:'晶体与生长',ids:['snow','dla','sand']},
    {label:'图案形成',ids:['grid','eca','rd','particles']},
    {label:'秩序与突变',ids:['eca','map','sand','traffic']},
    {label:'混沌动力学',ids:['lorenz','pendulum','flow','magnet']}
  ];
  const explorePriority=['m:forest','lorenz','m:maze','fish','m:city','m:fourier','snow','m:loop','pendulum','m:cube','grid','rd'];
  const exploreTags={eca:'规则图鉴 找证人 隐形开关 最小种子 一位之差 镜像 规则 90',lorenz:'混沌 洛伦兹',pendulum:'混沌 双摆',flow:'混沌',magnet:'混沌',dla:'生长 扩散',snow:'生长 雪花',rd:'豹纹 斑马纹',fish:'鱼群 3D',birds:'鸟群 3D'};
  const exploreTopics={
    all:['全部',()=>true],
    walk:['3D 漫游',item=>item.walk],
    growth:['自然生长',item=>item.h?.theme===0||['snow','dla','rd','sand','grid'].includes(item.id)],
    chaos:['混沌动力学',item=>item.h?.key==='pendulum'||item.tags.includes('混沌')],
    space:['几何空间',item=>item.h?.theme===1],
    flock:['群体行为',item=>['birds','fish','fire','traffic','particles','m:sync','m:post'].includes(item.id)]
  };
  CA.catalog={labOrder,short,categories,explorePriority,exploreTags,exploreTopics};
})(window.CA=window.CA||{});
