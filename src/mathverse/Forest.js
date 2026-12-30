(function(M){
  'use strict';
  const {sin,cos,PI,min,max}=Math;
  const {circle,glow,line,random,stars,mint,gold}=M;

  // The trunk and the two children of every node use the same shortening ratio.
  function tree(c,x,y,length,depth,angle,seed,time,near){
    const rand=random(seed),ink=['#3b8e91','#55babe','#89d6c3','#a8e4bd','#bbdfb3','#e4d7a6','#ffce89'];
    const paths=M.range(depth,()=>new Path2D()),leaves=M.range(5,()=>new Path2D());
    const scale=length/150;
    function branch(x,y,l,a,k){
      const b=a+sin(time*.65+k*.41+x*.004)*.012;
      const X=x+sin(b)*l,Y=y-cos(b)*l;
      paths[k].moveTo(x,y);
      paths[k].quadraticCurveTo(x+sin(a-.058)*l*.45,y-cos(a-.058)*l*.45,X,Y);
      if(k===depth-1){
        const p=leaves[Math.floor(rand()*5)];
        p.moveTo(X,Y);p.arc(X,Y,(.65+rand()*1.65)*scale,0,2*PI);
        if(near&&rand()<.036)glow(c,X,Y,13*scale,'#ffd4845c');
        return;
      }
      const tilt=(rand()-.5)*.47;
      branch(X,Y,l*.74,b-angle*(1+tilt),k+1);
      branch(X,Y,l*.74,b+angle*(1-tilt),k+1);
    }
    branch(x,y,length,0,0);
    paths.forEach((p,k)=>{
      c.lineWidth=max(.44,scale*11*.7**k);
      c.strokeStyle=near?ink[Math.floor(k*ink.length/depth)]:'#397e85';c.stroke(p);
      if(near&&k<6){
        c.strokeStyle='#ffefbeaa';c.lineWidth*=.2;c.stroke(p);
      }
    });
    if(near)leaves.forEach((p,i)=>{
      c.fillStyle=['#ffe4a6','#ffac59','#fff2c2','#ffce81','#e99a54'][i];c.fill(p);
    });
  }

  function landscape(c,w,h,x,y,angle,seed){
    const rand=random(130),g=c.createLinearGradient(0,0,0,h);
    for(const [pos,col] of [[0,'#040c1b'],[.37,'#0b324a'],[.72,'#33807e'],[.78,'#0d3747'],[1,'#04101b']])g.addColorStop(pos,col);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    glow(c,x,h*.48,h*.69,'#48c8bf73');
    stars(c,w,h,Math.round(w*h/1100),34);
    const radius=h*.31;
    for(const f of [1,1.024,.78])circle(c,x,h*.442,radius*f,null,'#e7d5a348',.8);
    for(let i=0;i<96;i++){
      const a=i*PI/48;
      const pt=r=>[x+cos(a)*radius*r,h*.442+sin(a)*radius*r];
      line(c,[pt(1.024),pt(i%8?1.032:1.06)],'#ffdf9866');
    }
    glow(c,x,h*.57,h*.33,'#d7e39347');
    for(let j=0;j<4;j++){
      const ridge=[];
      for(let i=0;i<=w+6;i+=6){
        const v=i/h,dist=Math.abs(i-x)/h;
        const signal=sin(v*13+j*5)*.049+cos(v*23+j)*.021+sin(v*65)*.008+rand()*.008;
        const yy=.67+j*.04-min(.32,dist*.37)*(1-j*.085)+signal;
        ridge.push([i,h*yy]);
      }
      line(c,[...ridge,[w,h],[0,h]],null,0,['#28626e','#144859','#0e3548','#082436'][j]);
      for(const [i,k] of ridge){
        const peak=h*(.01+rand()**2*.055);
        line(c,[[i-4,k+4],[i,k-peak],[i+4,k+4]],null,0,['#28626e','#144859','#0e3548','#082436'][j]);
      }
    }
    for(let i=0;i<24;i++){
      const side=i%2?1:-1,d=.26+rand()*.75,m=.25+rand()*.39;
      c.globalAlpha=.17+m*.3;
      tree(c,x+side*d*h,y+h*.038,h*.19*m,8,angle,seed+i*9,0,false);
    }
    c.globalAlpha=1;
    glow(c,x,y,h*.23,'#56edce77');
  }

  M.makers.forest=()=>{
    let seed=42,zoom=1,bg,key,trees,stamp;
    return {
      backdrop:true,get seed(){return seed;},setSeed(n){seed=n;},
      action(){seed=(seed+1709)%65536;},
      wheel(d){zoom=min(2.3,max(.72,zoom*Math.exp(-d*.001)));},
      pointer(kind,p){
        if(kind==='move')this.v=Math.round(min(48,max(12,this.start-p.dy*45)));
        if(kind==='down')this.start=this.v;
      },
      paint({c,w,h,scale,small}){
        const center=small?w/2:w*.579,base=h*.767,angle=this.v*PI/180;
        const size=min(h,w*1.02),t=this.t;
        const tag=[w,h,scale,this.v,seed].join();
        if(key!==tag){
          if(!bg||bg.width!==c.canvas.width||bg.height!==c.canvas.height){
            bg=document.createElement('canvas');bg.width=c.canvas.width;bg.height=c.canvas.height;
            trees=bg.cloneNode();
          }
          const b=bg.getContext('2d');b.setTransform(scale,0,0,scale,0,0);
          landscape(b,w,h,center,base,angle,seed);key=tag;
        }
        // Cache the slow-moving canopy separately from the fast water and fireflies.
        const frame=tag+'|'+zoom+'|'+Math.floor(t*18);
        if(stamp!==frame){
          const c=trees.getContext('2d');c.setTransform(scale,0,0,scale,0,0);
          c.lineCap=c.lineJoin='round';
          c.drawImage(bg,0,0,w,h);
          c.save();c.translate(center,base);c.scale(zoom,zoom);c.translate(-center,-base);
          tree(c,center,base,size*.192,small?10:13,angle,seed,t,true);
          for(const [d,f] of [[-.49,.48],[.53,.55],[-.69,.34],[.76,.38]]){
            c.globalAlpha=.78;
            tree(c,center+d*size,base+size*.039,size*.201*f,9,angle,seed+f*1e3,t+f*8,true);
          }
          c.restore();
          const rand=random(516),island=[];
          for(let i=0;i<=w+3;i+=3){
            const d=(i-center)/size;
            island.push([i,base+h*(.024-.046*Math.exp(-19*d*d)-.026*sin(d*5)**4-rand()*.012)]);
          }
          line(c,[...island,[w,h],[0,h]],null,0,'#061a24');
          stamp=frame;
        }
        c.drawImage(trees,0,0,w,h);
        const rand=random(273);
        const horizon=Math.floor(h*.791);
        const water=c.createLinearGradient(0,horizon,0,h);
        water.addColorStop(0,'#185161');water.addColorStop(1,'#04101d');
        c.fillStyle=water;c.fillRect(0,horizon,w,h-horizon);
        // Mirror scanlines above the shore, with a depth-dependent ripple.
        c.globalAlpha=.43;
        for(let j=0;j<h-horizon;j+=2){
          const dx=sin(j*.3+t*1.5)*j*.055+rand()*j*.09;
          c.drawImage(trees,0,(horizon-j*1.55-4)*scale,c.canvas.width,2*scale,dx,horizon+j,w,2);
        }
        c.globalAlpha=1;
        for(let i=0;i<520;i++){
          const a=rand(),xx=center+(rand()-.5)*w+sin(t+13*a)*8,yy=horizon+a*a*h*.21;
          line(c,[[xx,yy],[xx+rand()*w*.05,yy]],i%3?'#6ae8ed28':'#ffc37e38',.4+rand()*.8);
        }
        for(let i=0;i<145;i++){
          const xx=center+(rand()-.5)*size*1.5+sin(t*.8+i)*9;
          const yy=base-size*((rand()+t*.014)%1)*.64;
          const r=(1+sin(2*t+i))*.74+.18;
          glow(c,xx,yy,r*5,'#ffc75e77');circle(c,xx,yy,r,i%3?gold:mint);
        }
        return '主树 13 层  ·  '+Math.round(zoom*100)+'%  ·  种子 '+seed;
      }
    };
  };
})(window.MV);
