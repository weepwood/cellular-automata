(function(CA){
  'use strict';
  const tau=2*Math.PI;
  function fire(canvas,box,s,f,side,v,p){
    const {g,w,h}=box;
    CA.landscape.draw(canvas,box,'fire');
    const selected=v.pick?s.spec.nearest(f,...v.pick):s.spec.nearest(f,100,100);
    if(v.layer===2){
      const a=f.site[selected],[x,y]=p.screen(a.x,a.y);
      g.strokeStyle='#ccffb96b';g.lineWidth=1;
      g.beginPath();g.arc(x,y,p.z*49,0,tau);g.stroke();
      g.beginPath();
      for(const j of a.near){const pt=f.site[j];g.moveTo(x,y);g.lineTo(...p.screen(pt.x,pt.y));}
      g.strokeStyle='#c9edba66';g.stroke();
    }
    const {glow,disk}=CA.landscape;
    const r=Math.min(3,Math.max(.25,p.z/3.25));
    g.save();g.globalCompositeOperation='lighter';
    for(let j=0;j<f.site.length;j++){
      const pt=f.site[j],[x,y]=p.screen(pt.x,pt.y);
      const phase=f.phase[j],power=Math.exp(-f.age[j]*.32);
      if(x< -90||x>w+90||y< -90||y>h+90)continue;
      if(v.layer===1){
        disk(g,x,y,3.6*r,'hsl('+phase*360+',78%,62%)');
        const a=phase*tau;
        CA.plots.line(g,'#d8fbff',[[x,y],[x+8*r*Math.sin(a),y-8*r*Math.cos(a)]],1.1);
      }else{
        const k=r*(.74+.4*Math.sin(j*124)**2);
        g.globalAlpha=.1+.9*power;
        glow(g,x,y,k*(11+power*19),'#abdf4d73');
        glow(g,x,y,k*(3+power*8),'#f7ae398c');
        g.globalAlpha=.44+.56*power;
        disk(g,x,y,k*(1.2+power*1.15),'#fff5aa');
        if(k>1.6){
          g.fillStyle='#caf9ec50';
          for(const d of [-1,1]){
            g.beginPath();g.ellipse(x+d*1.8*k,y-2.1*k,1.1*k,2.4*k,d*.72,0,tau);g.fill();
          }
        }
      }
    }
    g.restore();
  }
  const bands=[
    ['#163547','#165365','#277e8b','#68bdb0','#96d9a7','#e8be7f','#ffd8a0'],
    ['#392c4d','#534168','#87587e','#c27b89','#e9ab7d','#f6c878','#ffe0a1']
  ];
  function sand(canvas,box,s,f,side,v,p){
    const {g,w,h}=box,n=s.spec.size,z=p.z;
    const c=bands[side],palette=v.layer===1?['#101826','#193750','#147486','#40b992','#cbe79e','#fbc760','#fff6ce']:c;
    const x0=p.x0-n*z/2,y0=p.y0-n*z/2;
    const [sx,sy]=p.screen(f.center%n,Math.floor(f.center/n));
    const a=v.layer===1?f.activity:v.layer===2?f.flow:f.h;
    const dx=Math.max(0,Math.floor(-x0/z)),dy=Math.max(0,Math.floor(-y0/z));
    for(let y=dy;y<n&&y*z+y0<h;y++)for(let x=dx;x<n&&x*z+x0<w;x++){
      const i=y*n+x,k=a[i],left=x*z+x0,top=y*z+y0;
      const group=v.layer===0?Math.min(6,k):v.layer===1?Math.min(6,Math.ceil(Math.log2(k+1))):
        Math.min(6,Math.ceil(Math.log2(k+1)*.37));
      g.fillStyle=palette[group];g.fillRect(left,top,z+.4,z+.4);
      if(z>=4&&group){
        g.fillStyle='#fff6ce34';g.fillRect(left,top,z,Math.min(z*.2,2));
        g.fillStyle='#0b072938';g.fillRect(left,top+z*.82,z,z*.18);
        if(z>13){
          g.font='500 '+Math.min(z*.39,16)+'px ui-monospace,monospace';
          g.fillStyle=group>2?'#140f20':'#fff';
          g.textAlign='center';g.fillText(String(k),left+z/2,top+z*.63,z*.88);
        }
      }
    }
    g.lineWidth=1.4;g.strokeStyle='#ffffffb0';
    g.beginPath();g.arc(sx,sy,Math.max(4,z),0,tau);g.stroke();g.textAlign='left';
  }
  CA.pulses={fire,sand};
})(window.CA=window.CA||{});
