/** 庞加莱圆盘上的道路。每次从原始坐标重新投影，往返不累积坐标误差。 */
(function(M){
  'use strict';
  const {sin,cos,atanh,tanh,hypot,PI,min,max}=Math;
  const {tau,range,line,circle,point,glow,dial,mint,ice,gold}=M;
  const origin=[0,0],polar=(r,a)=>[r*cos(a),r*sin(a)];
  const distance=([x,y],[u,v])=>hypot(x-u,y-v);
  function center([x,y],[u,v]){
    const a=1-u*x-v*y,b=v*x-u*y,d=a*a+b*b;
    return [((x-u)*a+(y-v)*b)/d,((y-v)*a-(x-u)*b)/d];
  }
  function geodesic(a,b,t){
    const w=center(b,a),r=hypot(...w);
    if(!r)return a;
    const f=tanh(t*atanh(r))/r;
    return center([w[0]*f,w[1]*f],[-a[0],-a[1]]);
  }
  function streets(layers,city){
    const nodes=[origin],edges=[];
    let first=0,prev=1;
    for(let j=1;j<=layers;j++){
      const start=nodes.length,n=city?6*2**(j-1):2**(j+1);
      const radius=city?tanh(.39*j):[0,.42,.73,.915][j];
      for(let i=0;i<n;i++){
        const id=nodes.length;
        nodes.push(polar(radius,(i+.5)*tau/n-PI/2));
        edges.push([first+Math.floor(i*prev/n),id]);
        if(city)edges.push([id,start+(i+1)%n]);
      }
      prev=n;first=start;
    }
    return {nodes,edges};
  }
  function disk(city){
    let at=0,graph=streets(city?5:3,city),route=[0],targets=[],originView=origin,from=origin,progress=1;
    function move(s,index,instant=false){
      at=index;from=originView;progress=s.motion&&!instant&&!s.walk?0:1;
      if(progress===1)originView=graph.nodes[at];
      s.roam?.arrived(at);
    }
    function adjacent(){
      const list=[];
      for(const [a,b] of graph.edges){
        if(at===a)list.push(b);
        if(at===b)list.push(a);
      }
      return list;
    }
    return {
      get graph(){return graph;},get at(){return at;},get route(){return route.slice();},
      get position(){return originView;},
      locate(p){originView=p;progress=1;},
      adjacent,
      choose(id,instant=false){
        if(!graph.nodes[id]||(!city&&!adjacent().includes(id)))return false;
        if(!city){if(route.at(-2)===id)route.pop();else route.push(id);}
        move(this,id,instant);return true;
      },
      light:city?'#143546':'#122f4e',
      advance(dt){
        if(progress<1){
          progress=min(1,progress+dt/.42);
          originView=geodesic(from,graph.nodes[at],progress*(2-progress));
        }
      },
      adjust(){
        if(city){graph=streets(this.v,true);if(at>=graph.nodes.length)move(this,0);}
      },
      action(){
        if(city)move(this,0);
        else{if(!this.roam?.edge&&route.length>1)route.pop();move(this,route.at(-1));}
      },
      pointer(kind,p){
        if(kind!=='down')return;
        const hit=targets.map(([x,y,id])=>[hypot(p.x-x,p.y-y),id]).sort((a,b)=>a[0]-b[0])[0];
        if(!hit||hit[0]>(city?.11:.17))return;
        this.choose(hit[1]);
      },
      paint({c,x,y,r,small}){
        const {nodes,edges}=graph,adj=adjacent(),goal=12+this.v;
        if(!this.motion&&progress<1){progress=1;originView=nodes[at];}
        const coords=nodes.map(z=>center(z,originView));
        const screen=([u,v])=>[x+u*r,y+v*r];
        const beat=sin(this.t*2);
        dial(c,x,y,r,120);circle(c,x,y,r,'#09223780','#88fce390',1.5);
        c.save();c.beginPath();c.arc(x,y,r,0,tau);c.clip();
        for(let i=1;i<6;i++)circle(c,x,y,r*tanh(.42*i),null,'#7ec5fe20');
        for(let i=0;i<16;i++)line(c,[[x,y],screen(polar(1,tau*i/16))],'#7ec5fe18');
        if(city){
          glow(c,x,y,r*.66,'#76f5c528');
        }else{
          // The dim arches are walls. Only the radial tree edges are corridors.
          for(const [start,n] of [[1,4],[5,8],[13,16]]){
            for(let k=0;k<n;k++){
              const a=coords[start+k],b=coords[start+(k+1)%n];
              line(c,range(29,i=>screen(geodesic(a,b,.05+i*.9/28))),'#50879578',r*.016);
            }
          }
        }
        for(const [a,b] of edges){
          const path=range(city?9:33,i=>screen(geodesic(coords[a],coords[b],i/(city?8:32))));
          const active=!city&&(a===at||b===at),used=!city&&route.includes(a)&&route.includes(b);
          line(c,path,city?'#65cbb649':'#040e1c',city?1:11);
          line(c,path,used?gold:active?mint:city?'#5eadaf98':'#49809a',city?.8:active?3:1.6);
          if(city&&a%9===0)point(c,...screen(geodesic(coords[a],coords[b],(this.t*.21+b*.07)%1)),1.4,gold);
          if(active)point(c,...screen(geodesic(coords[a],coords[b],(this.t*.29)%1)),2.4);
        }
        if(!small)targets=[];
        if(city){
          const towers=coords.map(([u,v],i)=>({u,v,i})).sort((a,b)=>a.v-b.v);
          for(const {u,v,i} of towers){
            const [X,Y]=screen([u,v]),s=max(.55,r*.052*(1-u*u-v*v));
            const height=s*(1.6+2.3*(.5+.5*sin(812*i))),col=i===0?gold:at===i?mint:i%3?ice:'#87d8c7';
            const roof=Y-height;
            line(c,[[X-s,Y],[X,Y+s*.5],[X,roof],[X-s,roof-s*.55]],col,.6,'#14354c');
            line(c,[[X,Y+s*.5],[X+s,Y],[X+s,roof-s*.55],[X,roof]],col,.65,'#205b65');
            line(c,[[X-s,roof-s*.55],[X,roof-s],[X+s,roof-s*.55],[X,roof]],col,.9,col+'aa');
            if(s>3){
              for(let j=1;j<height/(s*.47);j++)line(c,[[X+.2*s,Y-j*s*.4],[X+s*.76,Y-j*s*.4-s*.28]],col+'95');
              point(c,X,roof-s,max(1,s*(.13+.03*sin(i+this.t*2))),col);
            }
            if(at===i)circle(c,X,Y,1.5*s+beat*2,null,mint);
            if(!small)targets.push([u,v,i],[u,v-(height+s*.4)/r,i]);
          }
        }else{
          coords.forEach(([u,v],i)=>{
            const [X,Y]=screen([u,v]),target=i===goal,current=i===at,active=adj.includes(i);
            const col=target?gold:active||current?mint:'#77a7bc';
            const s=current?12:active?9:target?8:max(1.5,5*(1-u*u-v*v));
            if(active&&!small)targets.push([u,v,i]);
            if(active||current||target){
              glow(c,X,Y,4*s,col+'66');
              circle(c,X,Y,s*1.6+beat*2,'#071829',col,1.3);
            }
            if(target)line(c,[[X,Y-s],[X+s,Y],[X,Y+s],[X-s,Y]],gold,2,gold);
            else point(c,X,Y,s*.64,col);
            if(current&&!small){c.fillStyle='#fff';c.textAlign='center';c.font='13px system-ui';c.fillText(target?'已抵达':'你在这里',X,Y+43);}
          });
        }
        if(!small&&this.roam)this.roam.heading(c,x,y,17);
        c.restore();
        if(city)return nodes.length+' 座塔  ·  距原点 '+(2*atanh(hypot(...originView))).toFixed(2);
        const d=2*atanh(hypot(...coords[goal]));
        return at===goal&&progress===1?'抵达出口 '+this.v:'距出口 '+d.toFixed(2)+'  ·  可走 '+adj.length+' 个方向';
      }
    };
  }
  Object.assign(M,{center,geodesic,streets});
  M.makers.maze=()=>disk(false);M.makers.city=()=>disk(true);
})(window.MV);
