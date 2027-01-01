/** 双曲城市的上半平面坐标。数学坐标 y 向上，逆时针为正，所有角度内部用弧度。 */
(function(M){
  'use strict';
  const {PI,hypot,atan2,asinh,sinh,tanh,atan,sqrt,abs}=Math;
  const degrees=a=>a*180/PI;
  function angleText(a,signed=false){
    const value=Number(degrees(a).toFixed(2));
    return (signed&&value>0?'+':'')+value.toFixed(2)+'°';
  }
  const defaults={shape:'triangle',flat:false,reverse:false,size:1,height:1,x:0};
  const bounds={maxX:.8,minHeight:.5,maxHeight:2};
  const presets={default:{},reverse:{reverse:true},counter:{flat:true},square:{shape:'square'},
    high:{height:2},back:{shape:'back'}};
  const preset=key=>({...defaults,...(Object.hasOwn(presets,key)?presets[key]:{})});
  function vertices({shape,size:s,height:y,x,reverse}){
    const a=[x-s,y],b=[x+s,y];
    const points=shape==='back'?[a,b]:shape==='square'?[a,b,[x+s,y+2*s],[x-s,y+2*s]]:[a,b,[x,y+2*s]];
    // 反向时仍从同一个 A 点出发，字母始终对应同一个位置。
    if(reverse)points.splice(1,points.length-1,...points.slice(1).reverse());
    return points;
  }
  const length=(a,b,flat)=>{
    const chord=hypot(b[0]-a[0],b[1]-a[1]);
    return flat?chord:2*asinh(chord/(2*sqrt(a[1]*b[1])));
  };
  // 等双曲弧长插值。双曲面模型上的 sinh 权重投回上半平面，竖边也无需特判圆心。
  function along({a,b,len,flat},t){
    if(t<=0)return a;
    if(t>=1)return b;
    if(flat)return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    const u=sinh((1-t)*len)/a[1],v=sinh(t*len)/b[1];
    return [(u*a[0]+v*b[0])/(u+v),sinh(len)/(u+v)];
  }
  // 在正交单位标架 (y∂x, y∂y) 中，沿正交于边界的圆弧积分 dθ = −dx/y。
  // 切向自身平行，箭头和切向一起旋转。顶点只换行进方向，不给箭头额外加角。
  const rotation=(a,b,flat)=>flat?0:-2*atan2(b[0]-a[0],a[1]+b[1]);
  // 用圆的半径求出发切向。共形坐标中的两条切线夹角就是内角。
  function tangent([x,y],[u,v],flat){
    const dx=u-x,dy=v-y;
    return flat?[dx,dy]:[2*y*dx,dx*dx+dy*(y+v)];
  }
  function interior(a,b,c,flat){
    const [x,y]=tangent(b,a,flat),[u,v]=tangent(b,c,flat);
    return atan2(abs(x*v-y*u),x*u+y*v);
  }
  // 面积独立由三边计算，双曲情形用 L'Huilier 公式，凸多边形从 A 作扇形剖分。
  function triangleArea(a,b,c,flat){
    if(flat)return abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;
    const sides=[length(a,b),length(b,c),length(c,a)],s=(sides[0]+sides[1]+sides[2])/2;
    const product=sides.reduce((v,l)=>v*tanh((s-l)/2),tanh(s/2));
    return 4*atan(sqrt(Math.max(0,product)));
  }
  // points 不重复首点。两个点表示沿同一条测地线折返。
  function trace(points,flat=false){
    const n=points.length;
    if(n<2||points.some(([x,y])=>!Number.isFinite(x)||!Number.isFinite(y)||y<=0))
      throw Error('路径需要上半平面内至少两个点');
    let total=0,turn=0,area=0;
    const edges=points.map((a,i)=>{
      const b=points[(i+1)%n],len=length(a,b,flat);
      if(!(len>0))throw Error('相邻顶点不能重合');
      const edge={a,b,len,flat,start:total,angle:turn};
      turn+=rotation(a,b,flat);
      total+=len;
      if(i>0&&i<n-1)area+=triangleArea(points[0],a,b,flat);
      return edge;
    });
    const angles=n===2?[]:points.map((a,i)=>interior(points[(i+n-1)%n],a,points[(i+1)%n],flat));
    const sum=angles.reduce((s,a)=>s+a,0);
    const deficit=(n-2)*PI-sum;
    const defect=abs(deficit)<1e-13?0:deficit;
    for(const edge of edges)edge.stop=(edge.start+edge.len)/total;
    function at(fraction){
      const t=Math.max(0,Math.min(1,fraction));
      const index=edges.findIndex(e=>t<=e.stop);
      const edge=edges[index],f=t===edge.stop?1:(total*t-edge.start)/edge.len;
      const point=along(edge,f),angle=edge.angle+rotation(edge.a,point,flat);
      return {t,index,point,angle,f};
    }
    return {points,flat,edges,total,turn,area,angles,sum,defect,at};
  }
  const make=options=>trace(vertices(options),options.flat);
  M.transport={bounds,preset,vertices,make,trace,along,tangent,degrees,angleText};
})(window.MV);
