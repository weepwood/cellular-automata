/** Möbius strip, local orthonormal frame, and walking controls. Lengths in scene units. */
(function(M){
  'use strict';
  const {sin,cos,hypot,PI}=Math,{tau,line,point,gold,mint,circle}=M;
  const clamp=(x,r)=>Math.max(-r,Math.min(r,x));
  const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>a.map(v=>v/hypot(...a));
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  function strip(theta,v,n){
    const a=n*theta/2,d=.76+v*cos(a);
    return [d*sin(theta),d*cos(theta),v*sin(a)];
  }
  function basis(t,v,n){
    const a=n*t/2,d=.76+v*cos(a),s=sin(t),c=cos(t),k=n*v/2;
    const forward=unit([d*c-k*sin(a)*s,-d*s-k*sin(a)*c,k*cos(a)]);
    const across=[cos(a)*s,cos(a)*c,sin(a)];
    return {foot:strip(t,v,n),forward,across,normal:cross(forward,across)};
  }
  function camera({angle,lane,v,yaw,pitch}){
    const {foot,forward,normal,across}=basis(angle,lane,v);
    const aim=add(forward.map(q=>q*cos(yaw)),across,-sin(yaw));
    const right=cross(aim,normal);
    const look=add(aim.map(q=>q*cos(pitch)),normal,sin(pitch));
    return {eye:add(foot,normal,.063),right,look,up:cross(right,look)};
  }

  function overview({c,x,y,r},s,mini=false){
    const project=([u,v,z])=>[x+r*u,y+r*(.56*v-.8285*z)];
    if(!mini)M.dial(c,x,y,r);
    const tiles=[],N=mini?72:160,W=mini?1:3;
    for(let i=0;i<N;i++){
      const a=tau*i/N,b=tau*(i+1)/N;
      for(let j=-W;j<W;j++){
        const l=.204*j/W,h=l+.204/W;
        const [,v,z]=strip((a+b)/2,(h+l)/2,s.v);
        const pts=[[a,l],[b,l],[b,h],[a,h]].map(([t,w])=>project(strip(t,w,s.v)));
        tiles.push({depth:.83*v+.56*z,pts,i,j});
      }
    }
    tiles.sort((a,b)=>a.depth-b.depth);
    for(const {pts,i,j,depth} of tiles){
      line(c,pts,'#81d8d64d',.6,'hsl('+(j<0?174:201)+' 55% '+(31+depth*19)+'%)');
      if(j===-W||j===W-1)line(c,j===W-1?pts.slice(2):pts.slice(0,2),j<0?mint:M.ice,1.5);
      if(!mini&&i%8===0)line(c,[pts[0],pts[3]],'#e4ecff77',1);
      if(j===0)line(c,pts.slice(0,2),'#c5fff1',1.2);
    }
    const {foot,normal}=basis(s.angle,s.lane,s.v);
    const p=project(foot),q=project(add(foot,normal,.33));
    c.setLineDash([4,4]);line(c,[project([0,.76,0]),project([0,.76,.33])],'#ecfaff',2);c.setLineDash([]);
    const dir=Math.atan2(q[1]-p[1],q[0]-p[0]);
    const head=d=>[q[0]-r*.05*cos(dir+d),q[1]-r*.05*sin(dir+d)];
    line(c,[p,q],gold,mini?1.5:3);line(c,[head(.55),q,head(-.55)],gold,2.5);
    point(c,...p,mini?3.6:7,gold);
  }

  M.makers.loop=()=>{
    let start;
    return {
      angle:0,lane:0,yaw:0,pitch:-.14,walk:true,step:.15,light:'#1a3047',
      action(){this.angle+=tau;},
      face(){this.yaw=0;this.pitch=-.14;this.lane=0;},
      advance(dt){this.angle+=dt*.24;},
      travel(dt,keys){
        const delta=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
        const speed=keys.has('shift')?1.9:1;
        this.angle+=dt*.52*speed*delta('w','s');
        this.lane=clamp(this.lane+dt*.15*delta('a','d'),.165);
        this.yaw+=dt*1.3*delta('arrowright','arrowleft');
        this.pitch=clamp(this.pitch+dt*.96*delta('arrowup','arrowdown'),1.34);
      },
      wheel(d){this.angle-=clamp(d,120)*.00095;},
      pointer(kind,p){
        if(kind==='down')start=[this.angle,this.yaw,this.pitch];
        if(kind!=='move'||!start)return;
        if(!this.walk)this.angle=start[0]+p.dx*PI;
        else{this.yaw=start[1]-p.dx*1.23;this.pitch=clamp(start[2]+p.dy,1.34);}
      },
      paint(view){
        if(this.walk&&!view.small){
          M.walkway(view,this,camera(this));
          const {c,w,h}=view,r=Math.min(80,h*.102);
          const x=w-r-40,y=r+32;
          circle(c,x,y,r+9,'#041322af','#88cace66');
          overview({c,x,y,r},this,true);
        }else overview(view,this);
        return (this.angle/tau).toFixed(2)+' 圈  ·  '+(this.v%2?'单侧曲面':'双侧曲面')+
          '  ·  累计扭转 '+Math.round(this.angle*this.v*90/PI)+'°';
      }
    };
  };
  Object.assign(M,{strip,basis,camera,vector:{add,dot,cross,unit}});
})(window.MV);
