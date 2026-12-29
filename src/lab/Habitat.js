/** 俯视锦鲤与燕群。骨架随实验步变化，图案与体长由个体编号决定。 */
(function(CA){
  'use strict';
  const {disk:dot}=CA.landscape;
  function draw(canvas,g,fish,w,h){
    CA.landscape.draw(canvas,{g,w,h},fish?'fish':'birds');
  }
  function fish(g,phase,i,j){
    const bend=Math.sin(phase)*1.8,tail=bend+Math.sin(phase-.9)*2.2;
    const pigment=j%7===1?'#172c3e':(j%3===1?'#faac37':i?'#db4220':'#ee5e26');
    const base=j%5===0?'#f6b342':j%7===4?'#ef642b':'#fff7dc';
    g.fillStyle='#001a2080';g.beginPath();g.ellipse(-1,2.9,8.7,2.9,0,0,2*Math.PI);g.fill();
    for(const sign of [-1,1]){
      g.fillStyle='#f8f3dba6';g.beginPath();
      g.moveTo(-5.4,bend*.65);
      g.bezierCurveTo(-8,bend-1.6*sign,-11,tail-3.5*sign,-14,tail-3.65*sign);
      g.quadraticCurveTo(-11,tail-.32*sign,-9,tail);g.closePath();g.fill();
      g.beginPath();g.moveTo(3,1.3*sign);
      g.quadraticCurveTo(2,(5.5+.48*bend)*sign,-1.6,(4.8+.4*bend)*sign);
      g.quadraticCurveTo(-.3,2*sign,-1,1.1*sign);g.fill();
    }
    g.save();
    g.fillStyle=base;g.beginPath();g.moveTo(8,0);
    g.bezierCurveTo(7.9,-3.7,1,-4.8,-6.4,bend-.85);
    g.lineTo(-9,tail*.81);g.lineTo(-6.4,bend+.85);
    g.bezierCurveTo(.5,4.8,7.9,3.7,8,0);g.fill();g.clip();
    if(j%6!==0){
      dot(g,4.4,Math.sin(j)*1.45,1.54+j%3*.4,pigment);
      dot(g,.3,Math.cos(j)*2.1,2.4,pigment);
      dot(g,-1.7,Math.cos(j)*1.8,1.63,pigment);
      dot(g,-4.4,bend*.44,1.24,j%4?'#ed7e32':'#27323a');
      if(j%5===1)dot(g,2,-1.5,1.22,'#222938');
    }
    const shade=g.createLinearGradient(0,-3,0,3);
    for(const [v,c] of [[0,'#44220246'],[.34,'#fffbea44'],[.55,'#fffbea00'],[1,'#44160473']])shade.addColorStop(v,c);
    g.fillStyle=shade;g.fillRect(-10,-5,19,10);
    g.fillStyle='#fffde4ac';g.beginPath();g.moveTo(3,-.6);g.quadraticCurveTo(0,-1.2,-5,bend*.6);g.lineTo(1.4,.3);g.fill();
    g.restore();
    for(const sign of [-1,1])dot(g,5.86,sign*1.35,.52,'#1a262c');
  }
  function bird(g,phase,i,j){
    const lift=Math.sin(phase),wing=9.6+lift*2.45,tip=6+Math.sin(phase-.77)*2.8;
    const dark=j%5?'#151f34':'#26314a';
    for(const sign of [-1,1]){
      g.save();g.scale(1,sign);
      g.fillStyle=sign===1?dark:'#25324b';g.beginPath();g.moveTo(2.9,.16);
      g.quadraticCurveTo(3.5,4.4,.45,6.6+lift);
      g.quadraticCurveTo(-1.3,wing,-tip,wing+1);
      g.lineTo(-tip+1.75,wing-.25);g.lineTo(-tip+.56,wing-.06);
      g.lineTo(-tip+3,wing-1.2);g.lineTo(-tip+1.9,wing-1.2);
      g.quadraticCurveTo(-1.7,4.1,-2.6,2);g.lineTo(-2.1,.1);g.fill();
      g.fillStyle='#09142785';g.beginPath();g.moveTo(1.4,2);
      g.quadraticCurveTo(-1.2,7.2,-tip,wing+1);g.quadraticCurveTo(-2.3,5,-2.2,.5);g.fill();
      g.strokeStyle=sign===1?'#f0bd8570':'#fff1dca8';g.lineWidth=.36;
      g.beginPath();g.moveTo(2.9,0);g.quadraticCurveTo(3.6,4.4,.45,6.6+lift);g.stroke();
      g.restore();
    }
    g.fillStyle=dark;g.beginPath();g.moveTo(7.2,0);g.lineTo(5.2,-.6);
    g.bezierCurveTo(3.6,-2.8,-.3,-1.9,-4.8,-.72);
    g.lineTo(-9,-2.85);g.lineTo(-7.4,-.64);g.lineTo(-6.4,0);
    g.lineTo(-9,2.85);g.lineTo(-4.8,.72);g.bezierCurveTo(.3,1.9,3.5,2.9,5.2,.6);g.fill();
    g.fillStyle='#ffedcb99';g.beginPath();g.moveTo(4.6,-.8);g.lineTo(.2,-1.62);g.lineTo(2,-.65);g.fill();
  }
  CA.habitat={draw,fish,bird,dot};
})(window.CA=window.CA||{});
