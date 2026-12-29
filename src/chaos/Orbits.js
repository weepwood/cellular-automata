(function(CA){
  'use strict';
  const {cos,sin,PI}=Math,{bead,ring,dot,track,ribbon,read,palettes}=CA.chaosArt;
  const {line,inks}=CA.plots;
  const fmt=n=>n.toFixed(2);
  function lorenz(canvas,{g,w,h},s,f,i,v,p){
    const overhead=v.layer===2;
    const yaw=overhead?0:v.yaw??-.27,pitch=overhead?PI/2:v.pitch??.16;
    const a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch);
    function project([x,y,z]){
      return p.screen(200+6*(a*x-b*y),200-6*(c*(z-30)+d*(a*y+b*x)));
    }
    // 三个方向的刻度墙共用轨道相机，不随时间漂移。
    for(let j=-20;j<=20;j+=5){
      line(g,'#9fbdee18',[project([j,-20,0]),project([j,20,0]),project([j,20,50])],.7);
      line(g,'#9fbdee18',[project([-20,j,0]),project([20,j,0])],.7);
    }
    if(!overhead)for(let k=5;k<=50;k+=5)line(g,'#9fbdee18',[project([-20,20,k]),project([20,20,k])],.7);
    const scale=p.z/1.65;
    const pts=track(f,680,project);
    ribbon(g,pts,i,scale,true);
    if(v.layer===1){
      ribbon(g,track(f,680,project,true),i,scale,true,true);
      const twin=project(f.twin);
      ring(g,...twin,6,'#fff',1.4);dot(g,...twin,2,'#fff');
    }
    const tip=project(f.q);
    bead(g,...tip,Math.max(3,5*Math.sqrt(p.z)),palettes[i][3]);
    read(g,p,v,pts,s,([x,y,z])=>'x '+fmt(x)+'　y '+fmt(y)+'　z '+fmt(z));
    if(w<320||h<260)return;
    const origin=[w-65,h-58],base=project([0,0,0]);
    for(const [j,label] of ['X','Y','Z'].entries()){
      const q=[0,0,0];q[j]=1;
      const [u,y]=project(q),dx=(u-base[0])*4/p.z,dy=(y-base[1])*4/p.z;
      if(Math.hypot(dx,dy)<3)continue;
      const color=['#ffb378','#84edcd','#88bbff'][j];
      line(g,color,[origin,[origin[0]+dx,origin[1]+dy]],1.4);
      g.font='10px ui-monospace,monospace';g.textAlign='center';g.fillStyle=color;
      g.fillText(label,origin[0]+dx*1.42,origin[1]+dy*1.42+3);
    }
  }
  function pendulum(canvas,{g},s,f,i,v,p){
    const tip=([,,x,y])=>p.screen(200+x*88,200+y*88);
    const joint=([x,y])=>p.screen(200+x*88,200+y*88);
    const C=[p.x0,p.y0],r=88*p.z;
    const ink=inks[i],size=Math.max(2.5,Math.min(17,7*Math.sqrt(p.z)));
    const samples=track(f,320,tip);
    ring(g,...C,r*2,ink+'48');ring(g,...C,r,ink+'30');
    for(let j=0;j<120;j++){
      const a=PI*j/60;
      const tick=d=>[C[0]+d*sin(a),C[1]+d*cos(a)];
      line(g,ink+(j%5?'45':'9e'),[tick(r*2),tick(r*2-(j%5?3:8))],j%5?.7:1.3);
    }
    g.setLineDash([4,5]);line(g,'#b6c3e740',[C,[C[0],C[1]+2*r]]);g.setLineDash([]);
    if(v.layer===1){
      const other=s.history.current[1-i];
      ribbon(g,track(other,320,tip),i,p.z/1.7,false,true);
      const q=other.path.at(-1);
      line(g,'#ffffff81',[C,joint(q),tip(q)],1.4);ring(g,...tip(q),size+2,'#fff');
    }
    if(v.layer===2){
      let q=f;
      for(let k=0;q&&k<=100;k++,q=q.prev)if(k&&k%10===0){
        const j=q.path.at(-1);
        line(g,ink+'55',[C,joint(j),tip(j)],1.3);
        ring(g,...joint(j),size*.47,ink+'77');ring(g,...tip(j),size*.67,ink+'aa');
      }
    }
    ribbon(g,samples,i,p.z/1.6);
    const last=f.path.at(-1),A=joint(last),B=tip(last);
    g.lineCap='round';
    for(const [width,color] of [[.85,'#070d1c'],[.62,'#7193a6'],[.35,'#e6f2ff']])line(g,color,[C,A,B],size*width);
    dot(g,...C,size*1.1,'#0c1523');ring(g,...C,size*.93,'#cfecf8',1.4);
    dot(g,...C,size*.38,'#e5eeff');
    bead(g,...A,size*.94,'#b7d3ed');bead(g,...B,size*1.35,palettes[i][3]);
    read(g,p,v,samples,s,([,,x,y])=>'末端 x '+fmt(x)+'　y '+fmt(y)+' m');
  }
  Object.assign(CA.chaosArt,{lorenz,pendulum});
})(window.CA=window.CA||{});
