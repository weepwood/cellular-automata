/**
 * Renderer —— 基于 Canvas 的网格可视化
 * ----------------------------------------------------------------------------
 * 负责把 Grid 数据绘制到 <canvas>：背景、存活单元格（按状态取色）、网格线。
 * 同时提供 eventToCell() 将鼠标事件坐标换算为网格坐标，支撑鼠标绘制交互。
 * 支持 devicePixelRatio 高清渲染。状态 0 恒为背景（透明），>0 按调色板取色，
 * 因此天然支持兰顿蚂蚁等多色规则。
 */
(function (CA) {
  'use strict';

  const DEFAULT_PALETTE = [
    '#0d1117', // 0 背景（实际不绘制）
    '#39d353', // 1 绿
    '#58a6ff', // 2 蓝
    '#f778ba', // 3 粉
    '#ffd33d', // 4 黄
    '#ff7b72', // 5 红
    '#a371f7', // 6 紫
    '#79c0ff', // 7 浅蓝
    '#ffa657', // 8 橙
    '#7ee787', // 9 浅绿
    '#56d4dd', // 10 青
    '#e3b341', // 11 金
  ];
  const BG = '#0d1117';
  const GRID_LINE = '#1b2230';

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cellSize = 12;
      this.showGrid = true;
    }

    /** 根据列数/行数与单元格尺寸调整画布像素（含 DPR 缩放） */
    resize(cols, rows) {
      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = Math.round(cols * this.cellSize * dpr);
      this.canvas.height = Math.round(rows * this.cellSize * dpr);
      this.canvas.style.width = (cols * this.cellSize) + 'px';
      this.canvas.style.height = (rows * this.cellSize) + 'px';
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    colorFor(state, palette) {
      if (state === 0) return null;
      const p = palette || DEFAULT_PALETTE;
      return p[state % p.length];
    }

    draw(grid, palette) {
      const ctx = this.ctx;
      const cs = this.cellSize;
      const w = grid.width, h = grid.height;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w * cs, h * cs);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const s = grid.get(x, y);
          if (s !== 0) {
            ctx.fillStyle = this.colorFor(s, palette);
            ctx.fillRect(x * cs, y * cs, cs, cs);
          }
        }
      }

      if (this.showGrid) {
        ctx.strokeStyle = GRID_LINE;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x++) {
          ctx.moveTo(x * cs + 0.5, 0);
          ctx.lineTo(x * cs + 0.5, h * cs);
        }
        for (let y = 0; y <= h; y++) {
          ctx.moveTo(0, y * cs + 0.5);
          ctx.lineTo(w * cs, y * cs + 0.5);
        }
        ctx.stroke();
      }
    }

    /** 鼠标事件 -> 网格坐标 */
    eventToCell(evt) {
      const rect = this.canvas.getBoundingClientRect();
      const x = Math.floor((evt.clientX - rect.left) / this.cellSize);
      const y = Math.floor((evt.clientY - rect.top) / this.cellSize);
      return { x, y };
    }
  }

  CA.Renderer = Renderer;
})(window.CA = window.CA || {});
