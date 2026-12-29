/** 与平面视图共用画布，不写入模拟状态。按相机方向从远到近绘制正交投影的柱体。 */
(function (CA) {
  'use strict';
  // 二维调色板为十六进制时直接计算受光面颜色，每帧每种状态只计算一次。
  function tint(color,shade) {
    if (!/^#[a-f0-9]{6}$/i.test(color)) return null;
    const channels = [0,21,35].map((base,i)=>{
      const value = parseInt(color.slice(1+i*2,3+i*2),16);
      return Math.round(value*(1-shade)+base*shade);
    });
    return 'rgb('+channels.join(',')+')';
  }

  class VoxelRenderer {
    constructor(view) {
      this.view = view;
      this.fit();
    }

    fit() {
      this.yaw = null;
      this.scale = 1;
      this.dx = this.dy = 0;
    }

    orbit(dx,dy) {
      this.yaw += dx * .009;
      this.pitch = Math.min(1.48,Math.max(.18,this.pitch+dy*.008));
    }

    pan(dx,dy) {
      const max=Math.max(.5,this.scale*.6);
      this.dx = Math.min(max,Math.max(-max,this.dx+dx/this.view.width));
      this.dy = Math.min(max,Math.max(-max,this.dy+dy/this.view.height));
    }

    zoom(scale) { this.scale = Math.max(.4,Math.min(6,scale)); }

    draw(auto) {
      const {ctx,width,height,showGrid} = this.view;
      const {grid,wrap} = auto;
      const palette = auto.rule.palette();
      const shades = [];
      const w = grid.width, h = grid.height;
      if (this.yaw===null) {
        // 纵向棋盘减小斜转角，以免长边投影把窄屏上的格子挤得过小。
        const portrait = height>width && h>w;
        this.yaw = portrait ? .17 : .47;
        this.pitch = portrait ? .92 : .68;
      }
      const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      const p = Math.sin(this.pitch), z = Math.cos(this.pitch);
      const size = .94*this.scale*Math.min(width/(w*Math.abs(c)+h*Math.abs(s)),
        height/((w*Math.abs(s)+h*Math.abs(c))*p + z*4));
      this.camera={cx:width*(.5+this.dx),cy:height*(.5+this.dy),c,s,p,z,size,w,h,center:1.7};
      const project = (x,y,elevation=0) => [
        width*(.5+this.dx) + ((x-w/2)*c-(y-h/2)*s)*size,
        height*(.5+this.dy) + (((x-w/2)*s+(y-h/2)*c)*p+(1.7-elevation)*z)*size
      ];
      const face = (points,color,shade=0) => {
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        if (shade) {
          ctx.globalAlpha = shade;
          ctx.fillStyle = '#001523';
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      };
      const bg = ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,Math.max(width,height)*.64);
      bg.addColorStop(0,'#1c3440');
      bg.addColorStop(1,'#080d13');
      ctx.fillStyle = bg;
      ctx.fillRect(0,0,width,height);
      const corners = [[0,0],[w,0],[w,h],[0,h]];
      face(corners.map(([x,y])=>project(x,y,-.5)),'#071118');
      face(corners.map(([x,y])=>project(x,y)),'#152831');
      ctx.strokeStyle = '#53818a';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (showGrid) {
        const step = Math.max(1,Math.ceil(3/size));
        ctx.beginPath();
        for (let x=step;x<w;x+=step) {
          ctx.moveTo(...project(x,0)); ctx.lineTo(...project(x,h));
        }
        for (let y=step;y<h;y+=step) {
          ctx.moveTo(...project(0,y)); ctx.lineTo(...project(w,y));
        }
        ctx.strokeStyle = '#29414c';
        ctx.lineWidth = .8;
        ctx.stroke();
      }

      // 高密度大盘仅在显示时合并邻近柱。每块用第一个着色格的颜色、邻居数。
      let stride = 1;
      if (auto.population > 16000) {
        while (Math.ceil(w/stride)*Math.ceil(h/stride)>16000) stride++;
      }
      const cols = Math.ceil(w/stride), rows = Math.ceil(h/stride);
      const signX = s>=0 ? 1 : -1, signY = c>=0 ? 1 : -1;
      for (let j=0;j<rows;j++) {
        const y = (signY>0 ? j : rows-1-j)*stride;
        const bottom = Math.min(h,y+stride);
        for (let i=0;i<cols;i++) {
          const x = (signX>0 ? i : cols-1-i)*stride;
          const right = Math.min(w,x+stride);
          let state = 0, n = 0;
          for (let v=y;v<bottom && !state;v++) for (let u=x;u<right;u++) {
            state = grid.get(u,v);
            if (state) { n = grid.countLiveNeighbors(u,v,wrap); break; }
          }
          if (!state) continue;
          const index = grid.states===2 ? n : state;
          if (!shades[index]) {
            const ramp=['#50c6c3','#4ad9bc','#5ee8b6','#75efb0','#8af4ab','#9af8a5','#b6ff9f','#ceff99','#e2ff95'];
            const color = grid.states===2 ? ramp[n] : this.view.colorFor(state,palette);
            shades[index] = [color,tint(color,.55),tint(color,.28)];
          }
          const [color,dark,light] = shades[index];
          const rise = (.75+n*.40)*size*z;
          const x0 = x+.048, x1 = right-.048, y0 = y+.048, y1 = bottom-.048;
          const nx = signX>0 ? x1 : x0, ny = signY>0 ? y1 : y0;
          const fx = signX>0 ? x0 : x1, fy = signY>0 ? y0 : y1;
          const a = project(nx,ny), b = project(nx,fy), d = project(fx,ny);
          const ta = [a[0],a[1]-rise], tb = [b[0],b[1]-rise], td = [d[0],d[1]-rise];
          const tc = [b[0]+d[0]-a[0],b[1]+d[1]-a[1]-rise];
          face([a,b,tb,ta],dark || color,dark ? 0 : .53);
          face([a,d,td,ta],light || color,light ? 0 : .28);
          face([ta,tb,tc,td],color);
          if (size>7) {
            ctx.strokeStyle = '#f4fffb65';
            ctx.lineWidth = .7;
            ctx.stroke();
          }
        }
      }
      return stride;
    }
  }
  CA.VoxelRenderer = VoxelRenderer;
})(window.CA = window.CA || {});
