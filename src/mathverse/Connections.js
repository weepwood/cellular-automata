(function(M){
  'use strict';
  const {line,circle,point,glow,dial,tau,range,gold,mint,ice}=M;
  const {sin,cos,hypot,PI}=Math;
  function strip(theta,v,n,offset=0){
    const a=n*theta/2,d=.76+v*cos(a)+offset*sin(a);
    return [d*sin(theta),d*cos(theta),v*sin(a)+offset*cos(a)];
  }
  function loop(){
    let angle=0,start;
    return {
      light:'#1a3047',
      action(){angle+=tau;},
      advance(dt){angle+=dt*.38;},
      pointer(kind,p){
        if(kind==='down')start=angle;
        if(kind==='move')angle=start+p.dx*PI;
      },
      paint({c,x,y,r}){
        const proj=([u,v,z])=>[x+r*u,y+r*(.56*v-.8285*z)];
        const at=(t,v,d)=>proj(strip(t,v,this.v,d));
        dial(c,x,y,r);
        const tiles=[];
        for(let i=0;i<160;i++){
          const a=tau*i/160,b=tau*(i+1)/160;
          for(let j=-3;j<3;j++){
            const l=.075*j,h=l+.075;
            const [,v,z]=strip((a+b)/2,(h+l)/2,this.v);
            tiles.push({z:.83*v+.56*z,pts:[at(a,l),at(b,l),at(b,h),at(a,h)],i,j});
          }
        }
        tiles.sort((a,b)=>a.z-b.z);
        for(const t of tiles){
          const {pts,i,j,z}=t;
          const col=j<0?mint:ice;
          line(c,pts,'#81d8d64d',.65,'hsl('+(j<0?174:201)+' 55% '+(30+z*20)+'%)');
          if(j===-3||j===2)line(c,j===2?pts.slice(2):pts.slice(0,2),col,1.8);
          if(i%8===0)line(c,[pts[0],pts[3]],'#e4ecff66',1);
          if(j===0)line(c,pts.slice(0,2),'#c5fff1',1.2);
        }
        const p=at(angle,0),q=at(angle,0,.33);
        c.setLineDash([5,4]);line(c,[at(0,0),at(0,0,.33)],'#f1fbff',2);c.setLineDash([]);
        const dir=Math.atan2(q[1]-p[1],q[0]-p[0]);
        const head=d=>[q[0]-r*.045*cos(dir+d),q[1]-r*.045*sin(dir+d)];
        line(c,[p,q],gold,3);line(c,[head(.55),q,head(-.55)],gold,2.5);
        point(c,...p,7,gold);
        return (angle/tau).toFixed(2)+' 圈  ·  '+(this.v%2?'单侧曲面':'双侧曲面');
      }
    };
  }

  const links=[];
  const nodes=range(24,i=>{
    const k=i%4,j=(i-k)/4,a=tau*j/6-PI/2,b=a+PI+k*PI/2;
    links.push([i,k===3?i-3:i+1]);
    if(k===0)links.push([i,(i+4)%24]);
    return [.72*cos(a)+.184*cos(b),.72*sin(a)+.184*sin(b)];
  });
  function shortest(goal,bridge=[]){
    const paths=[[0]],seen=new Set([0]),edges=bridge.length===2?[...links,bridge]:links;
    for(const path of paths){
      const u=path.at(-1);
      if(u===goal)return path;
      for(const [a,b] of edges){
        if(a!==u&&b!==u)continue;
        const v=u===a?b:a;
        if(!seen.has(v)){seen.add(v);paths.push([...path,v]);}
      }
    }
  }
  function post(){
    let bridge=[];
    return {
      light:'#182944',
      action(){bridge=[];},
      beat(i){
        if(bridge.length<2)bridge=[1,12];
        do{bridge[i]=(bridge[i]+1)%24;}while(bridge[i]===bridge[1-i]);
      },
      pointer(kind,p){
        if(kind!=='down')return;
        const i=nodes.findIndex(([u,v])=>hypot(u-p.x,v-p.y)<.116);
        if(i<0)return;
        if(bridge.length===2)bridge=[];
        if(i===bridge[0])bridge=[];else bridge.push(i);
      },
      paint({c,x,y,r,small}){
        const to=this.v-1,baseline=shortest(to),path=shortest(to,bridge);
        const pts=nodes.map(([u,v])=>[x+r*u,y+r*v]);
        dial(c,x,y,r);
        for(let j=0;j<6;j++){
          const a=tau*j/6-PI/2;
          circle(c,x+.72*r*cos(a),y+.72*r*sin(a),.268*r,'#63aac60b','#98cdf739');
        }
        for(const [i,j] of links)line(c,[pts[i],pts[j]],'#70a7c796',1.8);
        const track=path.map(i=>pts[i]);
        line(c,track,gold+'34',10);line(c,track,gold,3);
        if(bridge.length===2){
          c.setLineDash([7,6]);line(c,bridge.map(i=>pts[i]),mint,4);c.setLineDash([]);
        }
        const t=(this.t*.95)%(track.length-1),n=Math.floor(t);
        point(c,...track[n].map((v,k)=>v+(track[n+1][k]-v)*(t-n)),5,gold);
        pts.forEach(([X,Y],i)=>{
          const col=i===0?mint:to===i?gold:'#d3edff';
          const s=r*.06;
          if(i===to||!i)glow(c,X,Y,s*2.2,col+'88');
          if(bridge.includes(i))circle(c,X,Y,s*1.32,null,mint,2);
          circle(c,X,Y,s,i===to||!i?col:'#0a1f33',col,1.4);
          c.textAlign='center';c.fillStyle=i===to||!i?'#06172b':col;
          c.font='600 '+Math.max(s*.7,small?6:11)+'px system-ui';
          c.fillText(String(i+1).padStart(2,'0'),X,Y+s*.25);
        });
        if(!small&&bridge.length<2){
          c.textAlign='center';c.fillStyle='#ecfff5';c.font='600 '+r*.072+'px system-ui';
          c.fillText('01   →   '+String(this.v).padStart(2,'0'),x,y-r*.052);
          c.fillStyle=mint;c.font='15px system-ui';
          c.fillText(bridge.length===1?'请选择另一位信使':'少传 '+(baseline.length-path.length)+' 次',x,y+r*.06);
        }
        return '原来 '+(baseline.length-1)+' 次  ·  现在 '+(path.length-1)+' 次  ·  少传 '+(baseline.length-path.length)+' 次';
      }
    };
  }
  Object.assign(M,{strip,shortest,links,nodes});
  Object.assign(M.makers,{post,loop});
})(window.MV);
