/** 脉冲耦合时钟。先收取上一拍的闪光，再同时推进，避免遍历顺序影响结果。 */
(function(CA){
  'use strict';
  const N=201,count=240,turn=Math.PI*2;
  const labels={apart:'随机相位',together:'同相起点',opposite:'反相双峰'};
  function frame(site,phase,flashes,age,first,t){
    let u=0,v=0,lights=0;
    for(let i=0;i<count;i++){
      u+=Math.cos(phase[i]*turn);v+=Math.sin(phase[i]*turn);lights+=flashes[i];
    }
    const order=Math.hypot(u,v)/count;
    return {site,phase,flashes,age,lights,order,first:first??(order>=.9?t:null)};
  }
  function init(c){
    let k=c.seed;
    const rand=()=>(k=CA.fieldRandom(k))/4294967296;
    const site=[],phase=new Float64Array(count),age=new Uint16Array(count);
    for(let i=0;i<count;i++){
      const x=9+rand()*182,y=27+rand()*144;
      site.push({x,y,rate:1/(29+rand()*2),near:[]});
      const offset=rand();
      // 三种起点都消耗同一组随机数，改变相位不会改变个体的位置、周期和邻接关系。
      phase[i]=c.start==='apart' ? offset : (c.start==='opposite'&&i%2 ? .55 : .05);
      age[i]=Math.floor(phase[i]*30);
    }
    for(const p of site)site.forEach(({x,y},i)=>{
      if(p!==site[i]&&(x-p.x)**2+(y-p.y)**2<49*49)p.near.push(i);
    });
    return frame(site,phase,new Uint8Array(count),age,null,0);
  }
  function next(f,p,c,t,side,events){
    const {site}=f,phase=f.phase.slice(),flashes=new Uint8Array(count),age=f.age.slice();
    for(const e of events)site.forEach(({x,y},i)=>{
      if((x-e.x)**2+(y-e.y)**2<33**2){
        phase[i]=CA.fieldRandom((i+11)*7919+t*233333+c.seed)/4294967296;age[i]=Math.floor(30*phase[i]);
      }
    });
    for(let i=0;i<count;i++){
      const {rate,near}=site[i];
      let hits=0;
      for(const j of near)hits+=f.flashes[j];
      const advance=phase[i]<.15?0:p*hits/Math.max(1,near.length);
      phase[i]+=rate+advance;
      if(phase[i]>=1){phase[i]=0;flashes[i]=1;age[i]=0;}
      else age[i]++;
    }
    return frame(site,phase,flashes,age,f.first,t);
  }
  function nearest(f,x,y){
    let id=0,d=Infinity;
    f.site.forEach((p,i)=>{const a=(p.x-x)**2+(p.y-y)**2;if(a<d){d=a;id=i;}});
    return id;
  }
  CA.models.set('fire',{
    field:true,name:'萤火同步',title:'没有统一时钟，萤火虫能一起闪光吗？',label:'脉冲强度',
    size:N,demo:115,span:205,limit:480,min:0,max:1.8,step:.01,a:0,b:.85,init,next,nearest,
    valid:(x,y)=>x>=0&&x<N&&y>=0&&y<N,
    defaults:{a:0,start:'apart',seed:42,events:[]},
    starts:Object.keys(labels),labels,action:'打乱',hint:'点击打乱附近的时钟 · 两侧同步施加',
    presets:[['独立',0],['微弱',.18],['共振',.85],['强耦合',1.6]],
    validate:c=>CA.checkLab(typeof c.start==='string'&&Object.hasOwn(labels,c.start)),
    layers:['夜光','相位','邻域'],metric:'相位集中度',
    measure:f=>({value:f.order,lights:f.lights,first:f.first}),
    summary:f=>'集中度 '+f.order.toFixed(3)+'　闪光 '+f.lights+'　首次同步 '+(f.first??'—'),
    probe(f,i){
      const j=nearest(f,i%N,Math.floor(i/N));
      return '#'+(j+1)+'　相位 '+f.phase[j].toFixed(3)+'　邻居 '+f.site[j].near.length;
    },
    describe:c=>'240 个时钟 · '+labels[c.start],
    help:'240 个时钟的周期略有差异。邻居上一拍的闪光会推进自己的相位，刚闪过时暂不响应。相位单位圆上平均向量的长度表示集中度，首次达到 0.90 记为首次同步。选择「打乱」可扰动附近的时钟。听见同步默认静音，按 M 开关声音。运行时每步有闪光才发声，闪光越多越响，集中度越高音越高。暂停时「听一圈」按从左到右的顺序读出 24 个相位格，不推进时间。双屏听 B，单屏听当前侧。单峰和双峰示例会重置配方和时间。'
  });
})(window.CA=window.CA||{});
