/** 空间分桶只负责剔除远处个体。固定 ID 顺序，双侧使用同样的伪随机序列。 */
(function(CA) {
  'use strict';
  const W=500,H=300,maxCount=500,tau=Math.PI*2;
  const {checkLab:check,labInteger:int}=CA;
  const advance=s=>(Math.imul(s,1664525)+1013904223)>>>0;
  const near=(d,w)=>d>w/2?d-w:d<-w/2?d+w:d;
  const wrap=(v,n)=>(v+n)%n;
  function unpack(data) {
    const n=data.length/3;
    return {x:data.subarray(0,n),y:data.subarray(n,2*n),a:data.subarray(2*n)};
  }
  function measure(data) {
    const {x,y,a}=unpack(data),n=x.length;
    let X=0,Y=0,u=0,v=0,m=0;
    for(let i=0;i<n;i++){X+=x[i];Y+=y[i];}
    X/=n;Y/=n;
    for(let i=0;i<n;i++){
      const c=Math.cos(a[i]),s=Math.sin(a[i]),dx=x[i]-X,dy=y[i]-Y;
      u+=c;v+=s;m+=(dx*s-dy*c)/(Math.hypot(dx,dy)||1);
    }
    return {X,Y,P:Math.hypot(u,v)/n,M:Math.abs(m)/n};
  }
  function frame(data,state,fish) {
    const out={data,state,...measure(data)};
    if(fish)return out;
    const {x,y,a}=unpack(data),c=a.map(Math.cos),s=a.map(Math.sin);
    const lookup=buckets(x,y,68,true);
    let total=0;
    for(let i=0;i<x.length;i++){
      let u=0,v=0,n=0;
      for(const j of lookup(i)){
        const dx=near(x[i]-x[j],W),dy=near(y[i]-y[j],H);
        if(dx*dx+dy*dy>68*68)continue;
        u+=c[j];v+=s[j];n++;
      }
      total+=Math.hypot(u,v)/n;
    }
    out.local=total/x.length;
    return out;
  }
  function start({count,seed,formation},fish) {
    const data=new Float64Array(count*3),{x,y,a}=unpack(data);
    let state=seed;
    const random=()=>(state=advance(state))/4294967296;
    for(let i=0;i<count;i++) {
      if(formation==='free'||formation==='parallel'){
        x[i]=random()*W;y[i]=random()*H;
        const phase=random()*tau;
        a[i]=formation==='free'?phase:0;
      } else {
        const t=i*tau/count,r=46+random()*38;
        x[i]=W/2+r*Math.cos(t);y[i]=H/2+r*Math.sin(t);
        a[i]=t+(formation==='ring'?1:-1)*Math.PI/2+(random()-.5)*.85;
      }
    }
    return frame(data,state,fish);
  }

  function buckets(x,y,r,loop) {
    const cols=Math.floor(W/r),rows=Math.floor(H/r);
    const cells=Array.from({length:cols*rows},()=>[]),key=new Uint16Array(x.length);
    for (let i=0;i<x.length;i++){
      const c=Math.min(cols-1,Math.floor(x[i]/W*cols)),d=Math.min(rows-1,Math.floor(y[i]/H*rows));
      key[i]=d*cols+c;
      cells[key[i]].push(i);
    }
    const lists=cells.map((items,k)=>{
      if(!items.length)return [];
      const set=new Set();
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const c=k%cols+a,d=Math.floor(k/cols)+b;
        if(loop)set.add(wrap(d,rows)*cols+wrap(c,cols));
        else if(c>=0&&c<cols&&d>=0&&d<rows)set.add(d*cols+c);
      }
      const ids=[];
      for(const j of set)ids.push(...cells[j]);
      return ids.sort((a,b)=>a-b);
    });
    return i=>lists[key[i]];
  }

  // 第 t 步只读第 t−1 步。点选检查也走同一套转向计算，避免解释与运动脱节。
  function motion(prev,p,config,t,fish,inspect=-1,full=false) {
    const {x,y,a}=unpack(prev.data),n=x.length;
    const radius=fish?115:68,rr=fish?8:12, speed=fish?1.75:2.65;
    const data=new Float64Array(3*n),next=unpack(data);
    const X=a.map(Math.cos),Y=a.map(Math.sin);
    const all=full||inspect>=0?Array.from({length:n},(_,i)=>i):null;
    const lookup=all?()=>all:buckets(x,y,radius,!fish);
    let state=prev.state;
    const events=config.events.filter(e=>t>e.at&&t<=e.at+18);
    for(let i=0;i<n;i++){
      state=advance(state);
      if(inspect>=0&&i!==inspect)continue;
      let sx=0,sy=0,ax=0,ay=0,cx=0,cy=0,na=0,ns=0,nc=0;
      const neighbors=inspect>=0?[]:null;
      for(const j of lookup(i)){
        if(i===j)continue;
        let dx=x[j]-x[i],dy=y[j]-y[i];
        if(!fish){dx=near(dx,W);dy=near(dy,H);}
        const d2=dx*dx+dy*dy;
        if(d2>radius*radius||!d2)continue;
        const d=Math.sqrt(d2);
        if(d<rr){
          const f=fish?1/d:(rr-d)/(rr*d);
          sx-=dx*f;sy-=dy*f;ns++;
        }
        if(fish&&d>=rr&&dx*X[i]+dy*Y[i]<-.8*d)continue;
        neighbors?.push({j,dx,dy,d});
        if(fish&&d<rr)continue;
        if(!fish||d<=p){ax+=X[j];ay+=Y[j];na++;}
        if(!fish||d>p){cx+=dx/d;cy+=dy/d;nc++;}
      }
      let u,v;
      if(fish){
        const an=Math.hypot(ax,ay)||1,cn=Math.hypot(cx,cy)||1;
        ax/=an;ay/=an;cx=cx/cn*config.pull;cy=cy/cn*config.pull;
        if(ns){ax=ay=cx=cy=0;}
        u=sx+ax+cx;v=sy+ay+cy;
        if(x[i]<26)u+=(26-x[i])*.14;
        if(x[i]>W-26)u-=(x[i]-W+26)*.14;
        if(y[i]<26)v+=(26-y[i])*.14;
        if(y[i]>H-26)v-=(y[i]-H+26)*.14;
      }else{
        ax=.82*ax/(na||1);ay=.82*ay/(na||1);
        cx=.13*cx/(nc||1)*config.pull;cy=.13*cy/(nc||1)*config.pull;
        sx*=config.avoid ? .68 : 0;sy*=config.avoid ? .68 : 0;
        u=X[i]+ax+cx+sx;v=Y[i]+ay+cy+sy;
      }
      const repel=(dx,dy,r,weight)=>{
        const d=Math.hypot(dx,dy);
        if(d<r&&d>0){
          const amp=weight*(1-d/r)/d;
          u+=dx*amp;v+=dy*amp;
        }
      };
      if(!fish&&config.rock)repel(x[i]-W/2,y[i]-H/2,79,6);
      for(const e of events){
        const dx=x[i]-e.x,dy=y[i]-e.y;
        repel(fish?dx:near(dx,W),fish?dy:near(dy,H),98,(19-t+e.at)*.48);
      }
      const turn=Math.atan2(v*X[i]-u*Y[i],u*X[i]+v*Y[i]),limit=fish ? .060 : .47;
      const noise=(state/4294967296-.5)*2*(fish ? .014 : p);
      const angle=Math.min(limit,Math.max(-limit,turn))+noise;
      let b=a[i]+angle;
      let nx=x[i]+speed*Math.cos(b),ny=y[i]+speed*Math.sin(b);
      if(!fish){nx=wrap(nx,W);ny=wrap(ny,H);}
      else{
        if(nx<0||nx>W){nx=nx<0?-nx:2*W-nx;b=Math.PI-b;}
        if(ny<0||ny>H){ny=ny<0?-ny:2*H-ny;b=-b;}
      }
      if(neighbors)return {neighbors,na,ns,nc,forces:[[sx,sy],[ax,ay],[cx,cy]],heading:b,angle:b-a[i],noise};
      next.x[i]=nx;next.y[i]=ny;next.a[i]=b;
    }
    return frame(data,state,fish);
  }

  function spec(fish) {
    const defaults={count:fish?76:112,seed:42,formation:fish?'ring':'free',pull:1,events:[]};
    if (!fish)Object.assign(defaults,{rock:false,avoid:true});
    return {
      group:true,fish,defaults,limit:600,init:c=>start(c,fish),
      validate(c) {
        check(int(c.seed,0,4294967295)&&int(c.count,16,maxCount));
        check(['ring','reverse','parallel','free'].includes(c.formation));
        check(Number.isFinite(c.pull)&&c.pull>=0&&c.pull<=2);
        if(!fish)check(typeof c.rock==='boolean'&&typeof c.avoid==='boolean');
        check(Array.isArray(c.events)&&c.events.length<=32);
        let last=-1;
        for(const e of c.events){
          check(e&&int(e.at,0,599)&&e.at>last&&int(e.x,0,W)&&int(e.y,0,H));
          last=e.at;
        }
      },
      next:(prev,p,c,t)=>motion(prev,p,c,t,fish),
      inspect:(prev,p,c,t,i)=>motion(prev,p,c,t+1,fish,i)
    };
  }
  CA.models.set('fish',{
    ...spec(true),name:'鱼群',title:'鱼群绕圈，也有秩序吗？',label:'对齐半径',
    min:8,max:115,step:1,a:22,b:115,presets:[['近邻',22],['过渡',95],['远邻',115]],
    help:'8 单位内优先避让。视野内，对齐半径以内参考邻居方向，之外到 115 相互吸引。半径为 115 时吸引区消失。P 表示同向程度，M 表示围绕群心同向旋转的程度。环形起点只检验能否维持环游。'
  });
  CA.models.set('birds',{
    ...spec(false),name:'鸟群',title:'没有领队，如何同向飞行？',label:'转向噪声',
    min:0,max:2,step:.01,a:.08,b:1.55,presets:[['轻风',.08],['微扰',.8],['强扰',1.55]],
    help:'鸟群在 68 单位内对齐并凝聚，12 单位内额外避让。每步叠加均匀角噪声，滑块单位为弧度。边界环绕。P 越接近 1，全群越同向。局部 P 为各只鸟与附近同伴的方向一致度均值。'
  });
  CA.flock={unpack,measure,buckets,motion,near,W,H,maxCount};
})(window.CA=window.CA||{});
