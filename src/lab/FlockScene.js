(function(CA) {
  'use strict';
  const {W,H,unpack,near}=CA.flock;
  const {dot}=CA.habitat;
  const {line,surface,inks}=CA.plots;
  const tau=2*Math.PI;
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
  function ring(g,x,y,r,color,dash=[]) {
    g.strokeStyle=color;g.lineWidth=1;g.setLineDash(dash);
    g.beginPath();g.arc(x,y,r,0,tau);g.stroke();g.setLineDash([]);
  }

  // 竖屏将逻辑水域整体旋转 90°，不拉伸个体或改变计算坐标。
  function camera(w,h,view) {
    const portrait=h>w*1.12,base=Math.min(w/(portrait?H:W),h/(portrait?W:H))*.957;
    const scale=base*view.zoom;
    const centerX=w/2+view.dx*base,centerY=h/2+view.dy*base;
    return {scale,base,portrait,centerX,centerY,
      screen(x,y) {
        return [centerX+scale*(portrait?H/2-y:x-W/2),centerY+scale*(portrait?x-W/2:y-H/2)];
      },
      world(x,y) {
        const u=(x-centerX)/scale,v=(y-centerY)/scale;
        return [W/2+(portrait?v:u),H/2+(portrait?-u:v)];
      }
    };
  }

  function inspect(g,proj,s,i,frame,id) {
    const {x,y,a}=unpack(frame.data),fish=s.spec.fish,scale=proj.scale;
    const [cx,cy]=proj.screen(x[id],y[id]);
    const info=s.spec.inspect(frame,s.params[i],s.config,s.t,id);
    const angle=proj.portrait?Math.PI/2:0;
    const colors=['#ff8a78','#69c6ff','#8bebad'];
    g.save();g.translate(cx,cy);g.rotate(angle);
    const radius=(fish?115:68)*scale;
    g.beginPath();g.moveTo(0,0);
    const arc=fish?Math.acos(-.8):Math.PI;
    g.arc(0,0,radius,a[id]-arc,a[id]+arc);g.closePath();
    g.fillStyle='#85deff14';g.fill();g.strokeStyle='#d8f9ff96';g.lineWidth=1;g.stroke();
    if(fish)ring(g,0,0,s.params[i]*scale,colors[1],[5,4]);
    ring(g,0,0,(fish?8:12)*scale,colors[0]);
    for(const {dx,dy,d} of info.neighbors) {
      const ink=colors[d<(fish?8:12)?0:!fish||d<=s.params[i]?1:2];
      line(g,ink+'6b',[[0,0],[dx*scale,dy*scale]],.8);
      dot(g,dx*scale,dy*scale,2.4,ink);
    }
    g.restore();
    return info;
  }
  function arrow(g,x,y,dir,len,color,width) {
    g.save();g.translate(x,y);g.rotate(dir);
    line(g,color,[[3,0],[len,0],[len-5,-3],[len,0],[len-5,3]],width);
    g.restore();
  }
  function draw(canvas,s,i,view={zoom:1,dx:0,dy:0,trails:true}) {
    const box=surface(canvas);
    if(!box)return;
    const {g,w,h}=box,fish=s.spec.fish;
    const frame=view.delay?CA.orbit.sample(s,i,view.delay):s.frames[i][s.t];
    if(view.spatial)return CA.flockVolume(canvas,box,s,i,view,frame);
    CA.habitat.draw(canvas,g,fish,w,h);
    const follow=view.follow&&Number.isInteger(view.id);
    const proj=canvas.projection=camera(w,h,view);
    if(follow){
      const data=unpack(frame.data),j=view.id;
      const [cx,cy]=proj.screen(data.x[j],data.y[j]);
      const dx=w/2-cx,dy=h/2-cy;
      const oldScreen=proj.screen,oldWorld=proj.world;
      proj.screen=(x,y)=>{const [a,b]=oldScreen(x,y);return [a+dx,b+dy];};
      proj.world=(x,y)=>oldWorld(x-dx,y-dy);
      proj.centerX+=dx;proj.centerY+=dy;
    }
    const {scale,portrait,screen}=proj;
    const {t,config}=s,series=s.frames[i],{x,y,a}=unpack(frame.data);
    const id=view.id,selected=Number.isInteger(id)&&id<x.length;
    // 密集群体缩短普通尾迹，保留所选个体的完整历史与大小。
    const density=Math.min(1,Math.sqrt(150/x.length));
    const size=Math.min(5.6,Math.max(.42,scale)*(fish?1.12:1.03));
    if(config.rock){
      const [cx,cy]=screen(W/2,H/2);
      dot(g,cx,cy,32*scale,'#121f3299');
      ring(g,cx,cy,32*scale,'#ffddab');ring(g,cx,cy,79*scale,'#ffdfba77',[3,5]);
    }
    for(const event of config.events){
      const dt=t-event.at;
      if(dt<0||dt>18) continue;
      const [cx,cy]=screen(event.x,event.y);
      g.globalAlpha=1-dt/19;
      ring(g,cx,cy,(8+dt*5)*scale,'#fffbe8');
      ring(g,cx,cy,(3+dt*4)*scale,'#fffbe89a');
      g.globalAlpha=1;
    }
    if(fish&&selected){
      const [u,v]=screen(frame.X,frame.Y);
      line(g,'#ddffffc9',[[u-5,v],[u+5,v]],1.4);
      line(g,'#ddffffc9',[[u,v-5],[u,v+5]],1.4);
    }
    const info=selected?inspect(g,proj,s,i,frame,id):null;
    if(view.trails||selected){
      const past=series.slice(Math.max(0,t-36),t+1).map(f=>unpack(f.data));
      for(let j=0;j<x.length;j++){
        const k=id===j?36:Math.round((fish?22:13)*density);
        if(!view.trails&&id!==j)continue;
        const last=Math.max(0,past.length-1-k);
        g.strokeStyle=id===j?'#ffffff':fish?'#bdf4ee4a':'#eff6ff3a';
        g.lineWidth=id===j?2:Math.min(2,size*.75);
        g.beginPath();
        for(let m=past.length-1;m>=last;m--){
          const r=past[m];
          if(m<past.length-1&&Math.abs(r.x[j]-past[m+1].x[j])+Math.abs(r.y[j]-past[m+1].y[j])>6)break;
          const p=screen(r.x[j],r.y[j]);g.lineTo(p[0],p[1]);
        }
        g.stroke();
      }
    }
    const rot=portrait?Math.PI/2:0;
    const animate=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:t-(view.delay||0);
    for(let j=0;j<x.length;j++){
      const [px,py]=screen(x[j],y[j]);
      if(px< -60||py< -60||px>w+60||py>h+60)continue;
      const z=size*(id===j?1:density)*(.99+.18*Math.cos(j*5.7));
      g.save();
      g.translate(px,py);g.rotate(a[j]+rot);g.scale(z,z);
      (fish?CA.habitat.fish:CA.habitat.bird)(g,j*2.31+animate*(fish?.39:.27),i,j);
      g.restore();
    }
    if(selected){
      const [u,v]=screen(x[id],y[id]);
      const len=Math.max(32,size*21);
      ring(g,u,v,Math.max(12,size*12),'#fff');
      info.forces.forEach(([dx,dy],j)=>{
        if(Math.hypot(dx,dy)>.0001)arrow(g,u,v,Math.atan2(dy,dx)+rot,len*.84,['#ff8a78','#69c6ff','#8bebad'][j],2);
      });
      arrow(g,u,v,info.heading+rot,len+6,'white',2);
    }
    return info;
  }

  class Gestures {
    constructor(canvas,controller,side) {
      this.points=new Map();
      const local=e=>{
        const r=canvas.getBoundingClientRect();
        return [e.clientX-r.left,e.clientY-r.top];
      };
      const zoom=(from,to,factor)=>{
        const c=canvas.projection,v=controller.view;
        if(v.spatial){
          v.zoom=clamp(v.zoom*factor,.48,8);controller.lab.draw();return;
        }
        const z=clamp(v.zoom*factor,1,5),ratio=z/v.zoom;
        if(v.follow){v.zoom=z;controller.lab.draw();return;}
        v.dx+=(to[0]-from[0]+(from[0]-c.centerX)*(1-ratio))/c.base;
        v.dy+=(to[1]-from[1]+(from[1]-c.centerY)*(1-ratio))/c.base;
        v.zoom=z;
        const bound=(z-1)*.5;
        v.dx=clamp(v.dx,-bound*(c.portrait?H:W),bound*(c.portrait?H:W));
        v.dy=clamp(v.dy,-bound*(c.portrait?W:H),bound*(c.portrait?W:H));
        controller.lab.draw();
      };
      canvas.onwheel=e=>{
        if(!controller.active||e.ctrlKey||e.metaKey)return;
        e.preventDefault();
        zoom(local(e),local(e),e.deltaY>0?.86:1/.86);
      };
      const press=(e,key)=>{
        if(!controller.active||e.button!==0||this.points.size>=2)return;
        if(key!=='mouse')canvas.setPointerCapture(key);
        const p=local(e);
        if(!this.points.size)this.origin=p;
        this.points.set(key,p);
        this.drag=this.points.size>1;
      };
      const moved=p=>Math.hypot(p[0]-this.origin[0],p[1]-this.origin[1])>=5;
      const move=(e,key)=>{
        const old=this.points.get(key);
        if(!old)return;
        const p=local(e);
        if(!this.drag&&!moved(p))return;
        this.drag=true;
        const other=[...this.points].find(([id])=>id!==key)?.[1];
        this.points.set(key,p);
        if(!other&&controller.view.spatial){
          const v=controller.view;
          if(e.shiftKey&&!v.follow){
            const {base}=canvas.projection;
            v.dx=clamp(v.dx+(p[0]-old[0])/base,-240,240);
            v.dy=clamp(v.dy+(p[1]-old[1])/base,-170,170);
          }else CA.orbit.orbit(v,p[0]-old[0],p[1]-old[1]);
          controller.lab.draw();
        }else if(!other)zoom(old,p,1);
        else{
          const mid=q=>q.map((v,k)=>(v+other[k])/2);
          const dist=q=>Math.max(1,Math.hypot(q[0]-other[0],q[1]-other[1]));
          zoom(mid(old),mid(p),dist(p)/dist(old));
        }
      };
      const release=(e,key)=>{
        if(this.points.delete(key)&&moved(local(e)))this.drag=true;
      };
      // 触摸和笔按 ID 捕获。鼠标独立处理，兼容只分发鼠标事件的环境。
      canvas.onpointerdown=e=>{
        if(e.pointerType==='mouse'||!controller.active)return;
        e.preventDefault();
        press(e,e.pointerId);
      };
      canvas.onpointermove=e=>move(e,e.pointerId);
      canvas.onpointerup=e=>release(e,e.pointerId);
      canvas.onmousedown=e=>{
        if(!this.points.size&&!e.sourceCapabilities?.firesTouchEvents)press(e,'mouse');
      };
      window.addEventListener('mousemove',e=>move(e,'mouse'));
      window.addEventListener('mouseup',e=>release(e,'mouse'));
      window.addEventListener('blur',()=>{
        if(this.points.size){this.points.clear();this.drag=true;}
      });
      // 一次点按只在 click 时生效，拖动、多指、取消均不能触发惊扰。
      canvas.addEventListener('click',e=>{
        if(!controller.active||this.drag||this.points.size||e.button!==0)return;
        controller.tap(canvas,side,local(e));
      });
      canvas.onpointercancel=canvas.onlostpointercapture=e=>{
        if(this.points.delete(e.pointerId))this.drag=true;
      };
    }
  }
  CA.flockScene={draw,Gestures,camera};
})(window.CA=window.CA||{});
