/** 读同一个实验帧的透视镜头。高度只用于显示，惊扰射线与 z=0 的交点回到原模型。 */
(function(CA){
  'use strict';
  const {W,H,unpack}=CA.flock,{sin,cos,PI}=Math;
  function height(id,t,fish,seed){
    const k=id*2.39996+seed*.07;
    return (fish?27:67)*(.71*sin(k+t*.012)+.29*cos(k*3.4-t*.021));
  }
  function camera(w,h,view,focus){
    const [ox,oy,oz]=focus;
    const a=cos(view.yaw),b=sin(view.yaw),c=cos(view.pitch),s=sin(view.pitch);
    const base=Math.min(w/570,h/440),f=base*view.zoom*840;
    const cx=w/2+base*view.dx,cy=h/2+base*view.dy;
    const scale=base*view.zoom;
    function screen(x,y,z=0){
      x-=ox;y-=oy;z-=oz;
      const u=a*x-b*y,v=b*x+a*y,d=c*v+s*z;
      const k=f/Math.max(10,840-d);
      return [cx+u*k,cy+(s*v-c*z)*k,d,k];
    }
    function world(x,y){
      // 求解射线与实验平面的交点。拒绝地平线以上、镜头背面的射线。
      const q=(y-cy)/f,l=s+c*q;
      if(l<1e-6)return [-1,-1];
      const v=(q*(840+s*oz)-c*oz)/l;
      const u=(x-cx)*(840-c*v+s*oz)/f;
      return [ox+a*u+b*v,oy-b*u+a*v];
    }
    return {screen,world,scale,base,centerX:cx,centerY:cy};
  }
  function orbit(v,dx,dy){
    v.yaw=(v.yaw+dx*.008)%(2*PI);
    v.pitch=Math.max(.13,Math.min(1.51,v.pitch+dy*.007));
    v.spin=false;
  }
  // 只补画已经算出的两帧之间的运动。角度沿短弧，环绕边界不横穿整个视野。
  function sample(s,i,delay){
    const series=s.frames[i],current=series[s.t];
    if(!delay||!s.t)return current;
    const prev=series[s.t-1],a=unpack(prev.data),b=unpack(current.data);
    const data=new Float64Array(current.data.length),r=unpack(data);
    const mix=(u,v,span)=>s.spec.fish?v+(u-v)*delay:(v+CA.flock.near(u-v,span)*delay+span)%span;
    for(let j=0;j<a.x.length;j++){
      r.x[j]=mix(a.x[j],b.x[j],W);r.y[j]=mix(a.y[j],b.y[j],H);
      r.a[j]=b.a[j]+Math.atan2(sin(a.a[j]-b.a[j]),cos(a.a[j]-b.a[j]))*delay;
    }
    return {...current,data,X:current.X+(prev.X-current.X)*delay,Y:current.Y+(prev.Y-current.Y)*delay};
  }
  function scene(w,h,s,i,v,f=s.frames[i][s.t]){
    const {t,spec,config}=s,d=unpack(f.data),fish=spec.fish;
    const at=(j,k=t-(v.delay||0))=>height(j,k,fish,config.seed);
    const point=j=>[d.x[j],d.y[j],at(j)];
    const tracking=v.follow&&Number.isInteger(v.id);
    const center=tracking?point(v.id):fish?[f.X,f.Y,0]:[W/2,H/2,0];
    // 100% 时为最远成员也留出身体与尾鳍的边距。用群心半径稳定环绕时的构图。
    let framing=1;
    if(!tracking){
      let radius=fish?139:281;
      for(let j=0;j<d.x.length;j++)
        radius=Math.max(radius,Math.hypot(d.x[j]-center[0],d.y[j]-center[1],at(j))+17);
      const margin=Math.sqrt(1-(radius/840)**2);
      framing=Math.min(w,h)*.485*margin/(radius*Math.min(w/570,h/440));
    }
    const p=camera(w,h,{...v,zoom:v.zoom*framing},center);
    p.sites=Array.from(d.x,(_,j)=>p.screen(...point(j)));
    p.order=p.sites.map((_,j)=>j).sort((a,b)=>p.sites[a][2]-p.sites[b][2]);
    p.height=at;
    return p;
  }
  function pick(p,point){
    let id=null,best=Infinity;
    for(let i=p.order.length-1;i>=0;i--){
      const j=p.order[i],[x,y,,scale]=p.sites[j];
      const r=Math.hypot(point[0]-x,point[1]-y);
      if(r<Math.max(16,scale*10)&&r<best){best=r;id=j;}
    }
    return id;
  }
  CA.orbit={sample,camera,scene,orbit,pick,height};
})(window.CA=window.CA||{});
