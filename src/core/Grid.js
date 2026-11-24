/**
 * Grid —— 网格数据结构
 * ----------------------------------------------------------------------------
 * 使用扁平化的 Uint8Array 存储每个单元格的状态（0 = 死/背景，>0 = 存活/不同颜色）。
 * 提供邻居计数、随机化、克隆等通用操作，供所有规则引擎复用。
 */
(function (CA) {
  'use strict';

  // Moore 邻域（8 邻域）偏移量
  const MOORE = [
    [-1, -1], [0, -1], [1, -1],
    [-1,  0],          [1,  0],
    [-1,  1], [0,  1], [1,  1],
  ];

  class Grid {
    constructor(width, height, states = 2) {
      this.width = width;
      this.height = height;
      this.states = states; // 单元格支持的最大状态数（用于取模）
      this.data = new Uint8Array(width * height);
    }

    idx(x, y) { return y * this.width + x; }

    inBounds(x, y) {
      return x >= 0 && x < this.width && y >= 0 && y < this.height;
    }

    get(x, y) {
      if (!this.inBounds(x, y)) return 0;
      return this.data[this.idx(x, y)];
    }

    set(x, y, v) {
      if (!this.inBounds(x, y)) return;
      this.data[this.idx(x, y)] = ((v % this.states) + this.states) % this.states;
    }

    toggle(x, y) {
      if (!this.inBounds(x, y)) return;
      const i = this.idx(x, y);
      this.data[i] = this.data[i] ? 0 : 1;
    }

    /** Bresenham continuous integer-cell stroke. */
    paintLine(x0,y0,x1,y1,value) {
      let dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,err=dx+dy;
      for (;;) {
        this.set(x0,y0,value);
        if(x0===x1&&y0===y1)break;
        const e=2*err;
        if(e>=dy){err+=dy;x0+=sx;}
        if(e<=dx){err+=dx;y0+=sy;}
      }
    }

    clear() { this.data.fill(0); }

    setAll(arr) { this.data.set(arr); }

    /** 按概率 p 随机填充存活单元格 */
    randomize(p = 0.3) {
      for (let i = 0; i < this.data.length; i++) {
        this.data[i] = Math.random() < p ? 1 : 0;
      }
    }

    /** 统计 (x,y) 的 8 邻域中存活（状态非 0）单元格数量 */
    countLiveNeighbors(x, y, wrap = true) {
      let count = 0;
      const w = this.width, h = this.height;
      for (let k = 0; k < 8; k++) {
        let nx = x + MOORE[k][0];
        let ny = y + MOORE[k][1];
        if (wrap) {
          nx = (nx + w) % w;
          ny = (ny + h) % h;
        } else if (!this.inBounds(nx, ny)) {
          continue;
        }
        if (this.data[this.idx(nx, ny)] !== 0) count++;
      }
      return count;
    }

    /** 当前存活单元格总数 */
    population() {
      let c = 0;
      for (let i = 0; i < this.data.length; i++) if (this.data[i] !== 0) c++;
      return c;
    }

    clone() {
      const g = new Grid(this.width, this.height, this.states);
      g.data.set(this.data);
      return g;
    }
  }

  Grid.MOORE = MOORE;
  CA.Grid = Grid;
})(window.CA = window.CA || {});
