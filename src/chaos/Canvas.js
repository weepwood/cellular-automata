(function(CA){
  'use strict';
  const {PI,cos,sin,hypot}=Math,tau=2*PI;
  const palettes=[
    ['#215490','#297ace','#14c9d0','#8bffe1','#faf5bd'],
    ['#70378f','#c14693','#ff775e','#ffc069','#fff4c1']
  ];
  function dot(g,x,y,r,fill){
    g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=fill;g.fill();
  }
  function ring(g,x,y,r,color,l=1){
    g.beginPath();g.arc(x,y,r,0,tau);g.strokeStyle=color;g.lineWidth=l;g.stroke();
  }
  function glow(g,x,y,r,tone,alpha=1){
    const bg=g.createRadialGradient(x,y,0,x,y,r);
    bg.addColorStop(0,tone);bg.addColorStop(.28,tone+'54');bg.addColorStop(1,tone+'00');
    g.save();g.globalAlpha*=alpha;g.fillStyle=bg;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
  }
  function bead(g,x,y,r,color){
    glow(g,x,y,r*3.4,color,.56);
    const ink=g.createRadialGradient(x-r*.33,y-r*.46,.2,x,y,r);
    ink.addColorStop(0,'#ffffff');ink.addColorStop(.38,color);ink.addColorStop(.78,color);ink.addColorStop(1,'#18263c');
    dot(g,x,y,r,ink);ring(g,x,y,r,color,.9);
  }
  function arrow(g,x,y,u,v,l){
    const angle=Math.atan2(v,u),a=l*cos(angle),b=l*sin(angle);
    g.moveTo(x-a*.5,y-b*.5);g.lineTo(x+a*.5,y+b*.5);
    g.lineTo(x+a*.16+b*.2,y+b*.16-a*.2);g.moveTo(x+a*.5,y+b*.5);
    g.lineTo(x+a*.16-b*.2,y+b*.16+a*.2);
  }
  function background({g,w,h},side,p,type){
    const bg=g.createRadialGradient(w*.5,h*.52,0,w*.5,h*.5,hypot(w,h)*.58);
    bg.addColorStop(0,type==='flow'?'#102d43':side?'#261b32':'#10293b');
    bg.addColorStop(.74,side?'#110e21':'#081426');bg.addColorStop(1,'#050914');
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    if(type==='flow')return;
    const d=20*p.z;
    if(d>8){
      g.fillStyle='#b0cbfc2e';
      for(let x=p.x0%d;x<w;x+=d)for(let y=p.y0%d;y<h;y+=d)g.fillRect(x,y,1,1);
    }
  }
  // 轨迹与探针共用投影点，回看时永远不会读取游标之后的样本。
  function track(f,limit,project,shadow=false){
    const points=[];
    for(let n=0;f&&n<limit;n++,f=f.prev){
      const a=shadow?f.shadow:f.path;
      for(let j=a.length-1;j>=0;j--){
        const q=a[j],p=project(q);
        points.push({x:p[0],y:p[1],q,age:n});
      }
    }
    return points;
  }
  function ribbon(g,points,side,density,bySpeed=false,ghost=false){
    const n=points.length;
    if(n<2)return;
    const buckets=Array.from({length:5},()=>new Path2D());
    const line=new Path2D();
    line.moveTo(points[0].x,points[0].y);
    for(let j=1;j<n;j++){
      const a=points[j-1],b=points[j];
      const u=bySpeed?Math.min(1,hypot(a.q[0]-b.q[0],a.q[1]-b.q[1],a.q[2]-b.q[2])/2.3):1-j/n;
      const path=buckets[Math.min(4,Math.floor(u*5))];
      path.moveTo(a.x,a.y);path.lineTo(b.x,b.y);
      line.lineTo(b.x,b.y);
    }
    const size=Math.min(1.6,Math.max(.55,density)),colors=palettes[side];
    g.save();g.lineJoin=g.lineCap='round';
    if(ghost){
      g.lineWidth=size*1.2;g.strokeStyle='#eff5ff9c';g.setLineDash([3.6,4]);g.stroke(line);
      g.restore();return;
    }
    g.globalCompositeOperation='lighter';
    g.strokeStyle=colors[2];g.lineWidth=6*size;g.globalAlpha=bySpeed?.059:.065;g.stroke(line);
    for(let j=0;j<5;j++){
      g.globalAlpha=bySpeed?.68:.45+.1*j;g.strokeStyle=colors[j];g.lineWidth=(bySpeed?1.18:1.3)*size;
      g.stroke(buckets[j]);
    }
    g.globalAlpha=.96;
    CA.plots.line(g,colors[4],points.slice(0,bySpeed?18:12).map(q=>[q.x,q.y]),size*1.7);
    g.restore();
  }
  function nearest(points,x,y){
    let best=Infinity,hit;
    for(const q of points){
      const d=(x-q.x)**2+(y-q.y)**2;
      if(d<best){best=d;hit=q;}
    }
    return hit;
  }
  function read(g,p,v,points,s,format){
    if(!v.pick)return;
    const hit=nearest(points,...p.screen(...v.pick));
    if(!hit)return;
    ring(g,hit.x,hit.y,7,'#081322',3);ring(g,hit.x,hit.y,7,'#ffffff',1.4);
    p.readout='第 '+(s.t-hit.age)+' 步　'+format(hit.q);
  }
  function draw(canvas,box,s,f,i,v,p){
    const g=box.g;g.save();
    background(box,i,p,s.id);
    CA.chaosArt[s.id](canvas,box,s,f,i,v,p);
    g.restore();
  }
  CA.chaosArt={dot,ring,glow,arrow,bead,track,ribbon,read,palettes,draw};
})(window.CA=window.CA||{});
