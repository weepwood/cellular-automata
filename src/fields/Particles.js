/** 三色粒子，矩阵按受力方、施力方索引。近距离排斥，远距离的响应不要求相互对称。 */
(function(CA){
  'use strict';
  const N=201,L=200,count=216,R=31,core=6.5;
  const labels={dust:'散点',cloud:'云团',bands:'三色带'};
  const colors=['青','金','粉'];
  const near=d=>d>100?d-L:d< -100?d+L:d;
  function nearest(pos,x,y){
    let id=0,best=Infinity;
    for(let j=0;j<count;j++){
      const d=near(pos[2*j]-x)**2+near(pos[2*j+1]-y)**2;
      if(d<best){best=d;id=j;}
    }
    return id;
  }
  function frame(pos,vel,trail){
    let speed=0,same=0,pairs=0;
    for(let i=0;i<count;i++){
      const x=pos[i*2],y=pos[i*2+1];
      speed+=Math.hypot(vel[2*i],vel[2*i+1]);
      for(let j=0;j<i;j++){
        const dx=near(pos[j*2]-x);
        if(Math.abs(dx)>13)continue;
        if(dx*dx+near(pos[j*2+1]-y)**2<=169){
          pairs++;if((j-i)%3===0)same++;
        }
      }
    }
    return {pos,vel,speed:speed/count,pairs,fraction:pairs?same/pairs:0,trail};
  }
  function init(c){
    let seed=c.seed;
    const rand=()=> (seed=CA.fieldRandom(seed))/4294967296;
    const pos=new Float64Array(count*2);
    for(let i=0;i<count;i++){
      const u=rand(),v=rand();
      if(c.start==='cloud'){
        pos[i*2]=100+Math.cos(u*Math.PI*2)*Math.sqrt(v)*62;
        pos[i*2+1]=100+Math.sin(u*Math.PI*2)*Math.sqrt(v)*62;
      }else{
        pos[i*2]=L*(c.start==='bands'?(i%3+u)/3:u);pos[i*2+1]=v*L;
      }
    }
    return frame(pos,new Float64Array(count*2),[]);
  }
  const matrix=p=>[[.65,p,-.38],[-.52,.42,.78],[.54,-.35,.46]];
  function force(d,m){
    if(d<core)return 2.8*(d/core-1);
    if(d>=R)return 0;
    return m*(1-Math.abs(2*(d-core)/(R-core)-1));
  }
  function next(f,p,c,t,side,events){
    const {pos}=f,M=matrix(p),v=f.vel.slice(),q=pos.slice();
    const acc=new Float64Array(v.length);
    for(let i=0;i<count;i++){
      const k=i*2,x=pos[k],y=pos[k+1];
      for(let j=0;j<i;j++){
        const l=2*j,dx=near(pos[l]-x);
        if(Math.abs(dx)>=R)continue;
        const dy=near(pos[l+1]-y),d2=dx*dx+dy*dy;
        if(d2>=R*R||!d2)continue;
        const d=Math.sqrt(d2),a=force(d,M[i%3][j%3])/d,b=force(d,M[j%3][i%3])/d;
        acc[k]+=dx*a;acc[k+1]+=dy*a;
        acc[l]-=dx*b;acc[l+1]-=dy*b;
      }
      for(const e of events){
        const dx=near(x-e.x),dy=near(y-e.y),d=Math.hypot(dx,dy);
        if(d<42&&d){
          const f=5*(1-d/42)/d;v[k]+=dx*f;v[k+1]+=dy*f;
        }
      }
    }
    for(let k=0;k<v.length;k+=2){
      const u=v[k]*.81+acc[k]*.24,w=v[k+1]*.81+acc[k+1]*.24;
      const factor=Math.min(1,3.4/(Math.hypot(u,w)||1));
      v[k]=u*factor;v[k+1]=w*factor;
      q[k]=(pos[k]+v[k]+L)%L;q[k+1]=(pos[k+1]+v[k+1]+L)%L;
    }
    return frame(q,v,[pos,...f.trail.slice(0,13)]);
  }
  CA.models.set('particles',{
    field:true,name:'粒子生命',title:'吸引与躲避，能形成追逐吗？',label:'青受金作用',
    size:N,span:222,demo:64,limit:480,min:-1,max:1,step:.01,a:-.85,b:.85,init,next,nearest,matrix,force,R,core,
    defaults:{a:-.85,seed:42,start:'dust',events:[]},
    starts:['dust','cloud','bands'],labels,
    presets:[['排斥',-.85],['中性',0],['弱吸引',.35],['追逐',.85]],
    layers:['光迹','邻域','速度'],action:'冲击',hint:'点击施加径向冲击 · 两侧同步',
    valid:(x,y)=>x>=0&&x<N&&y>=0&&y<N,
    validate:c=>CA.checkLab(typeof c.start==='string'&&Object.hasOwn(labels,c.start)),
    metric:'平均速率',measure:f=>({value:f.speed,fraction:f.fraction,pairs:f.pairs}),
    summary:f=>'均速 '+f.speed.toFixed(2)+'　同色近邻 '+(f.fraction*100).toFixed(1)+'%',
    probe(f,i){
      const j=nearest(f.pos,i%N,i/N|0);
      return colors[j%3]+' #'+(j+1)+'　速率 '+Math.hypot(f.vel[j*2],f.vel[j*2+1]).toFixed(2);
    },
    describe:c=>'216 粒 · '+labels[c.start],
    help:'每种颜色 72 粒，边界环绕。距离小于 6.5 时互斥，在 6.5 到 31 之间受颜色矩阵作用，之外不作用。只调青粒子对金粒子的响应，金粒子始终躲避青粒子。各行按受力方青、金、粉排列，列为来源，依次为 [0.65, 可调, −0.38]、[−0.52, 0.42, 0.78]、[0.54, −0.35, 0.46]。邻域中青线为吸引，红线为排斥。速度层越亮越快。同色近邻统计距离不超过 13 的粒子对。'
  });
})(window.CA=window.CA||{});
