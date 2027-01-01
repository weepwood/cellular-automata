(function(CA){
  'use strict';
  const root3=Math.sqrt(.75),tau=2*Math.PI;
  const colors=[['#15568b','#52cbed','#d4ffff','#ffffff'],['#934969','#f78c5a','#ffe3a2','#fff9dc']];
  function ramp(stops,n=128){
    const channels=stops.map(s=>s.match(/\w\w/g).map(x=>parseInt(x,16)));
    return Array.from({length:n},(_,i)=>{
      const pos=i*(stops.length-1)/(n-1),k=Math.min(stops.length-2,Math.floor(pos));
      return 'rgb('+channels[k].map((v,j)=>Math.round(v+(pos-k)*(channels[k+1][j]-v))).join(',')+')';
    });
  }
  const ramps=colors.map(x=>ramp(x));
  const frost=ramp(['#102134','#164870','#19aaa9','#fff0ae']);
  const time=ramp(['#333970','#5466ce','#23beb7','#f3d271','#fff6e4']);
  const bound=x=>Math.max(0,Math.min(127,x|0));
  function stage(canvas,box,side){
    const {g,w,h}=box;
    let back=canvas.fieldBackground;
    const key=[w,h,side,canvas.width].join('/');
    if(back?.key!==key){
      back=document.createElement('canvas');
      back.width=canvas.width;back.height=canvas.height;back.key=key;
      const b=back.getContext('2d');b.scale(back.width/w,back.height/h);
      const bg=b.createRadialGradient(w/2,h*.47,1,w/2,h*.5,Math.hypot(w,h)*.55);
      bg.addColorStop(0,side?'#392638':'#103546');bg.addColorStop(.74,side?'#171b29':'#0c1926');bg.addColorStop(1,'#0a111c');
      b.fillStyle=bg;b.fillRect(0,0,w,h);
      b.fillStyle='#b8dfff20';
      for(let y=h/2%22;y<h;y+=22)for(let x=w/2%22;x<w;x+=22)b.fillRect(x,y,1,1);
      canvas.fieldBackground=back;
    }
    g.drawImage(back,0,0,w,h);
  }
  function projection(s,w,h,view){
    const snow=s.id==='snow',n=s.spec.size,r=(n-1)/2;
    const base=Math.min(w,h)/(s.spec.span||(snow?96:172)),z=base*view.zoom;
    const x0=w/2+view.x*base,y0=h/2+view.y*base;
    const screen=(x,y)=>[x0+z*(x-r+(snow?(y-r)/2:0)),y0+z*(y-r)*(snow?root3:1)];
    const world=(x,y)=>{
      let a=(x-x0)/z,b=(y-y0)/z;
      if(snow){
        b/=root3;a-=b*.5;
        const d=-a-b,da=Math.round(a),db=Math.round(b),dd=Math.round(d);
        if(Math.abs(da-a)>Math.max(Math.abs(db-b),Math.abs(dd-d)))a=-dd-db;
        else if(Math.abs(db-b)>Math.abs(dd-d))b=-dd-da;
      }
      return [Math.round(a)+r,Math.round(b)+r];
    };
    return {base,z,x0,y0,screen,world};
  }
  const hex=Array.from({length:6},(_,i)=>[Math.cos((i+.5)*tau/6)/Math.sqrt(3),Math.sin((i+.5)*tau/6)/Math.sqrt(3)]);
  function snowflake(box,s,f,side,v,p,t){
    const {g,w,h}=box,{dirs,cells,size:n}=s.spec;
    const vapour=v.layer===1,ages=v.layer===2,relief=v.layer===3;
    const tone=ramps[side],z=p.z;
    const path=new Path2D();
    for(const [u,b] of hex)path.lineTo(u*z*1.015,b*z*1.015);
    path.closePath();
    const steps=[n,n-1,-1,-n,-n+1,1];
    // 三个轴向的亮度按真实邻居与冰龄变化。
    for(const i of cells){
      const a=f.age[i];
      if(!a&&!vapour)continue;
      let [x,y]=p.screen(i%n,i/n|0);
      const k=(a-1)/Math.max(t,1);
      const height=relief?k*Math.min(w,h)*.25*v.zoom:0;
      if(relief)y=p.y0+(y-p.y0)*.66+.1*h-height;
      if(x< -z||x>w+z||y>h+z||y< -height-z)continue;
      g.save();g.translate(x,y);
      if(relief){
        g.scale(1,.66);
        g.fillStyle=tone[bound(18+24*k)];g.fillRect(-z/2,0,z+.1,height/.66+z*.5);
      }
      const count=dirs.reduce((b,d)=>b+Number(!!f.age[i+d]),0);
      g.fillStyle=!a?frost[bound(6+f.data[i]*105)]:vapour?'#e9ffff':ages?time[bound(k*127)]:
        tone[bound(42+34*k+(6-count)*6+11*Math.cos((a-1)*.48))];
      g.fill(path);
      if(a&&!vapour&&z>=2.4){
        for(let j=0;j<6;j++){
          const edge=!f.age[i+steps[j]];
          if(!edge&&j!==3&&j!==0)continue;
          const [u,b]=hex[j],[l,d]=hex[(j+1)%6];
          g.beginPath();g.moveTo(z*u,z*b);g.lineTo(z*l,z*d);g.lineTo(0,0);g.closePath();
          g.fillStyle=edge?(j>1&&j<5?'#ffffffa6':'#e1feff59'):j===3?'#ffffff42':'#0b254537';g.fill();
          if(edge){g.strokeStyle='#fffde6c4';g.lineWidth=.65;g.beginPath();g.moveTo(z*u,z*b);g.lineTo(z*l,z*d);g.stroke();}
        }
      }
      g.restore();
    }
  }
  function cluster(box,s,f,side,v,p,t){
    const {g}=box,n=s.spec.size,z=p.z;
    const pos=i=>p.screen(i%n,i/n|0);
    g.lineCap='round';g.lineJoin='round';
    const palette=v.layer===2?time:ramps[side];
    for(const i of f.ids){
      const [x,y]=pos(i),k=(f.age[i]-1)/Math.max(t,1);
      g.strokeStyle=palette[bound(v.layer===2?k*127:40+85*k)];
      g.lineWidth=Math.max(1,z*1.23);
      g.beginPath();g.moveTo(x,y);g.lineTo(x+.02,y);
      if(f.age[i-1]){g.moveTo(x,y);g.lineTo(x-z,y);}
      if(f.age[i-n]){g.moveTo(x,y);g.lineTo(x,y-z);}
      g.stroke();
      if(z>2){
        g.fillStyle='#ffffff65';
        g.beginPath();g.arc(x-z*.13,y-z*.21,z*.26,0,tau);g.fill();
      }
    }
    if(v.layer===1&&f.path.length){
      CA.plots.line(g,'#f6f8ab',f.path.map(pos),1.6);
      const [x,y]=pos(f.path[f.path.length-1]);
      g.strokeStyle='#fff';g.lineWidth=1.4;g.beginPath();g.arc(x,y,8,0,tau);g.stroke();
    }
  }
  function draw(canvas,s,side,view){
    const box=CA.plots.surface(canvas);
    if(!box)return;
    const {w,h,g}=box,{spec,t}=s,f=s.history.current[side];
    const p=canvas.fieldProjection=s.id==='rd'?CA.diffusionView.camera(w,h,view,s):projection(s,w,h,view);
    if(spec.chaos)return CA.chaosArt.draw(canvas,box,s,f,side,view,p);
    if(s.id==='brain')CA.brainView.draw(box,s,f,side,view,p);
    else if(s.id==='rd')CA.diffusionView.draw(canvas,box,s,f,side,view,p);
    else {
      if(s.id==='snow'||s.id==='dla')CA.minerals.backdrop(canvas,box,side,s.id==='snow');
      else if(s.id==='sand')stage(canvas,box,side);
      if(CA.kinetic[s.id])CA.kinetic[s.id](canvas,box,s,f,side,view,p);
      else if(CA.pulses[s.id])CA.pulses[s.id](canvas,box,s,f,side,view,p);
      else if(spec.layers[view.layer]==='生长前沿')CA.minerals.front(box,s,f,side,view,p,t);
      else if(view.layer===0)(s.id==='snow'?CA.minerals.crystal:CA.minerals.coral)(box,s,f,side,view,p,t);
      else (s.id==='snow'?snowflake:cluster)(box,s,f,side,view,p,t);
    }
    if(['sand','fire','particles'].includes(s.id)){
      const r=s.id==='fire'?33:s.id==='particles'?42:1;
      for(const e of s.config.events){
        const since=t-e.at;
        if(since<=0||since>10)continue;
        const [x,y]=p.screen(e.x,e.y);
        g.save();g.globalAlpha=1-since/11;
        g.strokeStyle='#ffedbe';g.lineWidth=1.5;
        g.beginPath();g.arc(x,y,Math.max(6,r*p.z),0,tau);g.stroke();
        g.fillStyle='#fff6dd';g.beginPath();g.arc(x,y,2,0,tau);g.fill();g.restore();
      }
    }
    if(view.pick&&s.id!=='traffic'&&!(s.id==='snow'&&view.layer===3)){
      let focus=view.pick;
      if(s.id==='particles'){
        const j=spec.nearest(f.pos,...focus)*2;
        focus=[f.pos[j],f.pos[j+1]];
      }else if(s.id==='fire'){
        const q=f.site[spec.nearest(f,...focus)];focus=[q.x,q.y];
      }
      const [x,y]=p.screen(...focus);
      g.beginPath();
      const period=p.z*spec.size,r=Math.max(8,p.z*.76);
      if(s.id==='rd'){
        for(let q=x-Math.ceil(x/period)*period;q<w+r;q+=period)
          for(let j=y-Math.ceil(y/period)*period;j<h+r;j+=period){
            g.moveTo(q+r,j);g.arc(q,j,r,0,tau);
          }
      }else g.arc(x,y,r,0,tau);
      g.lineWidth=3;g.strokeStyle='#071526';g.stroke();
      g.lineWidth=1.5;g.strokeStyle='#fff';g.stroke();
    }
    // 三态棋盘每格都可以落笔，右下角的标尺会挡住边缘格。
    if(w>250&&h>125&&s.id!=='rd'&&s.id!=='brain'&&p.z<70){
      const len=Math.max(1,Math.min(10,Math.floor(65/p.z)));
      g.fillStyle='#d9e8f2';g.font='11px ui-monospace,monospace';g.fillText(len+' 格',w-90,h-23);
      CA.plots.line(g,'#d9e8f2',[[w-90,h-17],[w-90,h-13],[w-90+len*p.z,h-13],[w-90+len*p.z,h-17]],1.3);
    }
  }
  CA.fieldSurface={draw,projection};
})(window.CA=window.CA||{});
