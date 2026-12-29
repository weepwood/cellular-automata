/** 仅画面使用的水光、云层和关节动画。所有顶点均从当前步计算，重放与截图一致。 */
(function(CA) {
  'use strict';
  const pi=Math.PI, circle=2*pi;
  function dot(g,x,y,r,color){
    g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,circle);g.fill();
  }
  function fade(g,x,y,r,core) {
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,core);grad.addColorStop(1,'transparent');
    return grad;
  }
  function sea(g,w,h) {
    // 层层海底等深线，中心让给可点选的鱼群。
    const light=g.createRadialGradient(w*.32,-h*.25,0,w*.42,h*.2,Math.max(w,h)*.94);
    light.addColorStop(0,'#186370');light.addColorStop(.44,'#0b3547');light.addColorStop(1,'#051523');
    g.fillStyle=light;g.fillRect(0,0,w,h);
    g.save();
    for (const [x,y,r] of [[-.08,.95,.43],[1.08,.15,.37],[.93,1.24,.47]]) {
      g.save();g.translate(w*x,h*y);
      g.scale(w*r,h*r);
      for(let j=0;j<18;j++) {
        g.beginPath();
        for(let k=0;k<=300;k++){
          const a=k*circle/300;
          const d=.42+j*.048+.11*Math.sin(a*4+j*.08)+.047*Math.sin(a*9)+.018*Math.cos(a*17+j*.12);
          g.lineTo(d*Math.cos(a),d*Math.sin(a));
        }
        g.closePath();g.strokeStyle=j%4?'#8eddd711':'#a3ecf41e';g.lineWidth=.8/Math.max(w*r,h*r);g.stroke();
      }
      g.restore();
    }
    g.globalCompositeOperation='screen';
    for(let i=0;i<34;i++){
      const x=w*(i*.071%1-.26),width=w*(.015+.06*Math.sin(i*3)**2);
      const f=g.createLinearGradient(0,0,0,h*(.23+.61*Math.sin(i*17)**2));
      f.addColorStop(0,'#81efed09');f.addColorStop(1,'#81efed00');g.fillStyle=f;
      g.beginPath();g.moveTo(x,0);g.lineTo(x+width,0);g.lineTo(x+width*1.8+w*.36,h);g.lineTo(x+w*.36,h);g.fill();
    }
    g.restore();
  }
  function sky(g,w,h) {
    const grad=g.createLinearGradient(0,0,0,h);
    for(const [n,col] of [[0,'#162743'],[.48,'#4c748d'],[.82,'#d69373'],[1,'#ffda92']])grad.addColorStop(n,col);
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    const x=w*.73,y=h*.79;
    g.save();g.globalCompositeOperation='screen';
    g.fillStyle=fade(g,x,y,w*.42,'#ffb26eb5');g.fillRect(0,0,w,h);
    dot(g,x,y,Math.min(w,h)*.06,'#ffefc9d0');
    for(let j=0;j<46;j++){
      g.fillStyle='#ffd3ad0d';
      g.beginPath();g.ellipse(w*(j*.727%1),h*(.38+.49*Math.sin(j*5)**2),w*(.06+.1*Math.sin(j)**2),.35+h*.0025,j%2?-.035:.01,0,circle);g.fill();
    }
    g.restore();
    for(let j=0;j<4;j++){
      g.fillStyle=['#704f5980','#514452b0','#2c3448da','#162437'][j];
      g.beginPath();g.moveTo(0,h);
      for(let n=0;n<=w+2;n+=2) {
        const t=n/w;
        const ridge=Math.sin(13*t+j*13)+.45*Math.sin(t*24+j*9)+.15*Math.sin(121*t+j)+.07*Math.sin(219*t)+.06*Math.sin(670*t+j);
        g.lineTo(n,h*(.875+j*.042+ridge*.026-.24*(t-.6)**2));
      }
      g.lineTo(w,h);g.fill();
    }
  }
  function habitat(canvas,g,fish,w,h) {
    let pic=canvas.backdrop;
    if(!pic||pic.fish!==fish||pic.width!==canvas.width||pic.height!==canvas.height) {
      pic=document.createElement('canvas');
      pic.width=canvas.width;pic.height=canvas.height;pic.fish=fish;
      const bg=pic.getContext('2d');
      bg.scale(pic.width/w,pic.height/h);
      (fish?sea:sky)(bg,w,h);
      let z=735;
      const rand=()=>((z=Math.imul(z,1664525)+1013904223>>>0)/4294967296);
      for(let j=0;j<Math.min(1200,w*h/440);j++) {
        const x=w*rand(),y=h*rand(),r=.3+rand()**4*1.25;
        if(fish||y<h*.46)dot(bg,x,y,r,fish?'#adeee541':'#f6fbff44');
      }
      canvas.backdrop=pic;
    }
    g.drawImage(pic,0,0,w,h);
  }
  function fish(g,phase,i) {
    const bend=Math.sin(phase)*1.55,tail=bend+Math.sin(phase-.88)*1.9;
    // 尾柄连接到柔性尾鳍，胸鳍与身体分开绘制。
    g.fillStyle=i?'#ff9650':'#40dbba';
    g.beginPath();g.moveTo(-3,bend*.55);g.lineTo(-10,tail-3.4);
    g.quadraticCurveTo(-8,tail,-10,tail+3.4);g.closePath();g.fill();
    g.fillStyle=i?'#ffd497be':'#79ecdcd4';
    for(const sign of [-1,1]){
      g.beginPath();g.moveTo(2,.8*sign);g.quadraticCurveTo(1,sign*4.1,-2,sign*(4.3+.43*bend));
      g.lineTo(-.8,0);g.fill();
    }
    const skin=g.createLinearGradient(0,-2.65,0,2.65);
    skin.addColorStop(0,i?'#fff7da':'#e6fff9');skin.addColorStop(.5,i?'#ffca70':'#7df5d5');
    skin.addColorStop(1,i?'#dd692e':'#14968d');
    g.fillStyle=skin;
    g.beginPath();g.moveTo(7,0);g.bezierCurveTo(5,-4,0,-3,-6,bend-.55);
    g.lineTo(-6,bend+.55);g.bezierCurveTo(0,3,5,4,7,0);g.fill();
    g.fillStyle='#ffffffae';g.beginPath();g.moveTo(5,-1);g.quadraticCurveTo(2,-2.6,-4,bend-.4);g.lineTo(1,-.65);g.fill();
    dot(g,4.25,-.6,.59,'#102536');
  }
  function bird(g,phase,i) {
    const lift=Math.sin(phase),wing=8.2+lift*2.7,back=3.7+lift*2;
    for(const sign of [-1,1]){
      g.save();g.scale(1,sign);
      g.fillStyle=sign===1?'#101b2b':'#1a2b3b';
      g.beginPath();g.moveTo(2.9,0);
      g.quadraticCurveTo(3,4,-back,wing+1.3);
      g.lineTo(-back+.35,wing-1.8);g.lineTo(-back-.65,wing-.8);
      g.lineTo(-back+.45,wing-3);g.lineTo(-back-.65,wing-2.3);
      g.quadraticCurveTo(-1,3.5,-2.4,0);g.fill();
      g.strokeStyle=i?'#ffe6b3':'#b5f1ff';g.lineWidth=.83;
      g.beginPath();g.moveTo(2.5,0);g.quadraticCurveTo(3,4,-back,wing+1.3);g.stroke();
      g.restore();
    }
    g.fillStyle='#0d1c2c';g.beginPath();g.moveTo(6,0);g.lineTo(1,1.7);
    g.lineTo(-7,2.2);g.lineTo(-5,0);g.lineTo(-7,-2.2);g.lineTo(1,-1.7);g.fill();
    g.fillStyle=i?'#ffdf9b':'#a5f7f1';g.beginPath();g.moveTo(6,0);g.lineTo(1,1);g.lineTo(-3,0);g.lineTo(1,-1);g.fill();
  }
  CA.habitat={draw:habitat,fish,bird,dot};
})(window.CA=window.CA||{});
