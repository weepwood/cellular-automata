/** 三磁体平面近似。分区图和实时摆用完全相同的软化引力与对称分步积分。 */
(function(CA){
  'use strict';
  const sites=[[0,-1],[Math.sqrt(.75),.5],[-Math.sqrt(.75),.5]];
  const dt=1/80,drag=Math.exp(-.36*dt/2),radius=.24;
  function force(x,y,out){
    let ax=-.34*x,ay=-.34*y;
    for(let j=0;j<3;j++){
      const dx=sites[j][0]-x,dy=sites[j][1]-y,r2=dx*dx+dy*dy+radius*radius;
      const k=.8/(r2*Math.sqrt(r2));
      ax+=k*dx;ay+=k*dy;
    }
    out[0]=ax;out[1]=ay;
    return out;
  }
  function roll([x,y,u,v],steps,path){
    const a=force(x,y,[0,0]);
    for(let j=0;j<steps;j++){
      u=u*drag+a[0]*dt*.5;v=v*drag+a[1]*dt*.5;
      x+=u*dt;y+=v*dt;
      force(x,y,a);
      u=(u+a[0]*dt*.5)*drag;v=(v+a[1]*dt*.5)*drag;
      if(path)path.push([x,y]);
    }
    return [x,y,u,v];
  }
  function near(x,y){
    let id=0,d=Infinity;
    for(let j=0;j<3;j++){
      const r=Math.hypot(x-sites[j][0],y-sites[j][1]);
      if(r<d){d=r;id=j;}
    }
    return {id,d};
  }
  function landing([x,y,u,v]){
    const {d,id}=near(x,y);
    return d<.08&&Math.hypot(u,v)<.12?id:-1;
  }
  function release(x,y,offset){
    const q=[x+offset,y,0,0];
    return {q,prev:null,path:[q],release:q};
  }
  CA.chaos.register('magnet',{
    name:'磁力摆',title:'起点挪一点，会换个落点吗？',label:'水平偏移',
    min:-.5,max:.5,step:.01,a:0,b:.01,demo:200,metric:'距最近磁体',
    presets:[['左移',-.1],['原位',0],['微移',.01],['右移',.25]],
    labels:{rim:'边界',north:'左上',south:'右下'},
    layers:['摆迹','力场','落点图'],action:'放摆',hint:'点选静止释放的位置 · 两侧分别加上水平偏移',
    hints:['环形标记为起点 · 亮点为当前摆球','箭头指向静止时的合力方向','按静止释放 24 秒后的近似落点着色 · 灰点待定'],
    init(c,p){return release(...{rim:[1.26,-1.39],north:[-1.4,-1.1],south:[1.4,1.2]}[c.start],p);},
    next(f,p,c,t,i,events){
      const e=events.at(-1);
      if(e)f=release((e.x-200)/90,(e.y-200)/90,p);
      const path=[],q=roll(f.q,4,path);
      return {q,path,prev:f,release:f.release};
    },
    measure:f=>({value:near(...f.q).d,landing:landing(f.q)}),
    summary(f){
      const {id,d}=near(...f.q);
      return (landing(f.q)<0?'最近 ':'近停 ')+['Ⅰ','Ⅱ','Ⅲ'][id]+'　距离 '+d.toFixed(3)+'　速率 '+Math.hypot(f.q[2],f.q[3]).toFixed(2);
    },
    help:'三个固定磁体按等边三角形排列。平面近似包含中心回复力、速度阻尼和软化的点吸引力。每步 0.05 秒，连续四次分步积分。两侧只改变释放时的水平偏移。点「放摆」后在任意位置静止释放。落点图从各网格中心静止释放，模拟 24 秒，按最近的磁体着色。距离须小于 0.08 且速率小于 0.12，否则标灰。地图用实际坐标，环形标记包含所设偏移。边界为有限分辨率估计，近停不代表永久捕获。'
  });
  Object.assign(CA.chaos,{sites,force,roll,landing,near});
})(window.CA=window.CA||{});
