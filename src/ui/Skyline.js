/** 首页的双曲城市插画。把静态天际线按显示尺寸缓存，动画只重绘流光。 */
(function(CA,M){
  'use strict';
  const {sin,cos,PI}=Math;
  function paint(canvas){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,rand=M.random(80);
    const gradient=(y,dy,colors)=>{
      const g=c.createLinearGradient(0,y,0,dy);
      colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
    };
    c.save();c.translate(.718*w,0);c.scale(h/320,h/320);
    c.fillStyle=gradient(0,238,['#08152b','#133258','#31617f','#ec987b','#fdc184']);
    c.fillRect(-1500,0,3000,240);
    M.glow(c,0,153,249,'#ff955cd4');
    M.glow(c,0,151,119,'#ffbd73');
    M.circle(c,0,151,55,gradient(96,206,['#fffeed','#ffe0a8','#ff955d']));
    for(let i=0;i<1850;i++){
      const x=rand()*1510-960,y=rand()*160;
      if(Math.hypot(x,y-151)>58)M.circle(c,x,y,rand()**4+.16,i%3?'#cbfcff80':'#ffe7c288');
    }
    for(const r of [69,92,133,139,202,288])M.circle(c,0,151,r,null,'#ffe4af66',.7);
    for(let j=0;j<2;j++){
      c.beginPath();c.ellipse(0,149,410,98,j?.32:-.32,0,PI*2);c.strokeStyle='#a6faff66';c.stroke();
    }
    // 逐层生成远山与背光的楼群。
    for(let k=0;k<4;k++){
      const ridge=[[-1000,236]];
      let rough=0;
      for(let x=-1000;x<=900;x+=2){
        rough=.88*rough+rand()*6-3;
        const y=180+k*13+rough-Math.min(1,Math.abs(x)/260)*(42+13*sin(x/14)+19*cos(x/32+k));
        ridge.push([x,y]);
      }
      ridge.push([900,236]);
      M.line(c,ridge,null,0,['#8e566088','#714d61','#404562','#162d4b'][k]);
    }
    for(let k=0;k<3;k++)for(let i=-85;i<=65;i++){
      const x=i*(7+k*4)+rand()*4;
      if(Math.abs(x)<16+k*47)continue;
      const bw=4+rand()*(7+k*10),y=227-(19+rand()**2*105)*Math.min(1,Math.abs(x)/245)-9*rand();
      c.fillStyle=['#69475c','#223851','#0d223e'][k];c.fillRect(x,y,bw,230-y);
      c.fillStyle=x<0?'#08223b88':'#ffb77877';c.fillRect(x,y,bw*.25,230-y);
      if(y<154){
        c.fillStyle='#64d9ff95';c.fillRect(x+bw*.45,y-22,.85,22);
        M.point(c,x+bw*.45,y-22,1,'#ffcc85');
      }
      for(let j=y+3;j<226;j+=3+rand()*4){
        c.fillStyle=rand()<.38?'#ffcf9bba':'#77c9ea66';c.fillRect(x+2,j,bw*rand()*.72,1);
      }
    }
    // 水面倒影和道路共享同一消失点。
    c.fillStyle=gradient(226,320,['#29496a','#0e243e','#071327']);c.fillRect(-1500,226,3000,94);
    for(let i=0;i<3100;i++){
      const x=(rand()-.5)*1380,y=rand();
      c.fillStyle=Math.abs(x)<80||rand()<.13?'#ffc27777':'#78dfff46';
      c.fillRect(x,226+94*y*y,rand()*(2+y*18),.5+rand());
    }
    for(const s of [.16,.28,1.14,1.73]){
      for(const sign of [-1,1]){
        c.save();c.translate(0,222+s*17);c.scale(sign*s,s);
        // 按同一半径缩放的拱廊。斜面让内圈的光落在侧壁上。
        for(let a=0;a<3;a++){
          const x=a?131+(a-1)*102:0,r=a?47:73,cy=a?-62:-103;
          const arch=(x,y,r,b)=>{
            c.beginPath();c.moveTo(x-r,5);c.arc(x,y,r,PI,PI*2);c.lineTo(x+r,5);
            c.lineTo(x+r-b,5);c.arc(x,y,r-b,0,-PI,true);c.lineTo(x-r+b,5);c.closePath();
            c.fill();c.stroke();
          };
          c.lineWidth=.65;c.fillStyle='#123955';c.strokeStyle='#87dded';arch(x+7,cy,r,16);
          c.fillStyle=gradient(-178,0,['#122c47','#091a30','#0d243c']);c.strokeStyle='#76cde3';arch(x,cy,r,12);
          for(let u=0;u<=PI;u+=PI/18){
            M.line(c,[[x+r*cos(u),cy-r*sin(u)],[x+(r-12)*cos(u),cy-(r-12)*sin(u)]],'#5da2ba88',.6);
          }
          for(const m of [r-13,r-10,r-1]){
            c.beginPath();c.moveTo(x-m,0);c.arc(x,cy,m,PI,2*PI);c.lineTo(x+m,0);
            c.strokeStyle=m===r-13?'#ffd39c':'#a0e6fc7a';c.lineWidth=m===r-13?1:.45;c.stroke();
          }
          for(const y of [cy,cy+4,-4,0])M.line(c,[[x+r-14,y],[x+r+8,y]],'#ffca8c',.8);
          for(let u=11;u<-cy-7;u+=4){
            M.line(c,[[x+r-7,-u],[x+r-2,-u]],'#4588aa80',.65);
          }
          M.point(c,x+r-12,cy,1.7,'#ffc479');

        }
        c.restore();
      }
    }
    M.line(c,[[-8,222],[8,222],[226,320],[-226,320]],null,0,gradient(222,320,['#ba765f','#1a2c40','#0a172b']));
    for(let i=-6;i<=6;i++){
      const gold=Math.abs(i)===5;
      M.line(c,[[i,222],[i*40,320]],gold?'#ffca87':'#84cfd66b',gold?1.5:.7);
    }
    for(let i=1;i<12;i++){
      const y=1.535**i,x=8+2.22*y;
      M.line(c,[[-x,222+y],[x,222+y]],'#fff4b878',.65);
      for(const sign of [1,-1])M.point(c,sign*x,222+y,1+y*.021,'#ffce8c');
    }
    M.glow(c,0,208,83,'#ffae6bac');M.point(c,0,222,4,'#ffe6ad');
    c.restore();
  }
  CA.skyline=()=>{
    const plate=document.createElement('canvas');
    return (c,w,h,t)=>{
      if(plate.width!==c.canvas.width||plate.height!==c.canvas.height){
        plate.width=c.canvas.width;plate.height=c.canvas.height;paint(plate);
      }
      c.drawImage(plate,0,0,w,h);
      c.save();c.translate(.718*w,0);c.scale(h/320,h/320);
      for(let i=0;i<78;i++){
        const beat=sin(t*.85+i*31),x=sin(i*16.5)*389+5*beat,y=(i*43-t*(2+i%7))%320;
        M.point(c,x,y<0?y+320:y,1+beat*.64,i%2?'#87fdea':'#ffce83');
      }
      c.restore();
    };
  };
})(window.CA,window.MV);
