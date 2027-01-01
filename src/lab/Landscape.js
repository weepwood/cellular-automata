/** 视窗级缓存的程序化环境。只使用固定的绘图随机序列，不访问实验种子。 */
(function(CA){
  'use strict';
  const tau=Math.PI*2,{sin,cos,pow}=Math;
  const random=k=>()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296);
  function disk(g,x,y,r,c){
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  }
  function glow(g,x,y,r,c){
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,c);grad.addColorStop(1,c.slice(0,7)+'00');
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
  }
  let noiseTable;
  const at=(x,y)=>noiseTable[(x&255)+((y&255)<<8)];
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y);
    let u=x-i,v=y-j;
    u=u*u*(3-2*u);v=v*v*(3-2*v);
    return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
  }
  function mist(x,y){
    return noise(x,y)*.52+noise(x*2+37,y*2)*.27+noise(x*4,y*4+13)*.14+noise(x*8,y*8)*.07;
  }
  function base(g,w,h,colors){
    const grad=g.createLinearGradient(0,0,0,h);
    for(const [k,c] of colors)grad.addColorStop(k,c);
    g.fillStyle=grad;g.fillRect(0,0,w,h);
  }
  function texture(g,w,h,sea){
    const c=document.createElement('canvas');
    const W=c.width=Math.min(940,Math.ceil(w)),H=c.height=Math.min(900,Math.ceil(h));
    const ctx=c.getContext('2d'),im=ctx.createImageData(W,H),buf=im.data;
    let k=0;
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const u=i/W,v=j/H;
      if(sea){
        const x=u*6,y=v*6;
        const m=mist(x,y),r=noise(1.8*x+5,y*1.7);
        const ax=1.65*x+2.8*m+.25*sin(7*y),ay=1.9*y+1.5*r+.25*sin(x*9+m);
        const d=Math.abs(.5-noise(ax,ay)),e=Math.abs(.54-noise(ax+18.6,ay+2.8));
        const light=pow(1-Math.min(d,e),32);
        buf[k++]=118;buf[k++]=255;buf[k++]=229;
        buf[k++]=(24*m+light*(13+118*m*m)+10*r)*(1.03-v*.61);
      }else{
        const x=u*4+12,y=v*17+u*.8;
        const m=mist(x,y+.6*noise(2*x,2*y));
        const cloud=Math.max(0,Math.min(1,(m-.48)*5.1));
        buf[k++]=255;buf[k++]=176+48*cloud;buf[k++]=143+54*cloud;
        buf[k++]=cloud*(32+95*v);
      }
    }
    ctx.putImageData(im,0,0);g.drawImage(c,0,0,w,h);
  }
  function lily(g,x,y,r,rand){
    g.save();g.translate(x,y);g.rotate(tau*rand());g.scale(r,r*.91);
    const leaf=g.createLinearGradient(-1,-1,.65,1);
    leaf.addColorStop(0,'#8dae6c');leaf.addColorStop(.56,'#377d61');leaf.addColorStop(1,'#1d5348');
    g.beginPath();g.moveTo(.12,0);
    for(let i=2;i<=87;i++){
      const a=i*tau/90,d=1+sin(13*a)*.018+.055*cos(3*a);
      g.lineTo(d*cos(a),d*sin(a));
    }
    g.closePath();g.fillStyle=leaf;g.fill();g.strokeStyle='#c3db9c70';g.lineWidth=.016;g.stroke();
    for(let i=1;i<15;i++){
      const a=i*tau/15;
      g.beginPath();g.moveTo(.08,0);g.quadraticCurveTo(cos(a+.12)*.7,sin(a+.12)*.7,cos(a)*.96,sin(a)*.96);
      g.strokeStyle='#d1dc9b46';g.lineWidth=.008;g.stroke();
    }
    for(let i=0;i<4;i++)disk(g,rand()-.5,rand()-.5,.012+rand()*.043,'#dbfff5a6');
    g.restore();
  }
  function flower(g,x,y,r){
    g.save();g.translate(x,y);g.scale(1,.78);
    glow(g,0,0,r*2,'#ffd4d65e');
    for(let i=0;i<25;i++){
      g.rotate(2.39996);const len=r*(1-i*.025);
      const pink=g.createLinearGradient(0,0,0,len);
      pink.addColorStop(0,'#b5577a');pink.addColorStop(.64,'#ffc8da');pink.addColorStop(1,'#fff6eb');
      g.fillStyle=pink;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-r*.32,len*.51,0,len);g.quadraticCurveTo(r*.32,len*.51,0,0);g.fill();
    }
    disk(g,0,0,r*.17,'#ffc75f');g.restore();
  }
  function pond(g,w,h,rand){
    base(g,w,h,[[0,'#155453'],[.49,'#08383f'],[1,'#041c2b']]);
    const unit=Math.min(w,h);
    glow(g,w*.25,h*.05,unit*.85,'#50ae8d8d');
    for(let j=0;j<120;j++){
      const x=w*rand(),y=h*rand(),r=unit*(.025+rand()*.09);
      glow(g,x,y,r,'#000e1c38');
    }
    texture(g,w,h,true);
    for(const [cx,cy,angle] of [[.01,.07,.26],[.97,.98,3.45],[.965,.035,2.92]]){
      g.save();g.translate(cx*w,cy*h);g.rotate(angle);
      for(let i=0;i<11;i++){
        const x=unit*(rand()*.23-.04),y=unit*(rand()*.17-.07),r=unit*(.016+rand()*.04);
        disk(g,x,y+.18*r,r*1.06,'#001d2066');
        lily(g,x,y,r,rand);

      }
      if(cy>.1||cx<.1)flower(g,.124*unit,.017*unit,.052*unit);
      g.restore();
    }
    for(let j=0;j<w*h/2150;j++){
      const x=w*rand(),y=h*rand();
      disk(g,x,y,.2+rand()**4*1.9,'#c8fff751');
    }
  }
  function dusk(g,w,h,rand,night){
    const unit=Math.min(w,h),sunX=w*.7,sunY=h*.726;
    base(g,w,h,night?[[0,'#050f23'],[.55,'#123651'],[1,'#587674']]:
      [[0,'#395779'],[.36,'#91aabc'],[.58,'#f5b49a'],[.77,'#ffdc96'],[1,'#b9716e']]);
    if(!night)texture(g,w,h,false);
    glow(g,sunX,sunY,unit*.45,night?'#6fa8934a':'#ffbb609f');
    if(night){
      glow(g,w*.68,h*.21,.16*unit,'#c0e8ff36');
      disk(g,w*.68,h*.21,.036*unit,'#e4f1ed');
      for(let i=0;i<w*h/980;i++)disk(g,rand()*w,rand()*h*.69,.15+rand()**4,'#dcf7ff82');
    }else{
      glow(g,sunX,sunY,unit*.19,'#fff4bbbb');
      disk(g,sunX,sunY,.068*unit,'#fff9d8');
    }
    const peaks=night?['#18354b','#0f2839','#0b2233','#061728']:['#c58984','#925f70','#624a65','#353554'];
    for(let j=0;j<4;j++){
      g.fillStyle=peaks[j];g.beginPath();g.moveTo(0,h);
      for(let i=0;i<=w+1;i++){
        const t=i/w;
        const height=(.92+.024*j)-.13*mist(6*t,11+j)-.22*(t-.65)**2-.022*noise(66*t,j);
        g.lineTo(i,h*height);
      }
      g.lineTo(w,h);g.fill();
    }
    if(!night){
      const horizon=h*.905;
      g.save();g.translate(0,horizon);base(g,w,h-horizon,[[0,'#b27a78'],[1,'#453754']]);
      for(let i=0;i<1450;i++){
        const x=w*rand(),y=h*.095*rand();
        g.fillStyle=Math.abs(x-sunX)<unit*(.014+rand()*.09)?'#ffeaab8c':'#ffe3c13a';
        g.fillRect(x,y,rand()*.027*w,.25+rand());
      }
      g.restore();
    }
    for(const sign of [-1,1]){
      g.save();if(sign===1){g.translate(w,0);g.scale(-1,1);}
      for(let j=0;j<125;j++){
        const x=w*rand()**2*(night?.67:.35);
        const len=(night?.39:.21)*h*(1-x/w)**3*(.18+rand()*.8);
        const y=h-len,dx=(rand()-.45)*unit*.13;
        g.fillStyle=night?'#031523ea':'#18213aea';
        g.beginPath();g.moveTo(x,h);g.quadraticCurveTo(x+1,h-len*.67,x+dx,y);g.quadraticCurveTo(x+6,h-len*.6,x+3,h);g.fill();
        if(j%7===0){g.beginPath();g.ellipse(x+dx,y,unit*.003,len*.11,dx/(len||1),0,tau);g.fill();}
      }
      g.restore();
    }
  }
  function draw(canvas,box,kind){
    const {g,w,h}=box;
    let layer=canvas.scenery;
    if(!layer||layer.kind!==kind||layer.width!==canvas.width||layer.height!==canvas.height){
      layer=canvas.scenery=document.createElement('canvas');
      layer.width=canvas.width;layer.height=canvas.height;layer.kind=kind;
      const bg=layer.getContext('2d');bg.scale(layer.width/w,layer.height/h);
      noiseTable??=Float32Array.from({length:65536},random(417));
      const rand=random(991);
      if(kind==='fish')pond(bg,w,h,rand);else dusk(bg,w,h,rand,kind==='fire');
    }
    g.drawImage(layer,0,0,w,h);
  }
  CA.landscape={draw,disk,glow,random};
})(window.CA=window.CA||{});
