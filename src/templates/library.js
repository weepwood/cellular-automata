/**
 * 模版库 —— 内置经典固定模式
 * ----------------------------------------------------------------------------
 * 内置生命游戏中的经典图案（静物、振荡器、飞船、发射机），以相对坐标 cells
 * 表示。用户可从模版库选取并一键生成到网格中心。
 *
 * 图案支持两种定义方式：
 *  - fromAscii(str)：用多行字符画定义（O/#/* 表示存活），自动裁剪外边界。
 *  - fromCoords(arr)：用显式坐标数组定义，避免手工对齐字符画出错（如高斯帕枪）。
 */
(function (CA) {
  'use strict';

  function fromAscii(rows) {
    const lines = rows.replace(/\r/g, '').split('\n');
    const marks = [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    lines.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        const ch = line[x];
        if (ch === 'O' || ch === '#' || ch === '*' || ch === 'X') {
          marks.push([x, y]);
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    });
    return marks.map(([x, y]) => [x - minX, y - minY]);
  }

  function fromCoords(coords) {
    let minX = Infinity, minY = Infinity;
    coords.forEach(([x, y]) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
    });
    return coords.map(([x, y]) => [x - minX, y - minY]);
  }

  // ---- 高斯帕滑翔机枪（Gosper Glider Gun）精确坐标 ----
  const gosperCoords = [
    [24, 0],
    [22, 1], [24, 1],
    [12, 2], [13, 2], [20, 2], [21, 2], [34, 2], [35, 2],
    [11, 3], [15, 3], [20, 3], [21, 3], [34, 3], [35, 3],
    [0, 4], [1, 4], [10, 4], [16, 4], [20, 4], [21, 4],
    [0, 5], [1, 5], [10, 5], [14, 5], [16, 5], [17, 5], [22, 5], [24, 5],
    [10, 6], [16, 6], [24, 6],
    [11, 7], [15, 7],
    [12, 8], [13, 8],
  ];

  const Templates = [
    // —— 静物（still lifes）——
    { id: 'block', name: '方块 (Block)', category: '静物', cells: fromAscii('OO\nOO') },
    { id: 'beehive', name: '蜂巢 (Beehive)', category: '静物', cells: fromAscii('.OO.\nO..O\n.OO.') },
    { id: 'loaf', name: '面包 (Loaf)', category: '静物', cells: fromAscii('.OO.\nO..O\n.O.O\n..O.') },
    { id: 'boat', name: '船 (Boat)', category: '静物', cells: fromAscii('OO.\nO.O\n.O.') },
    { id: 'tub', name: '盆 (Tub)', category: '静物', cells: fromAscii('.O.\nO.O\n.O.') },

    // —— 振荡器（oscillators）——
    { id: 'blinker', name: '闪烁器 (Blinker)', category: '振荡器', cells: fromAscii('OOO') },
    { id: 'toad', name: '蟾蜍 (Toad)', category: '振荡器', cells: fromAscii('.OOO\nOOO.') },
    { id: 'beacon', name: '信标 (Beacon)', category: '振荡器', cells: fromAscii('OO..\nOO..\n..OO\n..OO') },
    {
      id: 'pulsar', name: '脉冲星 (Pulsar)', category: '振荡器', cells: fromAscii(
        '..OOO...OOO..\n' +
        '.............\n' +
        'O....O.O....O\n' +
        'O....O.O....O\n' +
        'O....O.O....O\n' +
        '..OOO...OOO..\n' +
        '.............\n' +
        '..OOO...OOO..\n' +
        'O....O.O....O\n' +
        'O....O.O....O\n' +
        'O....O.O....O\n' +
        '.............\n' +
        '..OOO...OOO..'
      ),
    },

    // —— 飞船（spaceships）——
    { id: 'glider', name: '滑翔机 (Glider)', category: '飞船', cells: fromAscii('.O.\n..O\nOOO') },
    {
      id: 'lwss', name: '轻型飞船 (LWSS)', category: '飞船', cells: fromAscii(
        'O..O.\n' +
        '....O\n' +
        'O...O\n' +
        '.OOOO'
      ),
    },

    // —— 发射机（guns）——
    { id: 'gosper', name: '高斯帕滑翔机枪 (Gosper Gun)', category: '发射机', cells: fromCoords(gosperCoords) },
  ];

  // 用离散几何构造种子，每个格子只写一次。组合沿用已有图案的精确坐标。
  function add(id,name,category,shape) {
    const cells = typeof shape==='string' ? fromAscii(shape) : fromCoords(shape);
    Templates.push({id,name,category,cells});
  }
  function field(radius,inside) {
    const cells=[];
    for(let y=-radius;y<=radius;y++) for(let x=-radius;x<=radius;x++) {
      if (inside(Math.abs(x),Math.abs(y))) cells.push([x,y]);
    }
    return cells;
  }
  function group(id,origins) {
    const cells=Templates.find(t=>t.id===id).cells;
    return origins.flatMap(([a,b,sx=1,sy=1])=>cells.map(([x,y])=>[a+sx*x,b+sy*y]));
  }
  const corners = (distance,sign=1)=>[-1,1].flatMap(x=>[-1,1].map(y=>
    [distance*x,distance*y,sign*x,sign*y]));
  add('ship','小船 (Ship)','静物','OO.\nO.O\n.OO');
  add('snake','蛇形 (Snake)','静物','OO.O\nO.OO');
  add('barge','驳船 (Barge)','静物','.O..\nO.O.\n.O.O\n..O.');
  add('longboat','长舟 (Long boat)','静物','OO..\nO.O.\n.O.O\n..O.');
  add('clock','时钟 (Clock)','振荡器','..O.\nO.O.\n.O.O\n.O..');
  add('pentadecathlon','十五拍 (Pentadecathlon)','振荡器','..O....O..\nOO.OOOO.OO\n..O....O..');
  add('quartet','四重奏','振荡器',group('blinker',corners(4)));
  add('mwss','中型飞船 (MWSS)','飞船','..O...\nO...O.\n.....O\nO....O\n.OOOOO');
  add('hwss','重型飞船 (HWSS)','飞船','..OO...\nO....O.\n......O\nO.....O\n.OOOOOO');
  add('rpentomino','R 五连格 (R-pentomino)','种子','.OO\nOO.\n.O.');
  add('acorn','橡果 (Acorn)','种子','.O.....\n...O...\nOO..OOO');
  add('diehard','顽石 (Diehard)','种子','......O.\nOO......\n.O...OOO');
  add('bunnies','双兔 (Bunnies)','种子','O.....O.\n..O...O.\n..O..O.O\n.O.O....');
  add('ribbon','长弦','几何',field(14,(x,y)=>y===0));
  add('diamond','菱形双环','几何',field(10,(x,y)=>x+y===10 || x+y===5));
  add('orbit','同心圆','几何',field(12,(x,y)=>[4,8,12].includes(Math.round(Math.hypot(x,y)))));
  add('star','八角星','几何',field(10,(x,y)=>!x || !y || x===y));
  add('lattice','交错棋格','几何',field(9,(x,y)=>(x+y)%2===0));
  add('petal','四叶花','几何',field(12,(x,y)=>Math.round(Math.hypot(x-6,y-6))===5));
  add('inward','四向碰撞','组合',group('glider',corners(9,-1)));
  add('outward','向外扩散','组合',group('glider',corners(3)));
  add('fleet','滑翔机编队','组合',group('glider',[[0,0],[6,0],[12,0],[0,6],[0,12]]));
  add('duel','飞船相遇','组合',group('lwss',[[0,0],[26,1,-1,1]]));
  add('twins','双脉冲星','组合',group('pulsar',[[0,0],[17,0]]));

  CA.Templates = Templates;
  CA.templateFromAscii = fromAscii;
  CA.templateFromCoords = fromCoords;
})(window.CA = window.CA || {});
