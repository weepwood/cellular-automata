(function(M){
  'use strict';
  const {line,circle,point,glow,dial,tau,range,gold,mint,ice}=M;
  const {sin,cos,hypot,PI}=Math;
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
      ink(){return {kind:'post',points:shortest(this.v-1,bridge).map(i=>nodes[i].slice())};},
      action(){bridge=[];this.t=0;},adjust(){this.t=0;},
      pointer(kind,p){
        if(kind!=='down')return;
        const i=nodes.findIndex(([u,v])=>hypot(u-p.x,v-p.y)<.116);
        if(i<0)return;this.t=0;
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
        const pos=track[n].map((v,k)=>v+(track[n+1][k]-v)*(t-n));
        point(c,...pos,5,gold);
        circle(c,...pos,8+sin(this.t*3),null,gold);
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
  Object.assign(M,{shortest,links,nodes});
  Object.assign(M.makers,{post});
})(window.MV);
