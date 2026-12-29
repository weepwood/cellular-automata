/** 空间体素与时间层共用正交相机。轴的含义由调用者明确指定。 */
(function (CA) {
  'use strict';
  const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function lighting(t,trail) {
    if (!trail) t=Math.min(1,Math.max(0,(t-.25)*2));
    const base=trail ? [79,117,208] : [61,141,209];
    const mid=trail ? [59,206,198] : [60,228,192];
    const high=trail ? [202,255,171] : [255,211,131];
    const rgb=t<.56 ? blend(base,mid,t/.56) : blend(mid,high,(t-.56)/.44);
    return [1,.52,.76].map(f=>'rgb('+rgb.map(c=>Math.round(c*f)).join(',')+')');
  }

  class LayerRenderer extends CA.VoxelRenderer {
    constructor(view,trail=false) {
      super(view);
      this.trail=trail;
    }

    // 选中层顶面的逆变换，允许旋转、平移、缩放后继续编辑同一层。
    hit(e) {
      const r=this.view.canvas.getBoundingClientRect();
      const {cx,cy,c,s,p,z,size,w,h,center}=this.camera;
      const u=(e.clientX-r.left-cx)/size;
      const v=((e.clientY-r.top-cy)/size+(this.slice+1-center)*z)/p;
      return [Math.floor(w/2+u*c+v*s),Math.floor(h/2-u*s+v*c)];
    }

    drawVolume(auto,slice=null,mini=false) {
      const {width:w,height:h,depth:d,grid}=auto;
      const layers=Array.from({length:d},(_,i)=>grid.data.subarray(i*w*h,(i+1)*w*h));
      return this.paint(w,h,layers,auto.population,slice,mini);
    }

    drawTrail(auto,frames) {
      return this.paint(auto.width,auto.height,frames.map(f=>f.data),
        frames.reduce((n,f)=>n+f.population,0),null,false);
    }

    paint(w,h,layers,total,slice,mini) {
      const {ctx,width,height}=this.view, trail=this.trail;
      const depth=layers.length;
      if (this.yaw===null) {
        this.yaw=trail && h>w ? .21 : trail ? .43 : .26;
        this.pitch=trail ? .54 : .92;
      }
      this.slice=slice;
      const cut=slice!==null;
      const c=Math.cos(this.yaw),s=Math.sin(this.yaw),p=Math.sin(this.pitch),z=Math.cos(this.pitch);
      const center=cut ? slice+1 : depth/2;
      const cx=width*(.5+this.dx),cy=height*(.5+this.dy)+(mini?0:5);
      const plane=Math.abs(s)*w+Math.abs(c)*h;
      const visibleDepth=cut ? 1 : depth;
      const size=this.scale*(mini ? .98 : .93)*Math.min(width/(Math.abs(c)*w+Math.abs(s)*h),
        height/(plane*p+z*visibleDepth));
      this.camera={cx,cy,c,s,p,z,size,w,h,center};
      const project=(x,y,level)=>[cx+((x-w/2)*c-(y-h/2)*s)*size,
        cy+(((x-w/2)*s+(y-h/2)*c)*p-(level-center)*z)*size];
      const line=(a,b)=>{ctx.moveTo(...a);ctx.lineTo(...b);};
      const polygon=(a,b,c,d,color)=>{
        ctx.fillStyle=color;
        ctx.beginPath();
        ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d);
        ctx.closePath(); ctx.fill();
      };
      const corners=[[0,0],[w,0],[w,h],[0,h]];
      const outline=level=>{
        ctx.beginPath();
        for(let i=0;i<4;i++) line(project(...corners[i],level),project(...corners[(i+1)%4],level));
        ctx.stroke();
      };
      if (!mini) {
        const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(width,height)*.68);
        bg.addColorStop(0,'#162f3b'); bg.addColorStop(1,'#080e15');
        ctx.fillStyle=bg;
        ctx.fillRect(0,0,width,height);
        const floor=cut?slice:0;
        polygon(...corners.map(([x,y])=>project(x,y,floor)),'#10212b');
        ctx.lineWidth=1;
        ctx.strokeStyle='#477181';
        outline(floor);
        if (!trail && !cut) {
          ctx.strokeStyle='#54809070';
          outline(depth);
          ctx.beginPath();
          for (const point of corners) line(project(...point,0),project(...point,depth));
          ctx.stroke();
        }
        if (this.view.showGrid || cut) {
          const gap=Math.max(1,Math.ceil(5/size));
          ctx.beginPath();
          const gridLevel=cut ? slice+1 : 0;
          for(let x=0;x<=w;x+=gap) line(project(x,0,gridLevel),project(x,h,gridLevel));
          for(let y=0;y<=h;y+=gap) line(project(0,y,gridLevel),project(w,y,gridLevel));
          ctx.strokeStyle=cut?'#476779':'#203b48';
          ctx.stroke();
        }
      }

      // 在底面投下每个占用列的正投影，增强悬空图案与底面的距离感。
      if (!mini && !cut && !trail && total<6500) {
        ctx.beginPath();
        for(let i=0;i<w*h;i++) {
          if (!layers.some(layer=>layer[i])) continue;
          const x=i%w,y=Math.floor(i/w);
          ctx.moveTo(...project(x,y,0));
          ctx.lineTo(...project(x+1,y,0)); ctx.lineTo(...project(x+1,y+1,0));
          ctx.lineTo(...project(x,y+1,0)); ctx.closePath();
        }
        ctx.fillStyle='#040a11a8';
        ctx.fill();
      }
      // 保留每个时间层。大盘显示仅合并同层的 XY 邻块，切片始终逐格。
      let stride=1;
      if (!cut && total>18000) {
        while (Math.ceil(w/stride)*Math.ceil(h/stride)*depth>18000) stride++;
      }
      const cols=Math.ceil(w/stride),rows=Math.ceil(h/stride);
      const sx=s>=0?1:-1,sy=c>=0?1:-1;
      const rise=size*z*(trail ? .94 : .96);
      const margin=.036;
      ctx.strokeStyle='#dcfff937';
      ctx.lineWidth=.75;
      for(let k=cut?slice:0;k<(cut?slice+1:depth);k++) {
        const data=layers[k];
        const f=depth===1?1:k/(depth-1);
        const [top,dark,light]=lighting(f,trail);
        for(let j=0;j<rows;j++) {
          const y=(sy>0?j:rows-1-j)*stride, bottom=Math.min(h,y+stride);
          for(let i=0;i<cols;i++) {
            const x=(sx>0?i:cols-1-i)*stride, right=Math.min(w,x+stride);
            let live=data[y*w+x];
            if (!live && stride>1) {
              for(let b=y;b<bottom && !live;b++) for(let a=x;a<right;a++) {
                if (data[b*w+a]) { live=1; break; }
              }
            }
            if (!live) continue;
            const nx=sx>0 ? right-margin : x+margin,fx=sx>0 ? x+margin : right-margin;
            const ny=sy>0 ? bottom-margin : y+margin,fy=sy>0 ? y+margin : bottom-margin;
            const a=project(nx,ny,k),b=project(nx,fy,k),d=project(fx,ny,k);
            if (a[0]<-size*stride*2 || a[0]>width+size*stride*2 ||
                a[1]<-size*stride*2 || a[1]>height+size*stride*3) continue;
            const ta=[a[0],a[1]-rise],tb=[b[0],b[1]-rise],td=[d[0],d[1]-rise];
            const tc=[tb[0]+td[0]-ta[0],tb[1]+td[1]-ta[1]];
            polygon(a,b,tb,ta,dark);
            polygon(a,d,td,ta,light);
            polygon(ta,tb,tc,td,top);
            if (size>7 && !mini) ctx.stroke();
          }
        }
      }
      if (cut) { ctx.strokeStyle='#8ff3d2'; outline(slice+1); }
      return stride;
    }
  }

  function preview(canvas,auto) {
    const r=new CA.Renderer(canvas);
    r.width=canvas.width;r.height=canvas.height;
    r.ctx.setTransform(1,0,0,1,0,0);
    const view=new LayerRenderer(r);
    view.scale=1.04;
    view.drawVolume(auto,null,true);
  }
  CA.LayerRenderer=LayerRenderer;
  CA.volumePreview=preview;
})(window.CA = window.CA || {});
