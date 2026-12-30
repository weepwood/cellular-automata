/** Branch positions live in 3D, with shorter, independently rotated children. */
(function(M){
  'use strict';
  const {cos,sin,hypot,PI,max,min}=Math;
  const {tau,line,circle,glow,random,gold,mint,range}=M;
  function branches(seed,degrees,depth){
    const rand=random(seed),parts=[];
    function grow(a,d,k,length){
      const b=a.map((x,i)=>x+d[i]*length);
      parts.push({a,b,k,j:rand(),leaf:k===depth-1});
      if(k===depth-1)return;
      const phi=rand()*PI,x=cos(phi),y=sin(phi),dot=d[0]*x+d[1]*y;
      const u=[x-dot*d[0],y-dot*d[1],-dot*d[2]],l=hypot(...u)||1;
      for(const side of [-1,1]){
        const angle=side*(.82+.36*rand())*degrees*PI/180;
        grow(b,d.map((v,i)=>cos(angle)*v+sin(angle)*u[i]/l),k+1,length*.74);
      }
    }
    grow([0,0,0],[0,0,1],0,1);return parts;
  }
  function plants(seed){
    const rand=random(seed);
    const trees=[{x:0,y:-4,size:2.75,main:true}];
    for(let i=0;i<58;i++){
      const a=i*2.4,d=5+rand()*14;
      const x=sin(a)*d,y=cos(a)*d;
      if(Math.abs(x)<3.2&&y> -9)continue;
      trees.push({x,y,size:1.25+rand()*1.62});
    }
    return trees;
  }
  const flecks=range(520,i=>[sin(i*129.4)*17,cos(i*3.793)*17,cos(48.49*i)*.5+.5]);
  function grove(cam,s,r){
    const {c,w,h,f,spot,local,project,path}=cam,[px,py]=r.p;
    const tag=s.v+'-'+s.seed;
    if(s.treeTag!==tag){
      s.treeTag=tag;
      s.trees=plants(s.seed);
      if(s.course){
        s.trees=s.trees.filter(t=>s.course.every(([x,y])=>hypot(x-t.x,y-t.y)>1.04));
      }
      s.trees.forEach((tree,i)=>tree.parts=branches(s.seed+i*53,s.v,tree.main?11:i<18?8:7));
    }
    const stone=(x,y,radius,z,col)=>{
      const p=spot(x,y,z);
      if(p&&p[2]<1500){
        const rx=radius*p[2];
        c.beginPath();c.ellipse(p[0],p[1],rx,rx*min(.95,p[2]*1.45/f),0,0,tau);
        c.fillStyle=col;c.fill();
      }
    };
    const rand=random(553);
    for(let i=0;i<440;i++){
      const x=rand()*40-20-px,y=rand()*40-20-py,len=.04+.14*rand();
      const p=spot(x,y,.01);
      if(p)line(c,[[p[0],p[1]],[p[0]+p[2]*len,p[1]]],i%11?'#7ddadd40':'#f8d5878c',1);
    }
    // Reflected light is broken into small strokes, brightest near the sun.
    for(let j=0;j<280;j++){
      const u=rand(),v=(rand()-.5)*(.18+u*.5);
      const p=spot(v*12-px,-u*26-1-py,.028);
      if(p){
        c.fillStyle=j%5?'#ace9bd3c':'#ffe89d8a';
        c.fillRect(p[0]+sin(s.t+j)*3,p[1],1+(.25+u)*12,1);
      }
    }
    const route=s.course||range(81,i=>[.82*sin(i*.16),15-i*.315]);
    for(let i=1;i<route.length;i++){
      const [x,y]=route[i],[a,b]=route[i-1];
      if(!s.course&&i%3===0)stone(x-px,y-py,.57,.02,'#36625aa1');
      path([[x-px,y-py,.049],[a-px,b-py,.049]],s.course?'#ffc478':'#c6e39271',s.course?2.3:1.3);
      if(i%(s.course?13:6)===0){
        const p=spot(x-px,y-py,.078);if(p)M.point(c,p[0],p[1],min(4,p[2]*.043),gold);
      }
    }
    const trees=s.trees.map(t=>({...t,x:t.x-px,y:t.y-py,d:hypot(t.x-px,t.y-py)})).sort((a,b)=>b.d-a.d);
    for(const tree of trees){
      const {x,y,d,size,main,parts}=tree;
      const [u,,z]=local(x,y,2.6);
      if(z< -size*2||Math.abs(u)>max(z,0)*w/(2*f)+size*3.3)continue;
      const opacity=min(1,(main?22:13)/max(1,d)**1.18);
      const wind=sin(.83*s.t+x)*.045;
      const place=([a,b,height])=>local(x+(a+wind*height*height*.15)*size,y+b*size,height*size);
      stone(x,y,size*.53,.021,'#09272d');
      stone(x,y,size*.45,.048,'#134342');
      const foliage=range(4,()=>new Path2D()),wood=range(11,()=>new Path2D());
      const glints=[];
      for(const {a,b,k,j,leaf} of parts){
        const A=place(a),B=place(b);
        if(A[2]<.05&&B[2]<.05)continue;
        const clipped=A[2]<.05||B[2]<.05?M.clip([A,B],false):[A,B];
        if(clipped.length<2)continue;
        const start=project(clipped[0]),end=project(clipped[1]);
        const [X,Y]=end;
        if((X<0&&start[0]<0)||(X>w&&start[0]>w)||(Y<0&&start[1]<0)||(Y>h&&start[1]>h))continue;
        wood[k].moveTo(...start);wood[k].lineTo(X,Y);
        if(!leaf)continue;
        const radius=min(15,max(1.05,f*size*(.006+.025*j)/max(.4,B[2])));
        const leafPath=foliage[Math.floor(j*4)];
        leafPath.moveTo(X+radius,Y);leafPath.arc(X,Y,radius,0,tau);
        if(j>.964)glints.push([X,Y,radius]);
      }
      c.globalAlpha=opacity;
      for(let k=0;k<wood.length;k++){
        c.lineWidth=min(90,max(.64,f*size*.088*.712**k/max(.8,d)));
        c.strokeStyle=k<3?'#225451':k<6?'#609e85':'#c3d89b';c.stroke(wood[k]);
        if(k<4){
          c.strokeStyle='#b7e6b19a';c.lineWidth*=.16;c.stroke(wood[k]);
        }
      }
      foliage.forEach((q,i)=>{
        c.fillStyle=(main?['#ff8241','#ffa442','#ffd466','#fff4b0']:['#489989','#62cdac','#94daa1','#edd284'])[i];
        c.fill(q);
      });
      for(const [x,y,k] of glints)glow(c,x,y,k*6,main?'#ffbc5c92':'#a0f3bf58');
      c.globalAlpha=1;
    }
    for(const [x,y,k] of flecks){
      const p=spot(x-px+sin(s.t*k+x)*.25,y-py,.15+((k*4+s.t*.085)%4));
      if(!p)continue;
      const a=min(4,p[2]*.019)*(1+sin(s.t*1.55+x))*.61;
      glow(c,p[0],p[1],a*5+.01,'#ffb54779');circle(c,p[0],p[1],a,k>.3?gold:mint);
    }
    if(s.course)return s.progress();
    return '距主树 '+hypot(px,py+4).toFixed(1)+' m  ·  种子 '+s.seed+'  ·  足迹 '+s.trail.length;
  }
  // The reconstructed contour sets the path. The current garden determines the grove.
  function artForest(art){
    const s=M.create(M.halls.find(h=>h.key==='forest'));
    let seed=42;
    art.garden.grid.data.forEach((v,i)=>{if(v)seed=(seed*31+i+1)%65536;});
    s.setSeed(seed);s.v=22+seed%17;
    const samples=M.resample(art.drawing.curve,320);
    const course=M.fit(samples,20,20,0).map(([x,y])=>[x-10,y-10]);
    s.course=[...course,course[0]];
    let cursor=0;
    const at=n=>course[n%course.length];
    function follow(dt){
      cursor=min(course.length,cursor+dt*14);
      const i=Math.floor(cursor),t=cursor-i;
      const p=at(i).map((x,k)=>x+(at(i+1)[k]-x)*t);
      const angle=M.bearing(at(i+6).map((x,k)=>x-p[k]));
      const a=s.roam.yaw,d=Math.atan2(sin(angle-a),cos(angle-a));
      s.roam.stand(p,dt?a+max(-dt*1.2,min(dt*1.2,d)):angle);
      s.finished=cursor===course.length;
    }
    s.action=()=>{cursor=0;s.roam.pitch=.04;follow(0);s.clearTrail();};
    s.pose=()=>({cursor,v:s.v,p:s.roam.p,yaw:s.roam.yaw,pitch:s.roam.pitch,walk:s.walk});
    s.restore=pose=>{
      if(!pose)return;
      const {p,yaw,pitch,v,walk}=pose;
      if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||hypot(...p)>17.001||
         ![yaw,pitch,v,pose.cursor].every(Number.isFinite)||Math.abs(pitch)>1.12||v<12||v>48||
         pose.cursor<0||pose.cursor>course.length||typeof walk!=='boolean')throw Error('森林位置无效');
      cursor=pose.cursor;s.finished=cursor===course.length;s.v=v;s.walk=walk;
      s.roam.stand(p,yaw);s.roam.pitch=pitch;s.clearTrail();
    };
    s.progress=()=>'林间路线 '+Math.floor(100*cursor/course.length)+'%  ·  第 '+art.garden.generation+' 代  ·  种子 '+s.seed;
    s.advance=follow;s.step=1/14;
    s.paint=({c,x,y,r})=>{
      const screen=([a,b])=>[x+a*r/16,y+b*r/16];
      M.dial(c,x,y,r);
      for(const tree of s.trees||plants(s.seed)){
        const [u,v]=screen([tree.x,tree.y]);
        circle(c,u,v,tree.size*r*.035,'#5debc221','#73efbc52');
      }
      line(c,s.course.map(screen),gold,2.4);
      line(c,s.trail.map(screen),mint,1.4);
      s.roam.heading(c,...screen(s.roam.p),16);
      return s.progress();
    };
    s.backdrop=false;s.action();return s;
  }
  Object.assign(M,{branches,grove,artForest});
})(window.MV);
