/** Local right, up and depth coordinates for the three walking exhibits. */
(function(M){
  'use strict';
  const {sin,cos,atan2,min,max,hypot,PI}=Math;
  const {line,circle,glow,point,tau,mint,gold}=M;
  const rng=M.random(913);
  const stars=M.range(1450,()=>[rng()*tau,rng()*1.49,rng()]);
  function horizon(view,s,r){
    const {c,w,h}=view;
    const forest=r.key==='forest',maze=r.key==='maze',f=min(w*.7,h*(s.infinite&&maze?.725:.86));
    const skyYaw=r.yaw+(s.infinite?2*atan2(r.p[0],1+r.p[1]):0);
    const C=cos(r.yaw),S=sin(r.yaw),A=cos(r.pitch),B=sin(r.pitch),eye=forest?1.56:1.32;
    const X=w/2,Y=h/2;
    function local(x,y,z=0){
      const d=x*S-y*C,u=z-eye;
      return [x*C+y*S-r.lane*12,u*A-d*B,d*A+u*B];
    }
    const project=([x,y,d])=>[X+x*f/d,Y-y*f/d];
    function spot(x,y,z){
      const p=local(x,y,z);
      if(p[2]<.07)return null;
      const [u,v]=project(p);
      return u< -60||u>w+60||v< -60||v>h+60?null:[u,v,f/p[2]];
    }
    function path(pts,col,width,fill){
      let q=pts.map(p=>local(...p));
      if(q.some(p=>p[2]<.018))q=M.clip(q,!!fill);
      if(q.length<(fill?3:2))return;
      const points=q.map(project);
      if(points.every(([x])=>x<0)||points.every(([x])=>x>w)||points.every(([,y])=>y<0)||points.every(([,y])=>y>h))return;
      line(c,points,col,width,fill);
    }
    function hit(p,id,rad){
      r.hits.push({x:(p[0]-view.x)/view.r,y:(p[1]-view.y)/view.r,id,r:rad/view.r});
    }
    const horizon=Y+f*B/A;
    const grad=c.createLinearGradient(0,horizon-h,0,horizon+h*.58);
    const colors=forest?['#040f22','#103d51','#5ca48d','#184043','#071721']:
      maze?['#080c21','#253367','#b47c7c','#151d36','#030a17']:
      ['#041127','#17466c','#fbac7d','#254762','#061321'];
    [0,.42,.625,.64,1].forEach((v,i)=>grad.addColorStop(v,colors[i]));
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(const [a,b,k] of stars){
      const v=a-skyYaw,d=cos(v)*cos(b)*A+sin(b)*B;
      if(d<.12)continue;
      const x=X+sin(v)*cos(b)*f/d,y=Y-(sin(b)*A-cos(v)*cos(b)*B)*f/d;
      if(x<0||x>w||y>h||y>horizon)continue;
      c.globalAlpha=.48+.3*sin(s.t+a*34);
      c.fillStyle=k>.82?'#ffdda0':'#c5faff';c.fillRect(x,y,1+k,1+k);
    }
    c.globalAlpha=1;
    const az=maze?.785:forest?.08:0,alt=forest?.34:maze?.18:.32;
    const sun=spot(100*sin(az+r.yaw-skyYaw),-100*cos(az+r.yaw-skyYaw),eye+100*alt);
    if(sun){
      const [x,y,k]=sun,d=k*(forest?9:maze?9.4:12.5);
      glow(c,x,y,d*4.6,forest?'#fff39b96':'#ffac728c');
      const g=c.createLinearGradient(x,y-d,x,y+d);
      g.addColorStop(0,'#fffdd9');g.addColorStop(1,forest?'#ffd486':'#ff8a67');
      circle(c,x,y,d,g);circle(c,x,y,d*1.12,null,'#ffde9a80');
      circle(c,x,y,d*1.7,null,'#ffe6ae45');
      if(maze)circle(c,x+d*.24,y-d*.21,d*.94,'#34365b');
    }
    for(let j=0;j<3;j++){
      const points=[];
      for(let x=0;x<=w+5;x+=5){
        const a=skyYaw+atan2(x-X,f/A);
        const ridge=.042+.034*sin(a*9+j)+.024*sin(a*16+j*2)+.012*cos(41*a)+.008*cos(a*151+j);
        points.push([x,horizon-h*((2-j)*.034+ridge)]);
      }
      line(c,[...points,[w,horizon+2],[0,horizon+2]],null,0,
        (forest?['#295c64','#184658','#103742']:maze?['#4e496c','#373c61','#1a2947']:['#95687a','#544e6e','#263b57'])[j]);
    }
    if(!forest){
      // Small lights mark the edge of the water and reflect the sky in broken streaks.
      const rnd=M.random(47);
      for(let i=0;i<770;i++){
        const d=rnd()**2,x=rnd()*w,y=horizon+2+d*h*.68;
        if(y<0||y>h)continue;
        const k=sin(s.t*1.2+i*1.3);
        const lit=sun&&Math.abs(x-sun[0]-k*18)<w*(.05+.1*d);
        c.fillStyle=lit?'#ffc47d60':maze?'#80a8ff26':'#99d6ea30';
        c.fillRect(x+k*4,y,1+(.3+d)*rnd()*w*.044,.5+d);
      }
    }
    return {c,w,h,f,local,spot,project,path,hit,horizon,map};
  }
  function map(s,r){
    const {c,h,w}=this,R=min(78,h*.106),x=w-R-32,y=R+30,forest=r.key==='forest',maze=r.key==='maze';
    const pos=p=>[x+p[0]*R,y+p[1]*R];
    c.save();circle(c,x,y,R+8,'#041320df','#86ecd070');
    circle(c,x,y,R,'#092233cc','#bfe6ff40');c.clip();
    for(let j=1;j<=3;j++)circle(c,x,y,R*j/4,null,'#789ebe31');
    const loc=forest?r.p.map(x=>x/17):r.p;
    const relative=p=>forest?p:M.center(p,loc);
    const screen=p=>pos(relative(p));
    if(!forest){
      const coords=s.graph.nodes.map(screen);
      c.beginPath();
      for(const [i,j] of s.graph.edges){c.moveTo(...coords[i]);c.lineTo(...coords[j]);}
      c.strokeStyle=maze?'#8ac7dd99':'#6bc9cd60';c.lineWidth=maze?1.45:.75;c.stroke();
      if(maze){
        const route=s.route||[];
        if(route.length>1)line(c,route.map(i=>coords[i]),gold,1.5);
        for(const id of s.adjacent())circle(c,...coords[id],3,mint);
        circle(c,...coords[s.goal??12+s.v],4.3,gold,'#fff',1);
      }else if(!s.infinite)point(c,...coords[0],3,gold);
    }else{
      for(const t of s.trees||[])circle(c,...pos([t.x/17,t.y/17]),1.7,'#639889');
      if(s.course)line(c,s.course.map(p=>pos(p.map(x=>x/17))),gold,1.7);
    }
    line(c,(s.tail||s.trail).map(screen),mint,1.45);
    const [u,v]=forest?pos(loc):[x,y];
    r.heading(c,u,v,10);
    if(maze&&r.edge)point(c,...screen(s.graph.nodes[r.edge.id]),2.6,mint);
    c.restore();
  }
  M.horizon=horizon;
})(window.MV);
