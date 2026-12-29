/** 两个动态场景的静态远景、世界坐标图层和读数。图层仅读取检查点。 */
(function(CA){
  'use strict';
  const {sin,cos,PI}=Math,tau=2*PI;
  const {disk,glow,random}=CA.landscape;
  const lights=['#ff5662','#ff9156','#ffca61','#fff3bc','#9cfdeb','#4de3dd'];
  const hues=['#43eee9','#ffbd56','#f667ad'];
  function back(canvas,{g,w,h},city){
    let bg=canvas.kinetic;
    if(!bg||bg.width!==canvas.width||bg.height!==canvas.height||bg.city!==city){
      bg=canvas.kinetic=document.createElement('canvas');
      bg.width=canvas.width;bg.height=canvas.height;bg.city=city;
      const b=bg.getContext('2d'),rand=random(6842);
      b.scale(bg.width/w,bg.height/h);b.fillStyle=city?'#081321':'#040819';b.fillRect(0,0,w,h);
      if(city){
        b.save();b.translate(w*.52,h*.42);b.rotate(-.32);
        const size=Math.min(w,h)/13;
        for(let i=-Math.ceil(w/size);i<=w/size;i++)for(let j=-Math.ceil(h/size);j<=h/size;j++){
          const x=i*size,y=j*size;
          b.fillStyle='#112638';b.fillRect(x,y,size-2,size-2);
          for(let k=0;k<4;k++){
            const l=x+k%2*size*.46+2,t=y+(k>>1)*size*.46+2,r=size*.4;
            b.fillStyle=['#0c1621','#1c3442','#132439'][Math.floor(rand()*3)];
            b.fillRect(l,t,r,r);
            b.fillStyle=rand()<.7?'#ffcb703a':'#61f7ff38';b.fillRect(l,t,r*.75,.8);
            for(let m=0;m<4;m++)if(rand()<.4)b.fillRect(l+r-1,t+m*r/4,1,2);
          }
        }
        b.restore();
      }else{
        for(let i=0;i<300;i++)
          glow(b,rand()*w,rand()*h,rand()*.23*w,hues[i%3]+'07');
        for(let i=0;i<w*h/390;i++)
          disk(b,w*rand(),h*rand(),.2+.7*rand()**4,rand()<.5?'#ddedff64':'#b3c2ef2c');
      }
      const vignette=b.createRadialGradient(w/2,h/2,0,w/2,h/2,.65*Math.max(w,h));
      vignette.addColorStop(0,city?'#051320d3':'#07122e40');vignette.addColorStop(.65,'#060c1b16');vignette.addColorStop(1,'#020811d4');
      b.fillStyle=vignette;b.fillRect(0,0,w,h);
    }
    g.drawImage(bg,0,0,w,h);
  }
  function traffic(canvas,box,s,f,side,v,p){
    const {g,w,h}=box,{x0:X,y0:Y,z}=p,n=s.spec.length,R=z*78;
    back(canvas,box,true);
    const angle=x=>x/n*tau-PI/2,pos=(x,r)=>[X+cos(angle(x))*r,Y+sin(angle(x))*r];
    const arc=(r,a,b,color,width)=>{
      g.beginPath();g.arc(X,Y,r,a,b);g.lineWidth=width;g.strokeStyle=color;g.stroke();
    };
    const ring=(r,color,width)=>arc(z*r,0,tau,color,width);
    g.save();g.lineCap='butt';
    disk(g,X,Y,z*84,'#061121dc');
    ring(78,'#050c17',13*z);ring(78,'#243144',9*z);
    for(const r of [73.8,82.2])ring(r,'#90b9cb',.26*z);
    g.setLineDash([z*2.2,z*2.6]);ring(78,'#dbe8fd65',z*.26);g.setLineDash([]);
    for(let i=0;i<36;i++){
      const [u,b]=pos(i*n/36,z*85);
      glow(g,u,b,z*4,'#ffe0a54c');disk(g,u,b,.43*z,'#ffebbe');
    }
    // 将最近的格点历史按颜色合并为六条路径，避免每辆车每一步单独提交描边。
    const depth=v.layer===1?90:22,step=(v.layer===1?.56:.74)*z;
    const paths=lights.map(()=>new Path2D());
    for(let i=0;i<Math.min(depth,f.rows.length);i++){
      const row=f.rows[i],r=69*z-i*step;
      for(let j=0;j<n;j++)if(row[j]){
        const a=angle(j-.5),b=angle(j+.5),path=paths[row[j]-1];
        path.moveTo(X+r*cos(a),Y+r*sin(a));path.arc(X,Y,r,a,b);
      }
    }
    g.lineWidth=step+.23;g.globalAlpha=v.layer===1?.9:.45;
    paths.forEach((path,i)=>{g.strokeStyle=lights[i];g.stroke(path);});
    g.globalAlpha=1;
    if(v.layer!==1){
      glow(g,X,Y,z*53,side?'#ff905d18':'#1db9d121');
      ring(42,'#263648',.62*z);arc(z*42,-PI/2,tau*f.mean/5-PI/2,lights[Math.round(f.mean)],.8*z);
      g.textAlign='center';g.textBaseline='middle';g.fillStyle='#a5bfca';
      g.font='500 '+(4.2*z)+'px sans-serif';g.fillText('平均车速',X,Y-12*z);
      g.font='500 '+(14*z)+'px ui-monospace,monospace';g.fillStyle='#eefaff';
      g.fillText(f.mean.toFixed(2),X,Y+.8*z);
      g.font='500 '+(3.8*z)+'px sans-serif';g.fillStyle='#acd4dc';g.fillText('格 / 步',X,Y+13*z);
    }
    const pick=v.pick?s.spec.nearest(f.x,...v.pick):null;
    for(let i=0;i<f.x.length;i++){
      const x=f.x[i],speed=f.speed[i],d=s.spec.gap(f.x,i);
      const color=lights[v.layer===2?Math.min(5,d):speed];
      const [u,b]=pos(x,R);
      if(u< -12*z||u>w+12*z||b< -12*z||b>h+12*z)continue;
      if(v.layer===2&&d)arc(87*z,angle(x+.55),angle(x+d+.45),color,1.2*z);
      if(speed)arc(R,angle(x-speed*.95),angle(x),color+'50',z*1.18);
      glow(g,u,b,z*(speed?4:6),color+'a0');
      g.save();g.translate(u,b);g.rotate(angle(x)+PI/2);g.scale(z,z);
      g.fillStyle=color;g.beginPath();g.roundRect(-1.17,-.73,2.34,1.46,.39);g.fill();
      g.fillStyle='#15324d';g.fillRect(-.69,-.57,1.08,1.14);
      g.fillStyle='#fffbdc';g.fillRect(.77,-.64,.34,.38);g.fillRect(.77,.26,.34,.38);
      g.fillStyle='#ff374a';g.fillRect(-1.24,-.67,.32,1.34);
      if(i===pick){g.strokeStyle='white';g.lineWidth=.38;g.beginPath();g.arc(0,0,2.67,0,tau);g.stroke();}
      g.restore();
    }
    g.restore();
  }
  function particles(canvas,box,s,f,side,v,p){
    back(canvas,box,false);
    const {g,w,h}=box,z=p.z;
    const id=v.pick?s.spec.nearest(f.pos,...v.pick):s.spec.nearest(f.pos,100,100);
    const pts=Array.from({length:f.pos.length/2},(_,i)=>p.screen(f.pos[2*i],f.pos[2*i+1]));
    g.save();
    if(v.layer===1){
      const [u,b]=pts[id],M=s.spec.matrix(s.params[side]);
      for(const r of [s.spec.core,s.spec.R]){
        g.strokeStyle='#b1dbfd7d';g.beginPath();g.arc(u,b,r*z,0,tau);g.stroke();
      }
      for(const [j,[x,y]] of pts.entries()){
        const period=200*z;
        const dx=x-u-period*Math.round((x-u)/period),dy=y-b-period*Math.round((y-b)/period);
        const d=Math.hypot(dx,dy)/z;
        if(d>=s.spec.R||id===j)continue;
        const q=s.spec.force(d,M[id%3][j%3]);
        if(q)CA.plots.line(g,q>0?'#54f9f3bc':'#ff775bd1',[[u,b],[u+dx,b+dy]],1+Math.abs(q));
      }
    }
    g.globalCompositeOperation='screen';g.lineCap='round';
    for(let i=0;i<pts.length;i++){
      const [x,y]=pts[i],k=2*i;
      if(x< -20*z||y< -20*z||x>w+20*z||y>h+20*z)continue;
      const speed=Math.hypot(f.vel[k],f.vel[k+1]),r=Math.max(.9,z*.96);
      const color=v.layer===2?['#38709f','#49bddd','#6deabd','#ffdb78','#fff0be'][Math.min(4,Math.floor(speed*1.4))]:hues[i%3];
      if(v.layer!==1){
        let u=x,b=y;
        for(let j=0;j<f.trail.length;j++){
          const a=f.trail[j],[l,t]=p.screen(a[k],a[k+1]);
          if(Math.abs(u-l)>4*z||Math.abs(b-t)>4*z)break;
          const q=1-j/14;
          g.globalAlpha=.37*q;
          CA.plots.line(g,color,[[u,b],[l,t]],Math.max(.35,r*1.12*q));
          u=l;b=t;
        }
        g.globalAlpha=1;
      }
      glow(g,x,y,r*5.5,color+'31');glow(g,x,y,r*2.35,color+'79');
      disk(g,x,y,r*.92,color);disk(g,x,y,r*.34,'#ffffff');
    }
    g.restore();
  }
  CA.kinetic={traffic,particles};
})(window.CA=window.CA||{});
