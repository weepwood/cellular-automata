(function(CA){
  'use strict';
  const {cos,sin,atan2,PI}=Math,{unpack}=CA.flock;
  const {line}=CA.plots;
  function circle(g,u,v,r,color){
    g.beginPath();g.arc(u,v,r,0,PI*2);g.strokeStyle=color;g.lineWidth=1.4;g.stroke();
  }
  function draw(canvas,box,s,side,v,f){
    const {g,w,h}=box,{t,config,spec}=s,fish=spec.fish;
    const time=t-(v.delay||0);
    const frames=s.frames[side],{x,y,a}=unpack(f.data);
    const p=canvas.projection=CA.orbit.scene(w,h,s,side,v,f);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    CA.panorama(canvas,box,p,reduced?0:time,fish);
    const {id}=v,selected=Number.isInteger(id)&&id<x.length;
    const event=(x,y,r,color)=>{
      const pts=[];
      for(let j=0;j<=56;j++){
        const u=2*PI*j/56;
        pts.push(p.screen(x+r*cos(u),y+r*sin(u)));
      }
      line(g,color,pts);
    };
    if(config.rock){
      event(250,150,32,'#f4aa4a');event(250,150,79,'#fff5cf98');
      line(g,'#ffe1ad',[p.screen(250,150,-65),p.screen(250,150,65)],2);
    }
    for(const e of config.events){
      const dt=t-e.at;
      if(dt<0||dt>18)continue;
      g.globalAlpha=1-dt/19;event(e.x,e.y,8+dt*5,'#fffcef');g.globalAlpha=1;
    }
    const info=selected?spec.inspect(f,s.params[side],config,t,id):null;
    if(info){
      for(const {j,d,dx,dy} of info.neighbors){
        if(!fish&&(Math.abs(x[j]-x[id])>68||Math.abs(y[j]-y[id])>68))continue;
        const ink=d<(fish?8:12)?'#ff907d':!fish||d<=s.params[side]?'#67cfff':'#96ffc8';
        line(g,ink+'99',[p.sites[id],p.screen(x[id]+dx,y[id]+dy,p.height(j))],1.4);
      }
    }
    const start=Math.max(0,t-40);
    const history=frames.slice(start,t+1).map(f=>unpack(f.data));
    const dense=Math.min(1,Math.sqrt(170/x.length));
    for(const j of p.order){
      const [u,b,d,scale]=p.sites[j];
      const size=(fish?1.17:1.08)*(1+.17*cos(j*7.61))*(id===j?1:dense);
      const radius=scale*size*16;
      if(u< -radius||u>w+radius||b< -radius||b>h+radius)continue;
      const alpha=Math.min(1,Math.max(.37,.91+d*.0015));
      g.globalAlpha=id===j?1:alpha;
      if(v.trails||id===j){
        const path=[p.sites[j]],limit=Math.max(start,t-(id===j?40:Math.round(dense*(fish?17:10))));
        for(let m=t-1;m>=limit;m--){
          const r=history[m-start],n=history[m-start+1];
          if(Math.abs(r.x[j]-n.x[j])+Math.abs(r.y[j]-n.y[j])>6)break;
          path.push(p.screen(r.x[j],r.y[j],p.height(j,m)));
        }
        line(g,id===j?'#fff':fish?'#bdfff956':'#fff4e451',path,id===j?2:1);
      }
      const turn=a[j]-(history.at(-2)?.a[j]??a[j]);
      const tilt=atan2(p.height(j,t+1)-p.height(j),fish?1.75:2.65);
      const bank=fish?sin(turn)*2:sin(turn)*.56;
      const phase=j*2.31+(reduced?0:time)*(fish?.39:.32);
      CA.animal(g,p,x[j],y[j],p.height(j),a[j],tilt,bank,size,phase,fish,j,radius>=14||id===j);
    }
    g.globalAlpha=1;
    if(info){
      const [u,b,,scale]=p.sites[id],r=Math.max(15,scale*13);
      circle(g,u,b,r,'#fffeec');circle(g,u,b,r+2,'#0f334763');
      const q=p.screen(x[id]+cos(info.heading)*30,y[id]+sin(info.heading)*30,p.height(id,t+1));
      const angle=atan2(q[1]-b,q[0]-u);
      const pt=(x,y)=>[u+x*cos(angle)-y*sin(angle),b+x*sin(angle)+y*cos(angle)];
      line(g,'#ffffff',[pt(r,0),pt(r+17,0),pt(r+12,4),pt(r+17,0),pt(r+12,-4)],1.8);
    }
    return info;
  }
  CA.flockVolume=draw;
})(window.CA=window.CA||{});
