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
      if (this.states===2) {
        for (let i=0;i<this.data.length;i++) c+=this.data[i];
      } else {
        for (let i=0;i<this.data.length;i++) if (this.data[i]!==0) c++;
      }
      return c;
    }

    clone() {
      const g = new Grid(this.width, this.height, this.states);
      g.data.set(this.data);
      return g;
    }
  }

  // 二值 Moore 邻域可分为 X、Y（以及 Z）三个方向的连续三项求和。
  // 只在行/层交界处处理边界，微型环绕棋盘依旧按方向重复计数。
  class BinaryKernel {
    constructor(birth,survival,volume=false) {
      this.span = volume ? 27 : 9;
      const table = this.table = new Uint8Array(2*this.span+1);
      for (const n of birth) table[n] = 1;
      // 总和包含中心。活格的查表位置额外偏移一格以扣除中心。
      for (const n of survival) table[this.span+1+n] = 1;
    }

    step(grid,wrap) {
      const {width:w,height:h,data} = grid;
      const p = w*h, len = data.length;
      const {span,table} = this;
      if (this.rows?.length!==len) {
        this.rows = new Uint8Array(len);
        if (span===27) this.planes = new Uint8Array(len);
      }
      const {rows,planes} = this;
      for (let i=0;i<len;i+=w) {
        const end = i+w-1;
        let prev = wrap ? data[end] : 0;
        for (let k=i;k<end;k++) {
          rows[k] = prev + data[k] + data[k+1];
          prev = data[k];
        }
        rows[end] = prev + data[end] + (wrap ? data[i] : 0);
      }
      // 先写入所有行和，此后能安全地逐格覆写原有数据，无需复制整盘。
      for (let layer=0;layer<len;layer+=p) {
        for (let i=layer;i<layer+p;i+=w) {
          const up = i===layer ? (wrap ? p-w : null) : -w;
          const down = i===layer+p-w ? (wrap ? w-p : null) : w;
          for (let k=i;k<i+w;k++) {
            const sum = rows[k] + (up===null ? 0 : rows[k+up]) + (down===null ? 0 : rows[k+down]);
            if (span===9) data[k] = table[sum+9*data[k]];
            else planes[k] = sum;
          }
        }
      }
      if (span===9) return;
      for (let i=0;i<len;i+=p) {
        const below = i===0 ? (wrap ? len-p : null) : -p;
        const above = i===len-p ? (wrap ? p-len : null) : p;
        for (let k=i;k<i+p;k++) {
          const sum = planes[k] + (below===null ? 0 : planes[k+below]) + (above===null ? 0 : planes[k+above]);
          data[k] = table[sum+27*data[k]];
        }
      }
    }
  }

  CA.BinaryKernel = BinaryKernel;
  Grid.MOORE = MOORE;
  CA.Grid = Grid;
})(window.CA = window.CA || {});
