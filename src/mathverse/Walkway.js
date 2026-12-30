/** Perspective projection with a near plane. World coordinates remain fixed as the observer rolls. */
(function(M){
  'use strict';
  const {range,line,circle,glow,tau,mint,gold,ice,point,basis}=M;
  const {cos,sin,PI,min,max}=Math,{add,dot,unit}=M.vector;
  const rng=M.random(820);
  const stars=range(2600,()=>{
    const z=2*rng()-1,a=tau*rng(),d=Math.sqrt(1-z*z);
    return {pos:[d*cos(a),d*sin(a),z],size:.4+1.2*rng(),a};
  });
  const near=.018;
  function clip(points,polygon){
    const out=[];
    let prev=polygon?points.at(-1):points[0];
    for(const p of points){
      if((prev[2]<near)!==(p[2]<near)){
        const f=(near-prev[2])/(p[2]-prev[2]);
        out.push([prev[0]+(p[0]-prev[0])*f,prev[1]+(p[1]-prev[1])*f,near]);
      }
      if(p[2]>=near)out.push(p);
      prev=p;
    }
    return out;
  }

  function sky({c,w,h},cam,local,project,f,t){
    const north=local([0,0,1]);
    const rad=Math.hypot(north[0],north[1])||1;
    const height=f*north[2]/rad;
    c.save();c.translate(w/2,h/2);c.rotate(Math.atan2(north[0],north[1]));
    const g=c.createLinearGradient(0,height-h*.75,0,height+h*.75);
    for(const [v,col] of [[0,'#030818'],[.24,'#0b1938'],[.39,'#19445a'],[.5,'#4f837c'],[.56,'#204056'],[.78,'#0c162d'],[1,'#030612']])g.addColorStop(v,col);
    c.fillStyle=g;c.fillRect(-w-h,-w-h,(w+h)*2,(w+h)*2);
    for(let i=0;i<4;i++){
      const ridge=[];
      for(let j=-110;j<=110;j++){
        const u=j*w/108;
        const dir=Math.atan2(cam.look[1],cam.look[0])+Math.atan(u/f);
        const slope=.036*sin(15*dir+2*i)+.014*cos(dir*52+2*i)+.007*cos(117*dir+i);
        ridge.push([u,height+h*(slope+i*.046-.066)]);
      }
      if(Math.abs(height)<w+h)line(c,[...ridge,[2*w,2*h],[-2*w,2*h]],null,0,['#2b5064','#18354f','#102944','#091a31'][i]);
    }
    c.restore();
    for(const {pos,size,a} of stars){
      const p=local(pos);
      if(p[2]<=0)continue;
      const [x,y]=project(p);
      if(x<0||x>w||y<0||y>h)continue;
      c.globalAlpha=.56+.29*sin(t*.68+a*28);
      c.fillStyle=a>5?gold:'#d1ebff';c.fillRect(x,y,size,size);
    }
    c.globalAlpha=1;
    const sun=local(unit([1,-.36,.20]));
    if(sun[2]>.28){
      const [x,y]=project(sun),r=f*.126/sun[2];
      glow(c,x,y,4.5*r,'#ffab7477');
      const disk=c.createRadialGradient(x-.48*r,y-.52*r,.1*r,x,y,r);
      disk.addColorStop(0,'#fff9c7');disk.addColorStop(.8,'#ffbc81');disk.addColorStop(1,'#ef805a');
      circle(c,x,y,r,disk,'#fff1bc',1.3);
      circle(c,x,y,r*1.12,null,'#ffcf9377');
    }
  }

  const N=256;
  function construct(n){
    return range(N+1,i=>{
      const t=tau*i/N,{foot,normal,across}=basis(t,0,n);
      const coord=(u,z=0)=>add(add(foot,across,u),normal,z);
      const floor=range(9,j=>coord((j-4)*.051));
      const rail=[-1,1].map(sign=>[-1,1].map(side=>coord(.204*side,.027*sign)));
      const gate=i%32?null:range(49,j=>coord(.212*cos(tau*j/48),.18*sin(tau*j/48)));
      return {floor,rail,gate};
    });
  }
  let mesh,n;
  function walkway(view,s,cam){
    const {c,w,h}=view,f=h*.78;
    const local=p=>[dot(p,cam.right),dot(p,cam.up),dot(p,cam.look)];
    const transform=p=>local(add(p,cam.eye,-1));
    const project=([u,v,z])=>[w*.5+f*u/z,h*.5-f*v/z];
    sky(view,cam,local,project,f,s.t);
    function draw3(points,color,width=1,fill=null){
      const verts=points.some(p=>p[2]<near)?clip(points,!!fill):points;
      if(verts.length<2)return;
      line(c,verts.map(project),color,width,fill);
    }
    function stroke(p,q,color,width=1){draw3([p,q],color,width);}
    if(n!==s.v){mesh=construct(s.v);n=s.v;}
    const rows=mesh.map(({floor,rail})=>({floor:floor.map(transform),rail:rail.flat().map(transform)}));
    const queue=[];
    for(let i=0;i<N;i++){
      const a=rows[i],b=rows[i+1];
      if(max(a.floor[0][2],a.floor[8][2],b.floor[0][2],b.floor[8][2])>=near){
        queue.push({z:(a.floor[4][2]+b.floor[4][2])/2,i});
      }
      if(mesh[i].gate){
        const gate=mesh[i].gate.map(transform);
        for(let j=0;j<48;j++)if(max(gate[j][2],gate[j+1][2])>=near)
          queue.push({z:(gate[j][2]+gate[j+1][2])/2,i,j,gate});
      }
    }
    queue.sort((a,b)=>b.z-a.z);
    for(const {z,i,j,gate} of queue){
      const size=min(3,.45/max(.05,z));
      if(gate){
        const a=gate[j],b=gate[j+1],col=i===0?gold:j%12<3?ice:mint;
        stroke(a,b,col+'1f',size*9);stroke(a,b,col+'66',size*3);stroke(a,b,col,size*1.2);
        if(j%6===0&&a[2]>near)point(c,...project(a),min(4,size*1.65),col);
        continue;
      }
      const a=rows[i].floor,b=rows[i+1].floor;
      const fade=min(1,max(0,z*.7)),brightness=16+4*cos(i*PI/4)+8*fade;
      const color='hsl('+(205+11*cos(tau*i/N))+' 53% '+brightness+'%)';
      draw3([a[0],a[8],b[8],b[0]],color,.9,color);
      stroke(a[0],a[8],i%8?'#85ccd525':'#96e7eb94',i%8?.7:1.4);
      for(let k=1;k<8;k++){
        const col=k===4?(i%4<2?'#ffe1a6':'#957c5f'):'#93d6e451';
        stroke(a[k],b[k],col,k===4?size*1.15:.85);
      }
      for(const k of [0,8]){
        stroke(a[k],b[k],mint,size*1.6);
        if(i%8===0)stroke(a[k],a[k===8?7:1],gold,2*size);
      }
      for(let k=0;k<4;k++){
        const rail=rows[i].rail[k],next=rows[i+1].rail[k];
        stroke(rail,next,mint+'48',size*4);
        stroke(rail,next,mint,size*.95);
        if(i%4===0)stroke(rail,a[k%2?8:0],ice+'ad',size*.82);
      }
    }
  }
  Object.assign(M,{walkway,clip});
})(window.MV);
