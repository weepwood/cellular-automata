/** 同一网格的参数曲面投影、展开图和边界巡线。投影坐标只参与绘制。 */
(function(CA){
  'use strict';
  const M=CA.mobius,{rows,steps}=M,{sin,cos,PI}=Math,tau=2*PI;
  const gold='#ffca73',chalk='#fff3cc',fresh='#ff99ac',rim='#b5ebff',ink='#aeff6a';

  // 只有切口内部的顶点才能分开，接缝另一端也要有刀痕。刀尖处两侧仍相接。
  function gap(f,x,y){
    const a=x===0?f.cutTo[M.seam(y,f.n)]===steps:f.cutTo[y]>=x;
    const b=x===steps?f.cutTo[M.seam(y,f.n)]>0:f.cutTo[y]>x;
    return a&&b?(f.closed ? .42 : .26):0;
  }

  function projection(w,h,f,flat,angle){
    const scale=Math.min(w/2.18,h/1.72);
    const height=Math.min(h*.68,w*.42),width=Math.min(w*.8,height*3.6);
    const c=cos(angle),s=sin(angle);
    function project([x,y,z]){
      const a=c*x-s*y,b=s*x+c*y;
      return [w/2+scale*a,h/2+scale*(.6*b-.8*z),.8*b+.6*z];
    }
    function point(x,y,lip=0){
      if(lip)y+=lip*gap(f,x,y);
      if(flat)return [w/2+width*(x/steps-.5),h/2+height*(y/rows-.5),0];
      return project(window.MV.strip(tau*x/steps,(y-rows/2)*.094,f.n));
    }
    // 中线法向随局部截面旋转。展开图以接缝处相同的参考系标注终点。
    function normal(x){
      const theta=tau*x/steps,a=f.n*theta/2;
      if(flat)return [0,-cos(a),sin(a)];
      const p=point(x,3);
      const q=project([(.76-.24*sin(a))*sin(theta),(.76-.24*sin(a))*cos(theta),.24*cos(a)]);
      return q.map((v,i)=>v-p[i]);
    }
    return {point,normal};
  }

  // 以边界自身弧段的格数为游标单位。折返的刀口沿相反方向走第二段。
  function tracePoint(edge,fraction){
    const length=p=>Math.abs(p.to-p.from);
    const total=edge.spans.reduce((sum,p)=>sum+length(p),0);
    let left=total*fraction;
    for(const p of edge.spans){
      if(left<=length(p))return {x:Math.round(p.from+Math.sign(p.to-p.from)*left),y:p.y,lip:p.lip};
      left-=length(p);
    }
  }

  function paint({g,w,h},f,side,{flat=false,angle=.34,edge=null,fraction=0,small=false,blind=false}={}){
    const {point,normal}=projection(w,h,f,flat,angle);
    const size=Math.max(.55,Math.min(w/360,h/250,1.65)),brush=f.mode==='paint';
    const {line,circle}=window.MV;
    const stroke=(a,b,color,d)=>line(g,[a,b],color,d*size);
    const tiles=[],track=edge?.spans||[];
    const stride=small?3:1;
    const hue=side?201:170;
    g.save();
    g.lineJoin=g.lineCap='round';
    // 在展开图分栏的同一位置取样。立体图按深度从远到近画，遮挡关系随视角改变。
    // 相邻格复用顶点，仅在剪开的位置投影刀口另一侧。
    function column(x){
      const top=[],bottom=[];
      for(let y=0;y<=rows;y++){
        top[y]=point(x,y,-1);
        bottom[y]=f.cutTo[y]?point(x,y,1):top[y];
      }
      return {top,bottom};
    }
    let left=column(0);
    for(let x=0;x<steps;x+=stride){
      const right=column(x+stride);
      for(let y=0;y<rows;y++){
        const pts=[left.bottom[y],right.bottom[y],right.top[y+1],left.top[y+1]];
        const depth=(pts[0][2]+pts[1][2]+pts[2][2]+pts[3][2])*.25;
        tiles.push({x,y,pts,depth});
      }
      left=right;
    }
    if(!flat)tiles.sort((a,b)=>a.depth-b.depth);
    for(const {x,y,pts,depth} of tiles){
      const part=f.labels[y],tone=part?30:hue;
      const light=Math.round(38+depth*14+y*1.55+(x%20<10?1:0));
      const color='hsl('+tone+' 55% '+light+'%)';
      line(g,pts,color,.68,color);
      if(x%10===0&&!small)stroke(pts[0],pts[3],'#cceaff4d',.7);
      if(x===0||flat&&x+stride===steps){
        const j=x===0?0:1;
        stroke(pts[j],pts[3-j],gold,flat?3:2.1);
      }
      for(const lip of [1,-1]){
        const level=lip===1?y:y+1;
        const a=lip===1?pts[0]:pts[3],b=lip===1?pts[1]:pts[2];
        const cut=x<f.cutTo[level];
        if(level===0||level===rows)stroke(a,b,rim,1.5);
        else if(cut)stroke(a,b,fresh,1.55);
        else if(brush&&level===3&&x<f.t){
          // 透过纸背的颜料用间断线表示。
          if(flat||normal(x)[2]>=0||x%4<2)stroke(a,b,ink,4);
        }else if(f.paths.some((p,i)=>p.y===level&&(!i||!blind&&f.paths[0].to===steps))){
          if(x%6<3)stroke(a,b,chalk,1.8);
        }else if(lip===1&&!small)stroke(a,b,'#bde3f538',.7);
        if(track.some(p=>p.y===level&&p.lip===lip&&x>=Math.min(p.from,p.to)&&x<Math.max(p.from,p.to)))
          stroke(a,b,ink,3.4);
      }
    }
    const dot=(p,r,color)=>circle(g,p[0],p[1],r*size,color,'#102733',1.4);
    if(!small&&flat){
      g.textAlign='center';g.textBaseline='middle';
      g.font='600 '+Math.max(11,Math.round(13*size))+'px system-ui,sans-serif';
      g.fillStyle=gold;
      for(let y=.5;y<rows;y++){
        const a=point(0,y),b=point(steps,y);
        g.fillText(String(y+.5),a[0]-13*size,a[1]);
        g.fillText(String(M.seam(y,f.n)+.5),b[0]+13*size,b[1]);
      }
    }
    function arrow([x,y],dx,dy,color){
      const q=[x+dx,y+dy],a=Math.atan2(dy,dx);
      const head=d=>[q[0]-8*size*cos(a+d),q[1]-8*size*sin(a+d)];
      stroke([x,y],q,color,2.5);line(g,[head(-.48),q,head(.48)],color,2.5*size);
    }
    if(edge){
      const p=tracePoint(edge,fraction);
      dot(point(p.x,p.y,p.lip),5.5,ink);
    }else if(brush){
      for(const x of [0,f.t]){
        const p=point(x,3),v=normal(x),color=x===f.t?ink:gold;
        const k=flat?Math.min(34*size,h*.22):1;
        if(Math.hypot(v[0],v[1])*k>6*size)arrow(p,k*v[0],k*v[1],color);
        dot(p,4,color);
      }
    }else if(!f.closed){
      const tip=f.paths.find(p=>p.to<steps);
      const p=point(tip.to,tip.y);
      dot(p,5,gold);
      if(!small){
        // 刀柄始终朝向刚走过的格子。
        const q=point(tip.to+1,tip.y);
        g.save();g.translate(p[0],p[1]);g.rotate(Math.atan2(q[1]-p[1],q[0]-p[0]));g.scale(size,size);
        for(const d of [-1,1]){
          line(g,[[-11,5*d],[8,-4*d]],'#162c39',4);
          line(g,[[-11,5*d],[8,-4*d]],chalk,1.8);
          circle(g,-13,6*d,4,'#162c39',gold,2);
        }
        g.restore();
      }
    }
    g.restore();
  }
  CA.mobiusPlot={paint,projection,tracePoint};
})(window.CA=window.CA||{});
