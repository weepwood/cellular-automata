/** 视口只读棋盘。绘制、平移与命中检测共用同一个像素原点和比例。 */
(function (CA) {
  'use strict';
  const colors = ['#0e181e', '#6feabd', '#6cbaff', '#fc9fc7', '#ffd56d', '#ff8676',
    '#b799ff', '#79dfea', '#ffa657', '#b2e380', '#53d7c6', '#e3b341'];

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.showGrid = true;
      this.autoFit = true;
      this.cellSize = 14;
      this.x = this.y = 0;
    }

    resize(cols, rows) {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const cx = (this.width / 2 - this.x) / this.cellSize;
      const cy = (this.height / 2 - this.y) / this.cellSize;
      this.cols = cols;
      this.rows = rows;
      this.width = Math.max(1, rect.width);
      this.height = Math.max(1, rect.height);
      this.canvas.width = Math.round(this.width * dpr);
      this.canvas.height = Math.round(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (this.autoFit || !Number.isFinite(cx)) this.fit();
      else this.center(cx, cy);
    }

    fit() {
      this.autoFit = true;
      this.cellSize = Math.min(this.width / this.cols, this.height / this.rows);
      this.center(this.cols / 2, this.rows / 2);
    }

    center(cx, cy) {
      this.x = this.width / 2 - cx * this.cellSize;
      this.y = this.height / 2 - cy * this.cellSize;
      this.pan(0, 0);
    }

    zoom(value,event) {
      const rect = this.canvas.getBoundingClientRect();
      const px = event ? event.clientX-rect.left : this.width/2;
      const py = event ? event.clientY-rect.top : this.height/2;
      const factor = value/this.cellSize;
      this.autoFit = false;
      this.x = px-(px-this.x)*factor;
      this.y = py-(py-this.y)*factor;
      this.cellSize = value;
      this.pan(0,0);
    }

    pan(dx, dy) {
      const clamp = (offset, gap) => gap >= 0 ? gap / 2 : Math.max(gap, Math.min(0, offset));
      this.x = clamp(this.x + dx, this.width - this.cols * this.cellSize);
      this.y = clamp(this.y + dy, this.height - this.rows * this.cellSize);
    }

    eventToCell(evt) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: Math.floor((evt.clientX - rect.left - this.x) / this.cellSize),
        y: Math.floor((evt.clientY - rect.top - this.y) / this.cellSize),
      };
    }

    colorFor(state, palette) {
      if (state === 0) return null;
      if (palette?.length) return palette[state % palette.length];
      return colors[state] || 'hsl(' + (state * 137.5 % 360) + ', 75%, 68%)';
    }

    // 全盘密集视图一次提交像素图，放大后仍只画可见格。
    drawBitmap(grid,color) {
      const {ctx,x,y,cellSize} = this;
      const {width:w,height:h,data} = grid;
      if (!this.bitmap || this.bitmap.width!==w || this.bitmap.height!==h) {
        this.bitmap = document.createElement('canvas');
        this.bitmap.width = w;
        this.bitmap.height = h;
        this.image = this.bitmap.getContext('2d').createImageData(w,h);
        this.words = new Uint32Array(this.image.data.buffer);
      }
      const rgba = hex=>new Uint32Array(new Uint8Array([1,3,5].map(k=>
        parseInt(hex.slice(k,k+2),16)).concat(255)).buffer)[0];
      const on = rgba(color), off = rgba(colors[0]);
      const words = this.words;
      for (let i=0;i<data.length;i++) words[i] = data[i] ? on : off;
      this.bitmap.getContext('2d').putImageData(this.image,0,0);
      ctx.imageSmoothingEnabled = cellSize*(window.devicePixelRatio || 1)<1;
      ctx.drawImage(this.bitmap,x,y,w*cellSize,h*cellSize);
      ctx.imageSmoothingEnabled = true;
    }

    draw(grid, palette) {
      const { ctx, cellSize: size, x, y } = this;
      const w = grid.width * size, h = grid.height * size;
      ctx.fillStyle = '#0a1116';
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.fillStyle = colors[0];
      ctx.fillRect(x, y, w, h);
      const live = this.colorFor(1,palette);
      if (size<3 && grid.states===2 && grid.data.length>=20000 &&
          Math.max(grid.width,grid.height)<=4096 && /^#[0-9a-f]{6}$/i.test(live)) {
        this.drawBitmap(grid,live);
        return;
      }
      const left = Math.max(0, Math.floor(-x / size));
      const top = Math.max(0, Math.floor(-y / size));
      const right = Math.min(grid.width, Math.ceil((this.width - x) / size));
      const bottom = Math.min(grid.height, Math.ceil((this.height - y) / size));
      for (let row = top; row < bottom; row++) {
        for (let col = left; col < right; col++) {
          const state = grid.get(col, row);
          if (!state) continue;
          ctx.fillStyle = this.colorFor(state, palette);
          const gap=size>=7&&this.showGrid?Math.min(1,size*.07):0;
          ctx.fillRect(x + col * size+gap, y + row * size+gap, size-2*gap, size-2*gap);
        }
      }
      if (this.showGrid && size >= 3) {
        ctx.strokeStyle = '#1b3038';
        ctx.lineWidth = size < 6 ? 0.5 : 1;
        ctx.beginPath();
        for (let col = left; col <= right; col++) {
          const px = Math.round(x + col * size) + 0.5;
          ctx.moveTo(px, y);
          ctx.lineTo(px, y + h);
        }
        for (let row = top; row <= bottom; row++) {
          const py = Math.round(y + row * size) + 0.5;
          ctx.moveTo(x, py);
          ctx.lineTo(x + w, py);
        }
        ctx.stroke();
      }
    }
  }
  CA.Renderer = Renderer;
})(window.CA = window.CA || {});
