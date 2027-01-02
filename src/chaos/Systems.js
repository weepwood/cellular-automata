/** 固定步长，显示与积分分离。只把每步绘图所需的轨迹样本挂到不可变历史上。 */
(function(CA){
  'use strict';
  const {PI,sin,cos,hypot}=Math,rad=PI/180;
  const space={
    field:true,chaos:true,size:401,span:400,limit:1200,
    valid:(x,y)=>x>=0&&x<=400&&y>=0&&y<=400
  };
  function register(id,spec){
    const starts=Object.keys(spec.labels);
    CA.models.set(id,{...space,starts,
      defaults:{a:spec.a,seed:42,start:starts[0],events:[]},
      validate:c=>CA.checkLab(starts.includes(c.start)&&(spec.random||c.seed===42)),
      describe:c=>spec.labels[c.start],...spec});
  }
  // 只在采样边界复制状态，子步复用暂存向量，保持原有浮点运算顺序。
  function rk4(initial,h,fn,p,steps=1){
    const q=initial.slice(),mid1=q.slice(),mid2=q.slice(),end=q.slice();
    function add(tmp,v,t){
      for(let i=0;i<q.length;i++)tmp[i]=q[i]+t*v[i];
      return tmp;
    }
    let a,b,c,d;
    for(let j=0;j<steps;j++){
      a=fn(q,p,a);b=fn(add(mid1,a,h/2),p,b);
      c=fn(add(mid2,b,h/2),p,c);d=fn(add(end,c,h),p,d);
      for(let i=0;i<q.length;i++)q[i]+=h*(a[i]+2*b[i]+2*c[i]+d[i])/6;
    }
    return q;
  }
  // X、Z 平面每个单位对应 6 个取样格。Y 在重新投放时取 1。
  function lorenz(q,rho,out=[]){
    const x=q[0],y=q[1],z=q[2];
    out[0]=10*(y-x);out[1]=x*(rho-z)-y;out[2]=x*y-8*z/3;
    return out;
  }
  function pair(q){
    return {q,twin:[q[0]+.0001,q[1],q[2]],path:[q],shadow:[],prev:null,elapsed:0};
  }
  const distance=(a,b)=>hypot(...a.map((x,i)=>x-b[i]));
  const separation=f=>distance(f.q,f.twin);
  register('lorenz',{
    name:'洛伦兹吸引子',short:'洛伦兹',title:'两条近邻轨道何时分开？',label:'参数 ρ',
    min:4,max:40,step:.5,a:24,b:28,demo:340,metric:'近邻距离',
    presets:[['收敛',12],['螺旋',24],['经典',28],['强驱动',36]],
    labels:{near:'近原点',west:'左翼',east:'右翼'},
    layers:['立体轨道','双轨迹','俯视 XY'],action:'投放',hint:'点 XZ 平面投放 · 两条轨道的 x 初值相差 0.0001',
    hints:['拖动旋转 · Shift 拖移 · 滚轮缩放','彩色与白色轨迹的 x 初值相差 0.0001','从 Z 轴俯看 · 点击探测最近轨道'],
    init:c=>pair({near:[1,1,1],west:[-9,-10,21],east:[9,10,21]}[c.start]),
    next(f,p,c,t,i,events){
      const e=events.at(-1);
      if(e)f=pair([(e.x-200)/6,1,30-(e.y-200)/6]);
      let {q,twin}=f;
      const path=[],shadow=[];
      for(let j=0;j<10;j++){
        q=rk4(q,.005,lorenz,p,2);twin=rk4(twin,.005,lorenz,p,2);
        path.push(q);shadow.push(twin);
      }
      return {q,twin,path,shadow,prev:f,elapsed:f.elapsed+1};
    },
    measure:f=>({value:separation(f)}),
    summary:f=>'t '+(f.elapsed/10).toFixed(1)+'　近邻距 '+separation(f).toPrecision(3)+'　z '+f.q[2].toFixed(2),
    help:'洛伦兹方程 dx/dt = 10(y − x)，dy/dt = x(ρ − z) − y，dz/dt = xy − 8z/3。每步 0.1，四阶 Runge–Kutta 积分。每侧都计算相差 0.0001 的一对轨道。切到「双轨迹」比较白色近邻轨迹。立体轨道按运动速率着色，拖动旋转，100% 复位。投放切到正视，点选 XZ 起点，令 y = 1，清空当前尾迹。曲线为两轨道的三维距离。在「更多 → 读数溯源」查看首次越阈、半步长对照和有限时间李雅普诺夫指数估计。'
  });

  // 等质量、等长，角度均从竖直向下计。解 2×2 质量矩阵避免重复展开公式。
  function pendulum([a,b,u,v]){
    const k=cos(a-b),s=sin(a-b);
    const r=-2*9.81*sin(a)-s*v*v,l=-9.81*sin(b)+s*u*u;
    return [u,v,(r-k*l)/(2-k*k),(2*l-k*r)/(2-k*k)];
  }
  function energy([a,b,u,v]){
    return u*u+.5*v*v+u*v*cos(a-b)-9.81*(2*cos(a)+cos(b));
  }
  function joints([a,b]){
    return [sin(a),cos(a),sin(a)+sin(b),cos(a)+cos(b)];
  }
  function speed([a,b,u,v]){
    return hypot(cos(a)*u+cos(b)*v,sin(a)*u+sin(b)*v);
  }
  const secondAngle={fold:-10,down:0,high:90};
  register('pendulum',{
    name:'双摆',title:'初角微变，摆球会去哪？',label:'首摆初角 °',
    min:-180,max:180,step:.01,a:120,b:120.1,demo:320,metric:'末端速率',
    presets:[['25°',25],['120°',120],['120.1°',120.1],['175°',175]],
    labels:{fold:'次摆 −10°',down:'次摆 0°',high:'次摆 90°'},
    layers:['摆臂','轨迹叠合','频闪'],action:'推摆',hint:'点击目标位置，向该方向给末端一次切向冲量',
    hints:['点击取样 · 末端轨迹随时间由暗变亮','白线与空心圆为另一侧的同一时刻','每隔 0.4 秒保留一组摆臂的位置'],
    init(c,p){
      const q=[p*rad,secondAngle[c.start]*rad,0,0];
      return {q,path:[joints(q)],prev:null,base:energy(q)};
    },
    next(f,p,c,t,i,events){
      let q=f.q,base=f.base,kick=null;
      if(events.length){
        const {x,y}=events.at(-1),[a,b,u,v]=q,[,,X,Y]=joints(q);
        const dx=(x-200)/88-X,dy=(y-200)/88-Y;
        const impulse=(dx*cos(b)-dy*sin(b))/Math.max(.2,hypot(dx,dy));
        q=[a,b,u,Math.max(-10,Math.min(10,v+2*impulse))];base=energy(q);
        // 保存冲量之后、积分之前的状态。旧帧仍指向冲量前，零做功也要分段。
        kick=q;
      }
      const path=[];
      for(let j=0;j<4;j++){
        q=rk4(q,.0025,pendulum,undefined,4);
        path.push(joints(q));
      }
      return {q,base,path,prev:f,kick};
    },
    measure:f=>({value:speed(f.q),energy:energy(f.q)}),
    summary:f=>'末速 '+speed(f.q).toFixed(2)+' m/s　能量 '+energy(f.q).toFixed(3)+' J',
    help:'两根无质量杆各长 1 m，摆球各重 1 kg，重力加速度 9.81 m/s²，无阻尼。两个角都相对竖直向下测量。每步 0.04 秒，分 16 次四阶积分。切换到「轨迹叠合」查看另一侧的末端路径。点「推摆」再点目标，给次摆一次切向角速度增量。曲线为末端速率。「更多 → 读数溯源」可分开看推摆做功和积分漂移。'
  });
  CA.chaos={register,rk4,lorenz,distance,pendulum,joints,energy,secondAngle};
})(window.CA=window.CA||{});
