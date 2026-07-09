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
    [0, 5], [1, 5], [10, 5], [14, 5], [16, 5], [17, 5], [18, 5], [23, 5], [25, 5],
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
        '.OOO.'
      ),
    },

    // —— 发射机（guns）——
    { id: 'gosper', name: '高斯帕滑翔机枪 (Gosper Gun)', category: '发射机', cells: fromCoords(gosperCoords) },
  ];

  CA.Templates = Templates;
  CA.templateFromAscii = fromAscii;
  CA.templateFromCoords = fromCoords;
})(window.CA = window.CA || {});
