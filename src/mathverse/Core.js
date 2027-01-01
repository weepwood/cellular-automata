/** Mathverse 的坐标、画笔和展馆注册表。主画布和导览缩略图使用相同的绘制函数。 */
(function(M){
  'use strict';
  const tau=Math.PI*2, mint='#86ecd0', gold='#ffbf79', ice='#73beff';
  // 回廊与拓扑纸带共用参数曲面。v 是横向偏移，n 是半扭转数。
  M.strip=function(theta,v,n){
    const {sin,cos}=Math;
    const a=n*theta/2,d=.76+v*cos(a);
    return [d*sin(theta),d*cos(theta),v*sin(a)];
  };
  // 展馆与实验台共用邮局的原始拓扑，每次返回新数组，避免一侧编辑改写另一侧。
  M.postGraph=function(){
    const {sin,cos,PI}=Math;
    const links=[];
    const nodes=range(24,i=>{
      const k=i%4,j=(i-k)/4,a=tau*j/6-PI/2,b=a+PI+k*PI/2;
      links.push([i,k===3?i-3:i+1]);
      if(k===0)links.push([i,(i+4)%24]);
      return [.72*cos(a)+.184*cos(b),.72*sin(a)+.184*sin(b)];
    });
    return {links,nodes};
  };
  function random(seed){
    return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  }
  function line(c,pts,color,width=1,fill=null){
    c.beginPath();
    for(const [x,y] of pts)c.lineTo(x,y);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(color){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  }
  function circle(c,x,y,r,fill,stroke,width=1){
    c.beginPath();c.arc(x,y,r,0,tau);
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  function glow(c,x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function point(c,x,y,r,col=mint){
    glow(c,x,y,r*4,col+'88');circle(c,x,y,r,col);circle(c,x,y,r*.48,'#fffce5');
  }
  function range(n,fn){return Array.from({length:n},(_,i)=>fn(i));}
  function stars(c,w,h,count,seed){
    const rand=random(seed);
    for(let i=0;i<count;i++)circle(c,rand()*w,rand()*h,.3+rand()*.85,i%7?'#a5d9ff44':'#ffe4ac99');
  }
  function frame(canvas,w,h,small=false){
    const c=canvas.getContext('2d'),scale=canvas.width/w;
    c.setTransform(scale,0,0,canvas.height/h,0,0);
    const x=w*(small||w/h<1.13?.5:.57),y=h*.49,r=Math.min(w*.39,h*(small?.45:.412));
    return {c,w,h,x,y,r,small,scale};
  }
  function sky({c,x,y,r,w,h},light='#123951'){
    const g=c.createRadialGradient(x,y,0,x,y,r*1.75);
    g.addColorStop(0,light);g.addColorStop(.7,'#0b1c2d');g.addColorStop(1,'#050e19');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    stars(c,w,h,Math.round(w*h/2200),8);
  }
  function dial(c,x,y,r,ticks=96){
    circle(c,x,y,r,null,'#89c5ed42');
    c.save();c.translate(x,y);
    for(let i=0;i<ticks;i++){
      c.rotate(tau/ticks);
      line(c,[[0,r+3],[0,r+(i%8?6:13)]],i%8?'#abcdef45':'#b7e7ed93');
    }
    c.restore();
  }
  const makers={};
  M.worlds=['forest','maze','city','loop'];
  function create(spec){
    const scene=makers[spec.key](spec.tune[4]);
    scene.v=spec.tune[4];scene.t=0;
    M.explore?.(spec.key,scene);
    return scene;
  }
  function draw(scene,view){
    const {c}=view;
    c.save();c.lineCap=c.lineJoin='round';
    const street=scene.walk&&scene.roam&&!view.small;
    if(!street&&!scene.backdrop&&!(scene.walk&&!view.small))sky(view,scene.light);
    const reading=street?scene.roam.paint(view):scene.paint(view);
    c.restore();
    return reading;
  }
  // 共用预览视角，避免用主场景绘制缩略图时改变拾取坐标。
  function cover(canvas,hall){
    const {key}=hall,walk=M.worlds.includes(key);
    const scene=['city','maze'].includes(key)?M.infinite(key==='city'):create(hall);
    const view=frame(canvas,canvas.width,canvas.height,!walk);
    view.preview=true;scene.t=1.6;
    draw(scene,view);
  }
  Object.assign(M,{cover,tau,mint,gold,ice,random,range,line,circle,glow,point,stars,frame,dial,makers,create,draw});
})(window.MV={});
