/** Tangent-plane view of a local hyperbolic street network. Height is an artistic encoding. */
(function(M){
  'use strict';
  const {sin,cos,atan2,PI,hypot,max,min}=Math;
  const {range,tau,point,circle,line,glow,gold,mint,ice}=M;
  function ground(q){
    const k=12*M.dist(q)/(hypot(...q)||1);
    return [k*q[0],k*q[1]];
  }
  function deck(cam,a,b,width,active,city,t){
    const {path,spot}=cam,dx=b[0]-a[0],dy=b[1]-a[1],d=hypot(dx,dy)||1;
    const v=(f,u,z=0)=>[a[0]+f*dx-u*dy/d,a[1]+f*dy+u*dx/d,z];
    const tile=(i,f)=>path([v(i,width),v(i,-width),v(f,-width),v(f,width)],null,0,city?'#143348':'#1b3046');
    tile(0,1);
    for(let k=0;k<8;k++){
      const f=k/8;
      path([v(f,width),v(f,-width)],'#c6ffff39',.86);
    }
    for(const side of [-1,1]){
      const u=width*side;
      path([v(0,u),v(1,u)],active?mint:'#6190ab99',active?2:1);
      path([v(0,u*.89),v(1,u*.89)],'#8aeee541',1);
      if(!city){
        path([v(.13,u,.39),v(.87,u,.39)],active?'#ffc477bd':'#7ac2ed6e',1.3);
        for(const f of [.15,.38,.62,.85]){
          path([v(f,u),v(f,u,.41)],'#94c1c4',2);
          const p=spot(...v(f,u,.43));if(p)point(cam.c,p[0],p[1],max(.65,min(3,p[2]*.032)),gold);
        }
      }
    }
    const beacon=spot(...v(.16+(.68*((t*.26)%1)),0,.05));
    if(active&&beacon)point(cam.c,beacon[0],beacon[1],min(5,beacon[2]*.05));
  }
  function tower(cam,base,id,selected,t,hitId=id,rotation=0){
    const {c,spot,path,local}=cam,[x,y]=base,d=hypot(x,y);
    const H=(id===0?10:3.6+8.8*(.5+.5*sin(812*id))),radius=1.07+.38*cos(id*12);
    const mid=local(x,y,H*.45);
    if(mid[2]< -2||Math.abs(mid[0])>max(0,mid[2])*cam.w/(2*cam.f)+H+2||d<.94)return;
    const col=id===0?gold:selected?mint:[ice,'#98ffe9','#ffbb80','#94bdf8'][id%4];
    const angle=id*.53+rotation,fade=min(1,30/d);
    c.globalAlpha=fade;
    const at=(a,z,r)=>[x+cos(a)*r,y+sin(a)*r,z];
    const tiers=[[0,H*.67,radius],[H*.67,H*.92,radius*.76],[H*.92,H,radius*.49]];
    for(const [lo,hi,r] of tiers){
      const panels=[];
      for(let j=0;j<6;j++){
        const a=angle+j*PI/3,b=a+PI/3;
        if(x*cos(a+PI/6)+y*sin(a+PI/6)>-r*.86)continue;
        panels.push({a,b,j});
      }
      for(const {a,b,j} of panels){
        const L=z=>at(a,z,r),R=z=>at(b,z,r);
        path([L(lo),R(lo),R(hi),L(hi)],'#b4f8ff4d',.7,['#10283e','#16506a','#1d3d55','#173749','#16465c','#253b5c'][j]);
        path([L(lo),L(hi)],col+'99',.95);
        path([L(hi),R(hi)],col,1.3);
        const row=d<24?.4:.97;
        for(let n=1;n<(d<23?4:2);n++){
          const edge=z=>L(z).map((v,i)=>v+(R(z)[i]-v)*n/4);
          path([edge(lo),edge(hi)],'#8ed9fe36',.9);
        }
        for(let z=lo+.23;z<hi-.05;z+=row){
          const l=L(z),rr=R(z),k=sin(z*73+id+3*j);
          const mix=f=>l.map((x,i)=>x+(rr[i]-x)*f);
          if(d<23){
            for(let n=0;n<4;n++){
              const lit=sin(z*33+n*13+j*7+id)>-.3;
              path([mix(.052+n/4),mix(.19+n/4)],lit?(n===2?'#ffe2afba':col+'bf'):'#07172f88',min(9,60/d));
            }
          }else path([mix(.12),mix(k<0?.62:.89)],col+(k>0?'b5':'54'),min(3,35/d));
        }
      }
      if(hi<1.32)path(range(6,j=>at(j*PI/3+angle,hi,r)),col,.6,'#285976');
    }
    path([[x,y,H],[x,y,H+.98]],col,1);
    const q=spot(x,y,H+.98);
    if(q)point(c,q[0],q[1],min(4,95/d)*(.86+.14*cos(2*t+id)),col);
    const p=spot(x,y,H*.6);
    if(p)cam.hit(p,hitId,min(86,max(13,radius*p[2])));
    c.globalAlpha=1;
  }
  function arch(cam,a,b,id,active,target,t,r){
    const {path,spot,c}=cam;
    const dx=b[0]-a[0],dy=b[1]-a[1],d=hypot(dx,dy)||1;
    const pos=(l,z,j=0)=>[a[0]+dx*.52+(-dy*l+dx*j)/d,a[1]+dy*.52+(dx*l+dy*j)/d,z];
    const col=target?gold:active?mint:'#74abd8';
    const crown=(radius,j)=>range(25,i=>pos(cos(i*PI/24)*radius,2.35+sin(i*PI/24)*radius,j));
    const outer=crown(1.95,.14),inner=crown(1.38,.14);
    for(const side of [-1,1]){
      const u=side*1.38,v=side*1.95;
      path([pos(u,0),pos(u,2.4),pos(v,2.4),pos(v,0)],col+'aa',1,'#16243a');
      path([pos(u,0),pos(u,2.4)],col,2.5);
      path([pos(v,0),pos(v,2.6)],col+'91',1.2);
      path([pos(u*1.2,.4),pos(u*1.2,2.05)],gold,1.6);
      for(const z of [.18,2.26,2.35])path([pos(u*.94,z),pos(v*1.08,z)],col,1.4);
    }
    path([...outer,...inner.slice().reverse()],col+'95',1.1,'#1c3251');
    for(let i=0;i<24;i++){
      path([inner[i],inner[i+1]],col,2.2);
      if(i%2===0)path([inner[i],outer[i]],col+'a0',1.2);
    }
    if(active){
      const rand=M.random(id+429);
      for(let i=0;i<100;i++){
        const x=rand()*2.6-1.3,y=(rand()*3.3+t*.32)%3.3;
        const spark=spot(...pos(x,y));
        if(spark)circle(c,spark[0],spark[1],min(2,spark[2]*.008),col+'9a');
      }
      const band=[pos(-1.36,0),...crown(1.36,0).reverse(),pos(1.36,0)];
      path(band,col+'48',min(10,52/d),col+'0e');
      path([pos(-1.35,0),pos(1.35,0)],col,2);
    }
    const p=spot(...pos(0,3.99));
    if(p&&active){
      const radius=min(19,max(10,p[2]*.175));
      glow(c,p[0],p[1],radius*3,col+'60');
      circle(c,p[0],p[1],radius,'#102033',col,1.6);
      c.textAlign='center';c.fillStyle=col;c.font='600 '+max(11,radius*.82)+'px monospace';
      c.fillText(String(id).padStart(2,'0'),p[0],p[1]+radius*.28);
    }
    const q=spot(...pos(0,1.82));
    if(q&&active){
      cam.hit(q,id,min(q[2]*1.78,cam.h*.43));
      if(p)cam.hit(p,id,28);
      const size=min(36,q[2]*.19);
      if(target){
        const x=q[0],y=q[1]+sin(t*2)*4;
        glow(c,x,y,size*5,'#ffd7858c');
        line(c,[[x,y-size],[x+size*.73,y],[x,y+size],[x-size*.73,y]],'#fff7c4',2,gold);
      }
    }
  }
  function spires(cam,s,r){
    const {c,spot,path}=cam,maze=r.key==='maze',{nodes,edges}=s.graph;
    const local=nodes.map(n=>M.center(n,r.p)),base=local.map(ground);
    const d=base.map(p=>hypot(...p)),order=base.map((_,i)=>i).sort((i,j)=>d[j]-d[i]);
    const goal=s.goal??12+s.v;
    // Segmenting the geodesic before logarithmic projection keeps bends visible off-axis.
    for(const [a,b] of edges){
      const active=maze&&(a===s.at||b===s.at);
      if(min(d[a],d[b])>(maze?40:50))continue;
      if(active||(!maze&&min(d[a],d[b])<13)){
        deck(cam,base[a],base[b],maze?1.56:.73,active,!maze,s.t);
        if(!maze){
          const u=(s.t*.15+a*.3+b*.1)%1,loc=t=>base[a].map((x,i)=>x*(1-t)+base[b][i]*t);
          const q=spot(...loc(u),.045);
          path([[...loc(max(0,u-.16)),.045],[...loc(u),.045]],'#80fff6b3',1.6);
          if(q)point(c,q[0],q[1],min(4,q[2]*.04),a%2?gold:mint);
        }
      }else{
        let u=base[a];
        for(let k=1;k<=3;k++){
          const v=k===3?base[b]:ground(M.geodesic(local[a],local[b],k/3));
          path([u,v],maze?'#729ed4a0':'#87ead199',maze?2:1.1);u=v;
        }
      }
    }
    if(!maze){
      for(const i of order){
        // Keep the road junction clear, with its tower offset towards the block.
        const [x,y]=base[i],code=s.graph.styles?.[i]??i;
        const rotation=s.infinite?-2*(atan2(local[i][0],1+local[i][1])+atan2(r.p[0],1+r.p[1])):0;
        const a=code*2.4+PI/2-rotation;
        tower(cam,[x+2.9*sin(a),y+2.9*cos(a)],code,s.at===i,s.t,i,rotation);
      }
      r.hits.reverse();
      if(s.infinite)return s.reading();
      return nodes.length+' 座塔  ·  距原点 '+M.dist(r.p).toFixed(2)+'  ·  足迹 '+s.trail.length;
    }
    for(const i of order){
      const [x,y]=base[i];
      const pad=range(12,k=>[x+2.4*cos(k*tau/12),y+2.4*sin(k*tau/12),.015]);
      path(pad,i===goal?gold:'#5095b2',1.2,'#122942');
      if(i!==s.at&&d[i]>4){
        const p=spot(x,y,.14);
        if(p)point(c,p[0],p[1],min(5,p[2]*.085),i===goal?gold:ice);
      }
    }
    const gates=edges.map(([a,b])=>({a,b,d:d[a]+d[b],active:a===s.at||b===s.at})).sort((a,b)=>b.d-a.d);
    for(const g of gates){
      if(g.d>65)continue;
      const id=g.b===s.at?g.a:g.b;
      arch(cam,base[g.a],base[g.b],id,g.active,id===goal,s.t,r);
    }
    r.hits.reverse();
    if(s.infinite)return s.reading();
    if(s.at===goal&&!r.edge)return '抵达出口 '+s.v+'  ·  已穿过 '+(s.route.length-1)+' 道门';
    return '站点 '+String(s.at).padStart(2,'0')+'  ·  距出口 '+M.dist(local[goal]).toFixed(2)+'  ·  前方 '+r.facing+' 号门';
  }
  Object.assign(M,{ground,spires});
})(window.MV);
