/** 三维种子的坐标以几何中心为原点。缩略图与模拟使用完全相同的体素。 */
(function (CA) {
  'use strict';
  const seeds=[];
  function field(id,name,category,test) {
    // 目录只需名称。首次预览或落子时才生成该种子的坐标，后续共享同一份。
    let cells;
    seeds.push({id,name,category,get cells(){
      if(!cells){
        cells=[];
        for(let z=-10;z<=10;z++)for(let y=-10;y<=10;y++)for(let x=-10;x<=10;x++){
          if(test(x,y,z))cells.push([x,y,z]);
        }
        test=null;
      }
      return cells;
    }});
  }
  const {sin,cos,abs,hypot,PI}=Math;
  // 离散采样一条空间曲线，按到曲线的距离取管状外形。
  function tube(path,radius) {
    // 采样点半径球内的格子必在其包围盒中。沿用原距离判定及 z/y/x 输出顺序。
    let mask;
    const index=(x,y,z)=>x+10+21*(y+10+21*(z+10));
    const low=v=>Math.max(-10,Math.ceil(v-radius));
    const high=v=>Math.min(10,Math.floor(v+radius));
    return (x,y,z)=>{
      if(!mask){
        mask=new Uint8Array(21**3);
        for(let i=0;i<192;i++){
          const [a,b,c]=path(2*PI*i/192);
          const x1=high(a),y1=high(b),z1=high(c);
          for(let k=low(c);k<=z1;k++)for(let j=low(b);j<=y1;j++)for(let u=low(a);u<=x1;u++){
            if((u-a)**2+(j-b)**2+(k-c)**2<=radius**2)mask[index(u,j,k)]=1;
          }
        }
      }
      return mask[index(x,y,z)];
    };
  }
  field('trefoil','三叶结','曲线',tube(t=>[3*(sin(t)+2*sin(2*t)),3*(cos(t)-2*cos(2*t)),-4*sin(3*t)],1.35));
  field('helix','双螺旋','曲线',(x,y,z)=>
    abs(hypot(x,y)-5)<1.1 && abs(x*cos(z*.4)+y*sin(z*.4))<1.4);
  field('sphere','空心球','曲面',(x,y,z)=>abs(hypot(x,y,z)-8)<.5);
  field('torus','圆环体','曲面',(x,y,z)=>abs(hypot(hypot(x,y)-6,z)-2.5)<.55);
  field('saddle','双曲面','曲面',(x,y,z)=>abs(z-x*y/10)<.56);
  field('octa','八面体','晶格',(x,y,z)=>abs(x)+abs(y)+abs(z)===9);
  field('boxes','嵌套方框','晶格',(x,y,z)=>[4,9].some(r=>Math.max(abs(x),abs(y),abs(z))<=r &&
    [x,y,z].filter(v=>abs(v)===r).length>=2));
  field('cross','空间十字','晶格',(x,y,z)=>[x,y,z].filter(v=>abs(v)<=1).length>=2);
  field('wave','三向波','曲面',(x,y,z)=>abs(sin(x*.5)*cos(y*.5)+sin(y*.5)*cos(z*.5)+sin(z*.5)*cos(x*.5))<.14);
  field('rings','正交三环','曲线',(x,y,z)=>abs(hypot(x,y,z)-8)<.65 && (!x || !y || !z));
  field('cluster','八颗星','晶格',(x,y,z)=>hypot(abs(x)-5,abs(y)-5,abs(z)-5)<2.4);
  field('spiral','环形波','曲线',tube(t=>[7*cos(t),7*sin(t),4*sin(4*t)],1.25));

  function stamp(auto,seed) {
    const {width:w,height:h,depth:d}=auto;
    const x0=Math.floor(w/2),y0=Math.floor(h/2),z0=Math.floor(d/2);
    if (!seed.cells.every(([x,y,z])=>auto.grid.inBounds(x+x0,y+y0,z+z0))) {
      throw new RangeError('当前空间太小，请先新建边长至少 21 的三维棋盘。');
    }
    auto.reset();
    for (const [x,y,z] of seed.cells) auto.grid.set(x+x0,y+y0,z+z0,1);
  }
  CA.VolumeSeeds=seeds;
  CA.stampVolume=stamp;
})(window.CA = window.CA || {});
