(function(M){
  'use strict';
  const {range,point,circle,line,glow,dial,tau,mint,gold,random}=M;
  const {cos,sin,hypot,min,max,PI}=Math;
  const clamp=v=>min(.89,max(-.89,v));
  function wave(x,y,sources,phase,t){
    return sources.reduce((sum,[u,v],i)=>sum+sin(32*hypot(x-u,y-v)+i*phase-t),0);
  }
  function waves(){
    const sources=[[-.49,0],[.49,0]];
    let held,surface,ctx,img,A,B,tag;
    // Separate phase and time. Only moving a source or changing phase rebuilds this grid.
    function field(view,phase){
      const {w,h,x,y,r}=view,W=min(700,Math.round(w)),H=Math.round(W*h/w);
      if(!surface||surface.width!==W||surface.height!==H){
        surface=document.createElement('canvas');surface.width=W;surface.height=H;
        ctx=surface.getContext('2d');img=ctx.createImageData(W,H);
        A=new Float32Array(W*H);B=new Float32Array(W*H);
      }
      for(let j=0,k=0;j<H;j++)for(let i=0;i<W;i++,k++){
        const u=(i/W*w-x)/r,v=(j/H*h-y)/r;
        const fade=Math.exp(-.46*(u*u+v*v));
        A[k]=wave(u,v,sources,phase,0)*fade;B[k]=wave(u,v,sources,phase,-PI/2)*fade;
      }
    }
    return {
      sources,
      action(){this.v=(this.v+180)%360;},
      beat(i){
        sources[i][1]+=i===0?-.1:.1;
        if(Math.abs(sources[i][1])>.89)sources[i][1]=i===0?.8:-.8;
      },
      pointer(kind,p){
        if(kind==='down'){
          const d=sources.map(([x,y])=>hypot(x-p.x,y-p.y));
          held=d[0]<d[1]?0:1;
        }
        if(held!==undefined)sources[held]=[clamp(p.x),clamp(p.y)];
        if(kind==='up')held=undefined;
      },
      paint(view){
        const {c,x,y,r,w,h}=view,t=this.t*3.4,phase=this.v*PI/180;
        const key=[w,h,x,y,r,sources,phase].join();
        if(tag!==key){field(view,phase);tag=key;}
        const pixels=img.data,cs=cos(t),sn=sin(t);
        for(let i=0;i<A.length;i++){
          const z=A[i]*cs-B[i]*sn,p=max(0,z),n=max(0,-z),j=4*i;
          pixels[j]=6+48*p*p+62*n*n;
          pixels[j+1]=20+127*p+32*n;
          pixels[j+2]=36+113*p+104*n;
          pixels[j+3]=255;
        }
        ctx.putImageData(img,0,0);c.drawImage(surface,0,0,w,h);
        const pts=sources.map(([u,v])=>[x+r*u,y+r*v]);
        c.setLineDash([3,6]);line(c,pts,'#ffeab388',1.2);c.setLineDash([]);
        pts.forEach(([X,Y],i)=>{
          circle(c,X,Y,18,'#05141c',i?gold:mint,2);
          c.fillStyle=i?gold:mint;c.font='600 16px system-ui';c.textAlign='center';c.fillText(i?'L':'A',X,Y+6);
        });
        circle(c,x,y,5,null,'#fff');point(c,x,y,2);
        return '中心位移 '+wave(0,0,sources,phase,t).toFixed(2)+'  ·  波源间距 '+(hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])/r).toFixed(2);
      }
    };
  }
  function order(q){
    let u=0,v=0;
    for(const a of q){u+=cos(a);v+=sin(a);}
    return {angle:Math.atan2(v,u),R:hypot(u,v)/q.length};
  }
  function sync(){
    const rand=random(122),n=48,q=range(n,()=>tau*rand()),omega=range(n,()=>1.1*rand()+.62);
    let side=0;
    function pulse(group,a){
      for(let i=group;i<n;i+=2)q[i]=a;
    }
    return {
      q,light:'#1c2943',
      beat(i){pulse(i,-PI/2);},
      action(){q.forEach((_,i)=>{q[i]=rand()*tau;});},
      pointer(kind,p){if(kind==='down'){pulse(side,Math.atan2(p.y,p.x));side=1-side;}},
      advance(dt){
        const steps=Math.ceil(dt*100);
        for(let k=0;k<steps;k++){
          const {R,angle}=order(q);
          q.forEach((a,i)=>{q[i]=(a+dt/steps*(omega[i]+this.v*R*sin(angle-a)))%tau;});
        }
      },
      paint({c,x,y,r,small}){
        const {R,angle}=order(q);
        dial(c,x,y,r);glow(c,x,y,r,'#4388aa32');
        const polar=(d,a)=>[x+d*cos(a),y+d*sin(a)];
        q.forEach((a,i)=>{
          const d=r*(.39+i*.012),col=i%2?gold:mint;
          circle(c,x,y,d,null,col+'1b');
          c.beginPath();c.arc(x,y,d,a-.15-.35*omega[i],a);c.strokeStyle=col+'75';c.lineWidth=2;c.stroke();
          const pos=polar(d,a);
          line(c,[polar(d,a),polar(.34*r,angle)],col+'1b',1);
          if(i%2){
            const [X,Y]=pos;
            glow(c,X,Y,15,gold+'80');
            line(c,[[X,Y-5],[X+5,Y],[X,Y+5],[X-5,Y]],gold,1,gold);
          }else point(c,...pos,4,mint);
        });
        circle(c,x,y,.31*r,'#0a182b','#90c5e140');
        c.beginPath();c.arc(x,y,.31*r,-PI/2,tau*R-PI/2);
        c.lineWidth=4;c.strokeStyle=mint;c.stroke();
        c.textAlign='center';c.fillStyle='#efffff';
        c.font='500 '+r*.155+'px system-ui';c.fillText(Math.round(100*R)+'%',x,y+r*.025);
        if(!small){c.font='14px system-ui';c.fillStyle='#b1c7d9';c.fillText('相位同步度',x,y+r*.14);}
        return 'A 圆点  ×  24  ·  L 菱形  ×  24  ·  下次点击 '+(side?'L':'A');
      }
    };
  }
  Object.assign(M,{wave,order});
  Object.assign(M.makers,{sync,waves});
})(window.MV);
