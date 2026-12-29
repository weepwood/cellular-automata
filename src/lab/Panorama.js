/** 散射光与远景按像素尺寸缓存，近景悬浮物与尾迹跟随相机产生视差。 */
(function(CA){
  'use strict';
  const {random,disk,glow}=CA.landscape;
  const {sin,cos,PI}=Math;
  function ocean(g,w,h){
    const rand=random(1506);
    const water=g.createLinearGradient(0,0,w*.12,h);
    for(const [u,c] of [[0,'#80ebe0'],[.13,'#1d9eac'],[.38,'#096481'],[.7,'#063753'],[1,'#031526']])water.addColorStop(u,c);
    g.fillStyle=water;g.fillRect(0,0,w,h);
    glow(g,w*.4,-h*.12,h*.7,'#c0fff977');
    g.save();g.globalCompositeOperation='screen';
    const rays=g.createLinearGradient(0,0,0,h*.95);
    rays.addColorStop(0,'#d7fff923');rays.addColorStop(1,'#cfffff00');g.fillStyle=rays;
    for(let i=0;i<52;i++){
      const x=rand()*w,d=w*(.001+rand()**5*.045),u=x+(x-w*.58)*.75-h*.19;
      g.beginPath();g.moveTo(x,0);g.lineTo(x+d,0);g.lineTo(u+d*2,h);g.lineTo(u,h);g.fill();
    }
    for(let i=0;i<2300;i++){
      const x=rand()*w,y=rand()**2*h*.128;
      g.fillStyle=y>h*.055?'#c1fffc15':'#b4fbf938';
      g.beginPath();g.ellipse(x,y,w*(.002+.042*rand()**4),h*.0018*rand(),rand()*.21-.105,0,PI*2);g.fill();
    }
    for(let i=0;i<700;i++){
      const d=rand()**4;
      disk(g,rand()*w,rand()*h,.25+d*1.3,d>.78?'#b3faff4b':'#c1ffff2a');
    }
    g.restore();
    // 远处礁石与海草。只占底部一小段，不参与碰撞。
    for(let j=0;j<3;j++){
      g.fillStyle=['#06304a','#041e33','#031324'][j];
      g.beginPath();g.moveTo(0,h);
      for(let x=0;x<=w+6;x+=5){
        const u=x/w-.5;
        g.lineTo(x,h*(.95+.045*j-u*u*.52+.022*sin(u*26+j*3)+.012*sin(u*85)+rand()*.009));
      }
      g.lineTo(w,h);g.fill();
      for(let i=0;i<114;i++){
        const x=w*rand(),l=h*(.06+rand()*.25)*(Math.abs(x/w-.5)*2)**2,dx=rand()*36;
        g.beginPath();g.moveTo(x,h);g.bezierCurveTo(x-12,h-l*.4,x+dx+5,h-l*.6,x+dx,h-l);
        g.bezierCurveTo(x+dx+14,h-l*.64,x-2,h-l*.3,x+7,h);g.fill();
      }
    }
  }
  function draw(canvas,box,p,t,fish){
    const {w,h,g}=box;
    if(fish){
      let layer=canvas.ocean;
      if(!layer||layer.width!==canvas.width||layer.height!==canvas.height){
        layer=canvas.ocean=document.createElement('canvas');
        layer.width=canvas.width;layer.height=canvas.height;
        const bg=layer.getContext('2d');bg.scale(layer.width/w,layer.height/h);
        ocean(bg,w,h);
      }
      g.drawImage(layer,0,0,w,h);
    }else CA.landscape.draw(canvas,box,'birds');
    const rand=random(219);
    for(let j=0;j<(fish?146:38);j++){
      const a=rand()*800-150,b=rand()*580-140,z=(rand()*410+t*(fish?.45:.15))%410-205;
      const [x,y,d,k]=p.screen(a,b,z);
      if(x<0||x>w||y<0||y>h)continue;
      const r=Math.min(4,k*rand()*1.45);
      disk(g,x,y,r,fish?'#ceffff61':'#fffddd75');
      if(d>110&&r>1.5)glow(g,x,y,5*r,'#ebfffe38');
    }
  }
  CA.panorama=draw;
})(window.CA=window.CA||{});
