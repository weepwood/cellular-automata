/** A dyadic tiling of the upper half-plane. Only local offsets are ever converted to floats. */
(function(M){
  'use strict';
  const {min,max,hypot,cos,sin,atan2,SQRT2:H}=Math;
  const home={l:0,k:0n};
  const address=({l,k})=>l+':'+k;
  const shift=(k,d)=>k>>BigInt(d);
  // In the anchor's tile the observer starts at (.5, sqrt(2)).
  function offset(o,b){
    const d=b.l-o.l,z=2**d;
    const delta=d>0?Number(shift(b.k,-d)-o.k):Number(b.k-shift(o.k,d))*z;
    return [(delta+.5*z-.5)/H,z];
  }
  function cayley(x,y){
    const d=x*x+(1+y)**2;
    return [2*x/d,(1-x*x-y*y)/d];
  }
  function upper([u,v]){
    const d=u*u+(1+v)**2;
    return [2*u/d,(1-u*u-v*v)/d];
  }
  function tile(o,p){
    const [x,y]=upper(p),d=Math.floor(Math.log2(y*H)),z=2**d;
    const k=shift(o.k,d);
    const dx=(.5+x*H+(d>0?Number(o.k-shift(k,-d)):0))/z;
    return {l:o.l+d,k:k+BigInt(Math.floor(dx))};
  }
  function neighbors({l,k},city){
    const a=[{l:l+1,k:k>>1n},{l:l-1,k:k*2n},{l:l-1,k:k*2n+1n}];
    // The extra bridge at the seam joins the two halves of the binary forest.
    if(city||k===0n)a.push({l,k:k-1n});
    if(city||k===-1n)a.push({l,k:k+1n});
    return a;
  }
  function style({l,k}){
    if(!l&&!k)return 0;
    let n=Math.imul(l,1087)^Number(BigInt.asUintN(32,k^(k>>32n)));
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    return 1+((n^(n>>>16))>>>0)%65521;
  }
  function patch(o,city,depth){
    const nodes=[],tiles=[],edges=[],styles=[],lookup=new Map();
    const radius=1.8+.33*depth;
    function insert(b){
      const id=address(b);
      if(lookup.has(id))return lookup.get(id);
      const p=cayley(...offset(o,b));
      if(hypot(...p)>Math.tanh(radius/2))return -1;
      lookup.set(id,nodes.length);nodes.push(p);tiles.push(b);styles.push(style(b));
      return nodes.length-1;
    }
    insert(o);
    for(let i=0;i<tiles.length;i++){
      for(const b of neighbors(tiles[i],city)){
        const j=insert(b);
        if(j>i)edges.push([i,j]);
      }
    }
    return {tiles,nodes,edges,styles,lookup};
  }
  function infinite(city){
    const key=city?'city':'maze';
    let anchor=home,p=[0,0],graph,walked=0,turn=0,tail=[],steps=[],foot=[0,0];
    const history=[];
    function refresh(s){
      graph=patch(anchor,city,s.v);
      s.adj=graph.edges.filter(([a])=>a===0).map(([,b])=>b);
    }
    // Develop small geodesic displacements in a parallel frame for the drawing studio.
    function record(q){
      const delta=M.center(q,p),d=M.dist(delta);
      if(d>1e-9){
        const a=M.bearing(delta)-turn;
        foot=[foot[0]+d*sin(a),foot[1]-d*cos(a)];
        steps.push(foot);tail.push(q);walked+=d;
        if(steps.length>600)steps.shift();
        if(tail.length>240)tail.shift();
        turn+=M.turn(p,q);
      }
      p=q;
    }
    function change(s,b){
      const [x,y]=offset(anchor,b);
      const convert=q=>{
        const [u,v]=upper(q);
        return cayley((u-x)/y,v/y);
      };
      const q=convert(p);
      // Match the two conformal chart frames at the exact same physical point.
      const angle=2*(atan2(p[0],1+p[1])-atan2(q[0],1+q[1]));
      turn+=angle;s.roam.yaw+=angle;
      tail=tail.map(convert).filter(t=>hypot(...t)<.9998);
      p=q;anchor=b;refresh(s);
    }
    const s={
      infinite:true,walk:true,t:0,v:city?5:3,at:0,light:city?'#143546':'#122f4e',
      get graph(){return graph;},get anchor(){return anchor;},get position(){return p;},
      get tail(){return tail;},get trail(){
        const start=steps[0];
        const pts=steps.map(([x,y])=>[x-start[0],y-start[1]]);
        const scale=max(1,...pts.map(q=>hypot(...q)));
        return pts.map(q=>q.map(v=>v/scale));
      },
      get goal(){return city?-1:this.adj[1+((style(anchor)+1)%2)];},
      get back(){return graph.lookup.get(address(history.at(-1)||home));},
      get label(){
        const code=anchor.k.toString(36);
        return '层 '+anchor.l+' · 街 '+(code.length>7?'…'+code.slice(-6):code);
      },
      reading(){
        return (city?'无限城市':'无限迷宫')+'  ·  '+this.label+'  ·  '+(city?'里程 '+walked.toFixed(2):'归途 '+history.length+' 站');
      },
      adjacent(){return this.adj.slice();},
      sample:record,record(){},clearTrail(){steps=[foot];tail=[p];},
      walkStep(a,d){
        // The vertical geodesic is unstable under tiny angular roundoff.
        const angle=2*atan2(p[0],1+p[1]),heading=a+angle;
        if(Math.abs(sin(heading))>1e-13)return M.diskStep(p,a,d);
        const [x,y]=upper(p);
        return cayley(x,y*Math.exp(d*cos(heading)));
      },
      locate(q){
        record(q);
        if(city){
          const b=tile(anchor,p);
          if(b.l!==anchor.l||b.k!==anchor.k)change(this,b);
        }
        return p;
      },
      arrive(id){
        const b=graph.tiles[id];
        if(!city&&id){
          if(id===this.back&&history.length)history.pop();
          else history.push(anchor);
        }
        change(this,b);p=[0,0];
        return p;
      },
      choose(id){
        if(!graph.tiles[id]||(!city&&!this.adj.includes(id)))return false;
        this.roam.arrived(id);return true;
      },
      adjust(){refresh(this);},
      action(){
        if(city){
          anchor=home;p=[0,0];turn=0;foot=[0,0];walked=0;
          this.clearTrail();refresh(this);this.roam.home();
        }else if(this.roam.edge)this.roam.arrived(0);
        else if(history.length)this.choose(this.back);
      },
      pointer(kind,q){
        if(kind!=='down')return;
        const ids=city?graph.nodes.map((_,i)=>i):this.adj;
        const d=i=>{const [x,y]=M.center(graph.nodes[i],p);return hypot(x-q.x,y-q.y);};
        const id=ids.sort((a,b)=>d(a)-d(b))[0];
        if(d(id)<(city?.083:.14))this.choose(id);
      },
      paint({c,x,y,r}){
        const pos=([u,v])=>[x+u*r,y+v*r];
        const pts=graph.nodes.map(n=>M.center(n,p));
        M.dial(c,x,y,r);M.circle(c,x,y,r,'#061727','#81c4d299');
        for(let i=1;i<=5;i++)M.circle(c,x,y,r*Math.tanh(i*.35),null,'#a9dfef22');
        for(const [a,b] of graph.edges){
          const active=!city&&!a;
          const path=M.range(13,i=>pos(M.geodesic(pts[a],pts[b],i/12)));
          const col=active?(b===this.goal?M.gold:M.mint):city?'#68b9dd88':'#6998c390';
          M.line(c,path,col,active?4:city?1:2);
          if(active||city&&a%7===0)M.point(c,...pos(M.geodesic(pts[a],pts[b],(this.t*.36+b*.22)%1)),2,col.slice(0,7));
        }
        M.line(c,tail.map(q=>pos(M.center(q,p))),M.gold,2);
        pts.forEach((q,i)=>{
          const [X,Y]=pos(q),k=max(1,r*.033*(1-q[0]**2-q[1]**2));
          const color=!graph.styles[i]||i===this.goal?M.gold:this.adj.includes(i)?M.mint:M.ice;
          if(city){
            const h=k*(1.5+graph.styles[i]%4*.5);
            M.line(c,[[X-k,Y],[X-k,Y-h],[X,Y-h-k*.55],[X+k,Y-h],[X+k,Y],[X,Y+k*.48]],color,1,'#173249');
            M.line(c,[[X-k,Y-h],[X,Y-h+k*.48],[X,Y+k*.48]],color);
            M.line(c,[[X,Y-h+k*.48],[X+k,Y-h]],color);
          }else if(this.adj.includes(i)){
            M.circle(c,X,Y,15,'#0d2539',color,1.6);c.fillStyle=color;c.textAlign='center';c.font='bold 14px monospace';
            c.fillText('0'+i,X,Y+5);
          }else M.point(c,X,Y,k*.48,color);
        });
        this.roam.heading(c,x,y,17);return this.reading();
      }
    };
    refresh(s);s.clearTrail();M.explore(key,s);return s;
  }
  Object.assign(M,{infinite,tiles:{cayley,upper,offset,tile,neighbors,patch,address}});
})(window.MV);
