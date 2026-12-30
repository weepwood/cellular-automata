(function(M){
  'use strict';
  const {sin,cos,PI,hypot}=Math;
  const {tau,range,line,circle,point,glow,dial,mint,ice,gold}=M;
  const vertices=range(16,i=>range(4,k=>i&(1<<k)?1:-1));
  const edges=vertices.flatMap((_,i)=>range(4,k=>[i,i^(1<<k),k]).filter(([a,b])=>a<b));
  function rotate(p,i,j,a){
    const u=p[i],v=p[j];
    p[i]=u*cos(a)-v*sin(a);p[j]=v*cos(a)+u*sin(a);
  }
  M.makers.cube=()=>{
    let axis=0,angle=.56,tilt=.36,start,selected=-1,hits=[];
    function projectCube(v){
      return vertices.map(vertex=>{
        const p=vertex.slice();
        rotate(p,axis,3,angle);rotate(p,0,2,.64+angle*.23);rotate(p,1,2,tilt);
        const f=v/(v-p[3]);
        return [p[0]*f,p[1]*f,p[2]*f];
      });
    }
    return {
      light:'#242d55',
      ink(){
        const pts=projectCube(this.v),scale=.88/Math.max(...pts.map(p=>hypot(p[0],p[1])));
        const points=range(16,i=>pts[(i^(i>>1))^Math.max(0,selected)].slice(0,2).map(n=>n*scale));
        return {kind:'cube',points};
      },
      advance(dt){angle+=dt*.31;},
      action(){axis=(axis+1)%3;},
      pointer(kind,p){
        if(kind==='down')start=[angle,tilt];
        if(kind==='move'){angle=start[0]+p.dx*2;tilt=start[1]-p.dy*2;}
        if(kind==='up'&&hypot(p.dx,p.dy)<.04){
          const closest=hits.map(([x,y],i)=>[hypot(x-p.x,y-p.y),i]).sort((a,b)=>a[0]-b[0])[0];
          selected=closest&&closest[0]<.095&&closest[1]!==selected?closest[1]:-1;
        }
      },
      paint({c,x,y,r}){
        dial(c,x,y,r,80);
        for(let i=0;i<3;i++){
          c.beginPath();c.ellipse(x,y,r,r*.36,PI*i/3,0,tau);c.strokeStyle='#93caff22';c.stroke();
        }
        const pts=projectCube(this.v);
        const scale=r*.88/Math.max(...pts.map(p=>hypot(p[0],p[1])));
        const screen=pts.map(([u,v])=>[x+scale*u,y+scale*v]);
        hits=screen.map(([u,v])=>[(u-x)/r,(v-y)/r]);
        for(const [a,b,k] of edges){
          c.globalAlpha=selected<0||a===selected||b===selected?1:.17;
          const col=a<8?mint:gold;
          if(k===3)c.setLineDash([6,6]);
          else line(c,[screen[a],screen[b]],col+'21',10);
          line(c,[screen[a],screen[b]],k===3?ice+'bd':col,k===3?1.5:2.3);
          c.setLineDash([]);
        }
        c.globalAlpha=1;
        screen.forEach(([u,v],i)=>point(c,u,v,4.5,i<8?mint:gold));
        if(selected>=0){
          circle(c,...screen[selected],12+sin(this.t*3),null,'#fff',1.7);
          for(let i=0;i<4;i++)circle(c,...screen[selected^(1<<i)],8,null,mint);
          return '顶点 '+(selected+1)+'  ·  4 个近邻  ·  点击空白取消';
        }
        return ['XW','YW','ZW'][axis]+' 平面  ·  16 顶点  ·  32 条棱';
      }
    };
  };

  // A continuous chain of cubes takes 3 equal-length runs along orthogonal axes.
  // From the isometric viewpoint the displacement (n,n,n) vanishes on screen.
  function project(u,v,w,angle){
    const x=(u+w)*.5-v,y=(u-w)*Math.sqrt(3)/2,z=(u+v+w)/Math.SQRT2;
    return [x*cos(angle)+z*sin(angle),y];
  }
  M.makers.stairs=()=>{
    let start;
    return {
      light:'#203346',
      action(){this.v=0;},
      pointer(kind,p){
        if(kind==='down')start=this.v;
        if(kind==='move')this.v=Math.round(Math.max(-40,Math.min(40,start+40*p.dx)));
      },
      paint({c,x,y,r}){
        const n=8,s=r*.174,a=this.v*PI/180;
        dial(c,x,y,r);
        const screen=p=>{
          const [u,v]=project(...p,a);
          return [x+(u-n*1.5/Math.SQRT2*sin(a))*s,y+(v-n*Math.sqrt(3)/6)*s];
        };
        const chain=[[0,0,0]];
        for(const [axis,count] of [[1,n/2],[2,n],[0,n],[1,n/2]]){
          for(let i=0;i<count;i++){
            const p=chain.at(-1).slice();p[axis]++;chain.push(p);
          }
        }
        const A=screen(chain[0]),B=screen(chain.at(-1));
        // Origin is the middle of the bottom beam.
        c.save();c.translate(0,n*Math.sqrt(3)/3*s);
        for(let i=-7;i<=7;i++){
          const u=i*s;
          line(c,[[x+u-r*.56,y-r*1.45],[x+u+r*.56,y+r*.35]],'#a8e4fd12');
          line(c,[[x+u+r*.56,y-r*1.45],[x+u-r*.56,y+r*.35]],'#a8e4fd12');
        }
        chain.forEach((p,i)=>{
          const pts=range(8,k=>screen(p.map((v,j)=>v+(k&(1<<j)?.49:-.49))));
          const faces=[[1,3,7,5],[2,6,7,3],[4,5,7,6]];
          faces.forEach((face,k)=>{
            if(this.v===0&&k===1&&i===chain.length-1)return;
            const f=face.map(j=>pts[j]);
            if(k===1&&cos(a)/Math.SQRT2+sin(a)<0)f.splice(0,4,...face.map(j=>pts[j-2]));
            line(c,f,'#a3eadcc9',1,['#256769','#378f96','#a2dfc8'][k]);
          });
          if(i%4===0)circle(c,...pts[7],1.9,'#f3ffdb');
        });
        c.setLineDash([4,6]);line(c,[A,B],gold,1.6);c.setLineDash([]);
        for(const p of [A,B]){
          point(c,...p,5,gold);circle(c,...p,10+sin(this.t*2),null,gold);
        }
        const travel=(this.t*3)%(chain.length-1),i=Math.floor(travel);
        const p=screen(chain[i].map((q,j)=>q+(chain[i+1][j]-q)*(travel-i)));
        glow(c,...p,24,'#ffffff88');circle(c,...p,3,'#fff');
        c.restore();
        return this.v===0?'端点重合  ·  深度差依然存在':'水平缺口 '+Math.abs((B[0]-A[0])/s).toFixed(2)+' 个投影单位';
      }
    };
  };
  Object.assign(M,{project,vertices,edges});
})(window.MV);
