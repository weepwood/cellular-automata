/** 展馆与挑战共用的上半平面图。只在投影到 Canvas 时翻转 y 轴。 */
(function(M){
  'use strict';
  const {line,circle,point,range,mint,gold,ice,tau,transport:T}=M;
  const {min,max,cos,sin,atan2}=Math;
  function vector(c,[x,y],angle,r,color,dashed=false){
    const tip=[x+cos(angle)*r,y-sin(angle)*r];
    const wing=a=>[tip[0]-cos(a)*r*.27,tip[1]+sin(a)*r*.27];
    c.setLineDash(dashed?[4,4]:[]);
    line(c,[[x,y],tip],color,dashed?2:3.5);
    c.setLineDash([]);
    line(c,[wing(angle-.5),tip,wing(angle+.5)],color,dashed?2:3.5);
  }
  function draw(c,w,h,path,pose,options){
    if(!(w>0&&h>0))return 1;
    c.save();c.lineCap=c.lineJoin='round';
    const {x,size,height,reverse}=options,n=path.points.length;
    const font=min(22,max(12,min(w,h)*.037)),pad=min(font*2.6,w/4,h/4);
    // 给整个平移范围留空间。上边测地线的圆顶高于端点，拖动时不改变投影比例。
    const {maxX,maxHeight}=T.bounds;
    const top=Math.hypot(maxHeight+(n===2?0:2*size),size);
    const z=min((w-2*pad)/(2*(size+maxX)),(h-2*pad)/top);
    const base=h-pad,screen=([u,v])=>[w/2+z*u,base-z*v];
    const bg=c.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,'#0d1b30');bg.addColorStop(1,'#112e3d');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.font='500 '+font*.86+'px system-ui,sans-serif';
    c.textAlign='left';c.fillStyle='#7f9db2';
    const stride=Math.ceil(24/z);
    for(let j=0;j<base/z;j+=stride){
      const y=base-j*z;
      line(c,[[0,y],[w,y]],j?'#87cadd20':'#88bcce7a',j?1:1.5);
      if(y>=font+4)c.fillText(String(j),6,y-4);
    }
    for(let i=0;i<w/(2*z);i+=stride){
      for(const sign of i?[-1,1]:[1]){
        const u=w/2+sign*z*i;
        line(c,[[u,0],[u,base]],i?'#87cadd15':'#87cadd39');
      }
    }
    c.textAlign='right';
    c.fillText(path.flat?'欧氏平面':'上半平面  ·  y > 0',w-12,h-pad*.35);
    const curve=(e,f)=>range(49,j=>screen(T.along(e,f*j/48)));
    const paths=path.edges.map(e=>curve(e,1));
    if(n>2)line(c,paths.flat(),null,0,'#58dac11a');
    for(const pts of paths){
      line(c,pts,'#01101b77',6);
      line(c,pts,ice,2);
    }
    for(let i=0;i<=pose.index;i++)
      line(c,i<pose.index?paths[i]:curve(path.edges[i],pose.f),mint,3);
    // 空心小箭头只标走向，沿线的长箭头才是携带的方向。
    for(const pts of paths){
      const k=n===2?15:24,[u,v]=pts[k],[a,b]=pts[k-1],[d,e]=pts[k+1];
      const angle=atan2(e-b,d-a);
      const wing=t=>[u-font*.63*cos(t),v-font*.63*sin(t)];
      line(c,[wing(angle-.64),[u,v],wing(angle+.64)],'#ebf6ff',2);
    }
    c.font='bold '+font+'px system-ui,sans-serif';c.textAlign='center';
    path.points.forEach((p,i)=>{
      const [u,v]=screen(p);
      const letter=String.fromCharCode(65+(reverse&&i?n-i:i));
      circle(c,u,v,font*.34,'#0a1728',i?ice:gold,2);
      c.fillStyle=i?'#e5f4ff':gold;
      const side=Math.sign(p[0]-x);
      c.fillText(letter,u+side*font,v+(p[1]===height?1.4:-.72)*font);
    });
    const start=screen(path.points[0]),pos=screen(pose.point),r=min(font*2.1,z*size*1.25);
    if(pose.t===1&&Math.abs(pose.angle)>1e-10){
      line(c,range(33,i=>[start[0]+cos(pose.angle*i/32)*r*.72,start[1]-sin(pose.angle*i/32)*r*.72]),gold,2);
    }
    vector(c,start,0,r*1.18,gold,true);
    line(c,[pos,[pos[0]+r*cos(pose.angle),pos[1]-r*sin(pose.angle)]],'#071423',7);
    vector(c,pos,pose.angle,r,mint);
    point(c,...pos,font*.38,mint);
    c.restore();
    return z;
  }
  M.drawTransport=draw;
})(window.MV);
