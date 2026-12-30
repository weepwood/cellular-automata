/** World positions are independent of the canvas. Disk bearings use the local Möbius chart. */
(function(M){
  'use strict';
  const {sin,cos,atan2,atanh,tanh,hypot,PI,min,max}=Math;
  const worlds=['forest','maze','city','loop'];
  const clamp=(x,r)=>min(r,max(-r,x));
  const wrap=a=>atan2(sin(a),cos(a));
  const bearing=([x,y])=>atan2(x,-y);
  const dist=p=>2*atanh(min(.99999999,hypot(...p)));
  const vector=(a,d)=>[sin(a)*d,-cos(a)*d];
  function limit(p,r){
    const n=hypot(...p);
    return n>r?p.map(x=>x*r/n):p;
  }
  function diskStep(p,a,d){
    return M.center(vector(a,tanh(d/2)),[-p[0],-p[1]]);
  }
  // Parallel transport is the rotation in the derivative of the change of chart.
  function turn([x,y],[u,v]){
    return 2*atan2(y*u-x*v,1-x*u-y*v);
  }
  function trail(scene,where){
    const points=[];
    function record(){
      const p=where(),last=points.at(-1);
      if(!last||hypot(last[0]-p[0],last[1]-p[1])>.003){
        points.push(p.slice());
        if(points.length>600)points.shift();
      }
    }
    scene.trail=points;scene.record=record;record();
    scene.clearTrail=()=>{points.length=0;record();};
  }
  function explore(key,s){
    if(!worlds.includes(key))return;
    if(key==='loop'){
      trail(s,()=>{
        const [x,y,z]=M.strip(s.angle,s.lane,s.v);
        return [x,.56*y-.8285*z];
      });
      return;
    }
    const forest=key==='forest',maze=key==='maze';
    const initial=()=>forest?[0,9]:s.graph.nodes[s.at];
    let p=initial(),edge=null,lane=0,start,flight;
    const aim=id=>bearing(M.center(s.graph.nodes[id],p));
    const ready=()=>s.adjacent().sort((a,b)=>Math.abs(wrap(aim(a)-r.yaw))-Math.abs(wrap(aim(b)-r.yaw)));
    function forward(){
      if(maze){
        if(edge)return aim(edge.id);
        if(s.infinite)return aim(s.goal);
        const list=s.adjacent(),out=list.filter(id=>id>s.at);
        return aim(out.length?out[0]:list[0]);
      }
      if(forest)return Math.abs(p[0])<.01&&p[1]>=0?0:bearing([-p[0],-p[1]]);
      return s.infinite?0:hypot(...p)<1e-5?0:aim(0);
    }
    function locate(next){
      if(!forest){r.yaw+=turn(p,next);next=s.locate(next)??next;}
      p=next;s.record();
    }
    function begin(id){
      if(!s.adjacent().includes(id))return;
      const from=s.graph.nodes[s.at],to=s.graph.nodes[id];
      edge={id,from,to,length:dist(M.center(to,from)),d:0};
    }
    function bridge(d){
      if(!edge)return;
      edge.d=max(0,min(edge.length,edge.d+d));
      locate(M.geodesic(edge.from,edge.to,edge.d/edge.length));
      if(edge.d>=edge.length)s.choose(edge.id,true);
      else if(!edge.d){edge=null;lane=0;}
    }
    function move(a,d){
      if(!d)return;
      if(forest){
        const delta=vector(a,d);
        locate(limit([p[0]+delta[0],p[1]+delta[1]],17));
      }else if(maze){
        if(!edge){
          const id=s.adjacent().sort((x,y)=>cos(aim(y)-a)-cos(aim(x)-a))[0];
          if(cos(aim(id)-a)<.28)return;
          begin(id);
        }
        bridge(d*cos(aim(edge.id)-a));
      }else{
        if(s.infinite){
          const angle=r.yaw+2*atan2(p[0],1+p[1]),straight=Math.abs(sin(a-r.yaw))<1e-13;
          locate(s.walkStep(a,d));
          if(Math.abs(sin(angle))<1e-13&&straight)
            r.yaw=Math.round(angle/PI)*PI-2*atan2(p[0],1+p[1]);
          return;
        }
        const border=tanh((.78*s.v+.36)/2);
        locate(limit(diskStep(p,a,d),border));
      }
    }
    const r={
      constrain(){
        if(!forest&&!maze&&!s.infinite){
          const q=limit(p,tanh((.78*s.v+.36)/2));
          if(q!==p)locate(q);
        }
      },
      key,yaw:0,pitch:forest?.095:maze?.015:.14,hits:[],
      get p(){return p;},get lane(){return lane;},get edge(){return edge;},
      get flying(){return !!flight;},
      get facing(){return maze?(edge?.id??ready()[0]):undefined;},
      get choices(){return maze?s.adjacent():[];},
      home(){p=s.position;edge=null;flight=null;this.face();},
      arrived(id){
        if(maze)this.stopped=true;
        const q=s.graph.nodes[id];
        if(hypot(q[0]-p[0],q[1]-p[1])>.003){
          const prev=p;
          for(let i=1;i<=24;i++){p=M.geodesic(prev,q,i/24);s.sample?.(p);s.record();}
        }
        s.sample?.(q);p=s.arrive?.(id)??q;edge=null;lane=0;flight=null;
        if(!s.infinite||maze)r.yaw=forward();
      },
      stand(q,a){if(forest){locate(q);this.yaw=a;}},
      heading(c,x,y,size){
        const at=(a,d)=>[x+sin(a+r.yaw)*size*d,y-cos(a+r.yaw)*size*d];
        M.line(c,[at(-2.48,.63),at(0,1.1),at(2.48,.63),[x,y]],'#062733',1.5,'#fff8dd');
      },
      face(){lane=0;this.yaw=forward();this.pitch=forest?.095:maze?.015:.14;},
      cancel(){flight=null;},
      through(id=this.facing,instant=false){
        if(!maze||!s.adjacent().includes(id))return;
        if(edge&&edge.id!==id){locate(edge.from);edge=null;lane=0;}
        if(!edge)begin(id);
        this.yaw=aim(id);
        if(instant)s.choose(id,true);
        else flight=true;
      },
      tick(dt){if(flight)bridge(dt*1.45);},
      travel(dt,keys){
        const delta=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
        const f=delta('w','s'),x=delta('d','a');
        this.yaw+=dt*1.56*delta('arrowright','arrowleft');
        this.pitch=clamp(this.pitch+dt*1.2*delta('arrowup','arrowdown'),1.12);
        if(!f&&!x)return;
        if(maze&&this.stopped)return;
        flight=null;
        const step=dt*(keys.has('shift')?2:1)*(forest?3.35:.62);
        if(maze){
          lane=clamp(lane+step*x,.067);
          if(f)move(this.yaw+(f<0?PI:0),step);
        }else move(this.yaw+atan2(x,f),step);
      },
      wheel(d){flight=null;move(this.yaw+(d>0?PI:0),Math.min(120,Math.abs(d))*(forest?.006:.0012));},
      pointer(kind,q){
        if(kind==='down')start=[this.yaw,this.pitch,0];
        if(!start)return;
        start[2]=max(start[2],hypot(q.dx,q.dy));
        if(kind==='move'&&start[2]>.013){
          this.yaw=start[0]-q.dx*1.09;this.pitch=clamp(start[1]+q.dy*.86,1.12);
        }
        if(kind==='up'){
          const hit=start[2]<.02&&this.hits.find(h=>hypot(h.x-q.x,h.y-q.y)<h.r);
          start=null;
          if(hit&&(!edge||edge.id===hit.id)){
            if(maze)this.through(hit.id,!s.motion);
            else if(!forest)s.choose(hit.id,true);
          }
        }
      },
      paint(view){
        this.hits=[];
        const h=M.horizon(view,s,this);
        const reading=forest?M.grove(h,s,this):M.spires(h,s,this);
        if(!view.preview)h.map(s,this);
        return reading;
      }
    };
    s.roam=r;s.walk=true;r.face();
    if(!s.infinite)trail(s,()=>forest?p.map(x=>x/17):p);
  }
  Object.assign(M,{worlds,explore,dist,bearing,diskStep,turn,vector2:vector});
})(window.MV);
