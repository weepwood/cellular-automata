(function(CA){
  'use strict';
  const {PI,cos,sin,hypot}=Math;
  const {bead,ring,dot,glow,arrow,track,ribbon,read,palettes}=CA.chaosArt;
  const {near,sites,roll,force,landing,velocity}=CA.chaos;
  const tones=['#f69369','#58e9cc','#a689ff'],labels=['Ⅰ','Ⅱ','Ⅲ'];
  const names=['灰区',...labels];
  const extent=128;
  let basins,row=0;
  // 两侧按实际静止释放坐标共用同一张图。分行计算，离屏导出时补齐。
  function build(budget){
    if(!basins){
      basins=document.createElement('canvas');basins.width=basins.height=extent;
    }
    if(row>=extent)return true;
    const g=basins.getContext('2d'),end=performance.now()+budget;
    const pos=i=>((i+.5)/extent-.5)*400/90;
    do{
      for(let x=0;x<extent;x++){
        const id=landing(roll([pos(x),pos(row),0,0],24*80));
        g.fillStyle=tones[id]||'#637187';g.fillRect(x,row,1,1);
      }
      row++;
    }while(row<extent&&performance.now()<end);
    return row===extent;
  }
  function magnet(canvas,{g,w,h},s,f,i,v,p){
    const proj=([x,y])=>p.screen(200+90*x,200+90*y);
    const r=90*p.z;
    if(v.layer===2){
      if(v.exporting||!basins)build(v.exporting?Infinity:0);
      g.save();g.globalAlpha=.41;g.imageSmoothingEnabled=false;
      g.drawImage(basins,...p.screen(0,0),400*p.z,400*p.z);g.restore();
    }
    const mag=sites.map(proj);
    for(const [j,[x,y]] of mag.entries()){
      glow(g,x,y,r*.96,tones[j],.32);
      for(let m=1;m<=9;m++)ring(g,x,y,r*(.1+.011*m*m),tones[j]+(m<6?'40':'22'),.8);
    }
    if(v.layer===1){
      g.beginPath();
      for(let y=-2;y<=2;y+=.18)for(let x=-2;x<=2;x+=.18){
        const [u,z]=force(x,y,[0,0]);
        arrow(g,...proj([x,y]),u,z,r*(.046+.019*Math.min(4,hypot(u,z))));
      }
      g.strokeStyle='#c9d6ed96';g.lineWidth=1.1;g.stroke();
    }
    for(const [j,[x,y]] of mag.entries()){
      const color=tones[j],d=Math.min(26,Math.max(4,10*Math.sqrt(p.z)));
      dot(g,x,y,d*1.28,'#081323');ring(g,x,y,d*1.28,color,1.4);
      dot(g,x,y,d,color);ring(g,x,y,d*.58,'#ffffffbb');
      if(w>300){
        g.textAlign='center';g.font='bold 13px sans-serif';g.fillStyle=color;g.fillText(labels[j],x,y+d*1.6+14);
      }
    }
    const points=track(f,650,proj);
    ribbon(g,points,i,p.z/1.6);
    ring(g,...proj(f.release),6,'#fff');
    bead(g,...proj(f.q),Math.max(3,6*Math.sqrt(p.z)),'#fffbd6');
    if(v.pick){
      const [u,b]=v.pick,x=(u-200)/90,y=(b-200)/90;
      ring(g,...p.screen(u,b),6,'#fff');
      const target=names[1+landing(roll([x,y,0,0],24*80))];
      p.readout='静放 24 s → '+target+'　合力 '+hypot(...force(x,y,[0,0])).toFixed(2)+'　最近 '+labels[near(x,y).id];
    }
    if(w>=330&&h>=280&&v.layer!==2){
      g.fillStyle='#a4b4c9';g.font='11px ui-monospace,monospace';g.textAlign='right';
      g.fillText('x₀ '+f.release[0].toFixed(2)+'  y₀ '+f.release[1].toFixed(2),w-16,h-20);
    }
  }
  function flow(canvas,{g,w,h},s,f,i,v,p){
    const screen=(x,y)=>p.screen(400*x,400*(1-y));
    const [x0,y0]=screen(0,1),d=400*p.z;
    const inside=w>320&&h>280;
    g.save();g.beginPath();g.rect(x0,y0,d,d);g.clip();
    const tint=v.layer===1,vector=v.layer===2;
    const colors=tint?['#46e7e4','#ffaf57']:['#42cadf','#86f8c0','#ffe7a0'];
    g.fillStyle='#061729';g.fillRect(x0,y0,d,d);
    const a=f.a,vel=[0,0];
    // 解 f(x)=1 得出瞬时分界，虚线始终指示统计用的固定中线。
    const split=.5+a/(1+Math.sqrt(1+4*a*a));
    for(const x of [split/2,(1+split)/2])glow(g,...screen(x,.5),d*.42,'#14698c',.63);
    const n=vector?21:29;
    g.beginPath();
    for(let k=0;k<n;k++)for(let j=0;j<n;j++){
      const x=(j+.5)/n,y=(k+.5)/n;
      velocity(x,y,a,vel);
      const [u,b]=vel;
      if(vector)arrow(g,...screen(x,y),u,-b,d*(.008+.05*Math.min(.55,hypot(u,b))));
      else{
        const [px,py]=screen(x,y);
        g.moveTo(px,py);g.lineTo(px+.6,py);
      }
    }
    g.lineWidth=1.1;g.strokeStyle=vector?'#c1ecfd77':'#b7e8ff33';g.stroke();
    g.setLineDash([3,6]);CA.plots.line(g,'#afc5ec52',[screen(.5,0),screen(.5,1)],1);g.setLineDash([]);
    if(vector)CA.plots.line(g,'#ffcf8388',[screen(split,0),screen(split,1)],1);
    const groups=colors.map(()=>new Path2D()),particles=colors.map(()=>new Path2D());
    const {pos,trail,source}=f,r=Math.min(3,Math.max(.64,p.z*.88));
    let probe=-1,dist=Infinity;
    const probeAt=v.pick?p.screen(...v.pick):null;
    for(let j=0;j<pos.length;j+=2){
      const x=x0+d*pos[j],y=y0+d*(1-pos[j+1]);
      if(probeAt){
        const l=(x-probeAt[0])**2+(y-probeAt[1])**2;
        if(l<dist){dist=l;probe=j;}
      }
      const k=tint?Number(source[j]>=.5):(j/2)%3;
      const dots=particles[k];
      dots.moveTo(x+r,y);dots.arc(x,y,r,0,2*PI);
      const line=groups[k];line.moveTo(x,y);
      for(let m=0;m<trail.length;m++)line.lineTo(x0+d*trail[m][j],y0+d*(1-trail[m][j+1]));
    }
    g.globalCompositeOperation='lighter';
    for(const [k,path] of groups.entries()){
      g.strokeStyle=g.fillStyle=colors[k];
      g.lineWidth=r*3.6;g.globalAlpha=.045;g.stroke(path);
      g.lineWidth=r*.72;g.globalAlpha=vector?.13:.4;g.stroke(path);
      g.globalAlpha=.93;g.fill(particles[k]);
    }
    g.restore();
    g.strokeStyle='#79e2ec41';g.strokeRect(x0,y0,d,d);
    if(probe>=0){
      const j=probe,x=pos[j],y=pos[j+1];
      ring(g,...screen(x,y),6,'white',1.5);
      const [u,b]=velocity(x,y,a,vel);
      p.readout='#'+(j/2+1)+'　'+(source[j]<.5?'左':'右')+' → '+(x<.5?'左':'右')+'　速率 '+hypot(u,b).toFixed(3);
    }
    if(inside&&tint){
      g.font='11px sans-serif';g.textAlign='right';g.fillStyle=colors[0];g.fillText('左源',w-67,h-18);
      g.fillStyle=colors[1];g.fillText('右源',w-20,h-18);
    }
  }
  Object.assign(CA.chaosArt,{flow,magnet,build,progress:()=>row/extent});
})(window.CA=window.CA||{});
