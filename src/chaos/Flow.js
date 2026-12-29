/** 非定常双涡。在 [0,1]² 上计算，水平坐标为标准双涡坐标的一半。 */
(function(CA){
  'use strict';
  const {sin,cos,PI}=Math,N=720,dt=.05,rate=PI*.1;
  const phase=t=>sin(PI*t/5);
  function velocity(x,y,a,out){
    const f=2*x+4*a*x*(x-1);
    out[0]=-.5*rate*sin(PI*f)*cos(PI*y);
    out[1]=rate*cos(PI*f)*sin(PI*y)*(1+a*(4*x-2));
    return out;
  }
  function init(c){
    let state=c.seed;
    const rand=()=>(state=CA.fieldRandom(state))/4294967296;
    const pos=new Float32Array(2*N);
    for(let i=0;i<N;i++){
      let x=(i%30+rand())/30,y=((i/30|0)+rand())/24;
      if(c.start==='stripe')x=.46+.08*x;
      if(c.start==='dots'){x=(i%2?.72:.22)+.06*x;y=.46+.08*y;}
      pos[i*2]=x;pos[i*2+1]=y;
    }
    return {pos,source:pos,trail:[],a:0,crossed:0,mean:0};
  }
  const clip=x=>Math.max(.00001,Math.min(.99999,x));
  function next(f,p,c,t,side,events){
    let from=f.pos,source=f.source,trail=f.trail;
    if(events.length){
      from=from.slice();source=source.slice();trail=[];
      for(const {x,y,at} of events){
        // 移动一束带固定编号的示踪粒子。投放前的尾迹不跨越跳变。
        for(let j=0;j<96;j++){
          const k=2*((at*97+j)%N),r=.065*Math.sqrt(j/96),b=j*2.399963;
          source[k]=from[k]=clip(x/400+r*cos(b));
          source[k+1]=from[k+1]=clip(1-y/400+r*sin(b));
        }
      }
    }
    const a=p*phase((t-1)*dt),b=p*phase((t-.5)*dt),d=p*phase(t*dt);
    const pos=new Float32Array(2*N),v=[0,0],w=[0,0];
    let crossed=0,sum=0;
    for(let j=0;j<2*N;j+=2){
      const x=from[j],y=from[j+1];
      velocity(x,y,a,v);
      velocity(x+dt*v[0]/2,y+dt*v[1]/2,b,w);
      pos[j]=clip(x+dt*w[0]);pos[j+1]=clip(y+dt*w[1]);
      sum+=Math.sqrt(w[0]*w[0]+w[1]*w[1]);
      if((source[j]<.5)!==(pos[j]<.5))crossed++;
    }
    return {pos,source,trail:[from,...trail.slice(0,19)],a:d,crossed,mean:sum/N};
  }
  CA.chaos.register('flow',{
    name:'流场粒子',span:400/.9,title:'两股涡流会交换粒子吗？',label:'摆幅 ε',random:true,
    min:0,max:.45,step:.01,a:0,b:.25,demo:280,limit:800,metric:'异侧比例',
    presets:[['定常',0],['微摆',.08],['双涡',.25],['强摆',.42]],
    labels:{even:'均布',stripe:'中线',dots:'双团'},
    layers:['尾迹','来源','矢量'],action:'注入',hint:'点击重新投放 96 个示踪粒子 · 总数保持不变',
    hints:['尾迹记录最近 20 步 · 亮端指向前进方向','青色从左出发，金色从右出发','箭头显示当前速度方向与相对大小'],
    init,next,measure:f=>({value:f.crossed/N,mean:f.mean}),
    summary:f=>'异侧 '+f.crossed+' / '+N+'　占比 '+(100*f.crossed/N).toFixed(1)+'%',
    help:'720 个被动示踪粒子随解析双涡流场运动，水平坐标压缩一半，周期为 10。每步 0.05，用中点法更新。摆幅 0 时中线隔开两涡。增加摆幅使分界来回移动。切到来源看哪些粒子已离开原来的半区。异侧比例按当前位置与各自最近投放位置相对固定中线的左右关系统计。注入重新放置其中 96 个，清空旧尾迹。粒子不反作用于流体。'
  });
  Object.assign(CA.chaos,{velocity});
})(window.CA=window.CA||{});
