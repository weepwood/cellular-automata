/** A hyperbolic skyline, a Lorenz trajectory and a family of harmonic curves. */
(function(CA,M){
  'use strict';
  const {sin,cos,PI}=Math;
  function stars(){
    const rand=M.random(537);
    return M.range(950,()=>[rand(),rand(),rand()]);
  }
  function orbit(){
    let x=1,y=1,z=1;
    const pts=[];
    for(let i=0;i<3500;i++){
      const dt=.006;
      [x,y,z]=[x+10*(y-x)*dt,y+(x*(28-z)-y)*dt,z+(x*y-8*z/3)*dt];
      if(i>400)pts.push([x/22,(25-z)/24]);
    }
    return pts;
  }
  CA.feature=canvas=>{
    let visible=false,slide=0,t=0,last=0,frame=0,dx=0;
    let skyline,lorenz,dust;
    const c=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function draw(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const d=Math.min(2,devicePixelRatio);
      if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
        canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
      }
      c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
      if(!slide){skyline??=CA.skyline();skyline(c,w,h,t);return;}
      dust??=stars();
      if(slide===1)lorenz??=orbit();
      const X=w*.71,Y=h*.51,S=Math.min(w*.229,h*.9);
      for(const [a,b,k] of dust){
        const x=w*a,y=h*b,r=.35+1.2*k*k;
        c.fillStyle=k>.92?'#ffda96a6':'#8dfdec68';
        c.fillRect(x+sin(t*.4+b*9)*4,y+k*4,r,r);
      }
      c.save();c.translate(X,Y);c.rotate(-.14+dx*.04);
      for(let i=1;i<=4;i++){
        c.beginPath();c.ellipse(0,0,S*(.89+i*.18),S*(.31+i*.066),-.11*i,0,2*PI);
        c.strokeStyle='#a5efee26';c.lineWidth=.7;c.stroke();
      }
      const g=c.createLinearGradient(-S,0,S,0);
      ['#417be4','#71e7ff','#73ffcd','#e3facb','#ffbf79','#ff724a'].forEach((s,i)=>g.addColorStop(i/5,s));
      c.globalCompositeOperation='lighter';c.strokeStyle=g;
      const count=slide===1?11:67,n=slide===1?lorenz.length:344;
      for(let i=0;i<count;i++){
        const q=(i/(count-1)-.5)*2,phase=t*.33+q*1.4;
        c.beginPath();
        for(let j=0;j<n;j++){
          const u=2*PI*j/(n-1);
          let a,b,z;
          if(slide===1){
            [a,b]=lorenz[j];a=a*.94+q*.02;b=b*.44+q*.02+sin(t*.57)*a*.09;z=b;
          }else{
            a=.68*cos(2*u)+.29*cos(5*u+phase);
            b=.32*sin(2*u)-.14*sin(5*u+phase);z=sin(u);
          }
          c.lineTo(S*a,S*b);
          if(i%3===0&&(j+i)%11===0){
            c.globalAlpha=.5+.25*cos(j+t);c.fillStyle=g;
            const r=1.25+sin(z);
            c.fillRect(S*a,S*b,r,r);
          }
          if(i%10===0&&j===Math.floor(n*((i*.53+t*.066)%1))){
            c.globalAlpha=.84;M.glow(c,S*a,S*b,13,'#ffdb9caa');M.circle(c,S*a,S*b,2,'#fff6d9');
          }
        }
        c.lineWidth=i%11?.72:1.35;c.globalAlpha=slide===1?.15:i%11?.25:.68;c.stroke();
      }
      c.restore();
    }
    function animate(time){
      if(time-last>42){t+=Math.min(.1,(time-last)/1000);draw();last=time;}
      frame=requestAnimationFrame(animate);
    }
    function stop(){cancelAnimationFrame(frame);}
    function show(i=slide){
      slide=i;stop();draw();
      if(visible&&!reduced.matches)frame=requestAnimationFrame(animate);
    }
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(visible)show();else stop();
    }).observe(canvas);
    canvas.parentElement.onpointermove=e=>{
      if(reduced.matches)return;
      const b=canvas.getBoundingClientRect();
      dx=(e.clientX-b.left)/b.width-.5;
    };
    new ResizeObserver(draw).observe(canvas);
    reduced.onchange=()=>{if(canvas.clientWidth)show();};
    return {show,stop};
  };
})(window.CA,window.MV);
