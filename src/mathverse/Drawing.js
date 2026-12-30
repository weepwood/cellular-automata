(function(M){
  'use strict';
  const {range,line,point,circle,tau,mint,gold}=M;
  const {cos,sin,hypot,PI}=Math;

  function resample(stroke,N){
    const path=stroke.concat([stroke[0]]),dist=[0];
    for(let i=1;i<path.length;i++){
      dist.push(dist.at(-1)+hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    }
    if(dist.at(-1)<.02)return null;
    const bounds=[0,1].map(k=>[Math.min(...stroke.map(p=>p[k])),Math.max(...stroke.map(p=>p[k]))]);
    const size=Math.max(...bounds.map(([l,h])=>h-l));
    let j=1;
    return range(N,i=>{
      const d=dist.at(-1)*i/N;
      while(j<path.length-1&&dist[j]<=d)j++;
      const f=(d-dist[j-1])/(dist[j]-dist[j-1]);
      return bounds.map(([l,h],k)=>(path[j][k]*f+path[j-1][k]*(1-f)-(l+h)/2)*1.56/size);
    });
  }
  function coefficients(samples){
    const n=samples.length;
    const terms=range(n,i=>{
      let a=0,b=0;
      const k=i>n/2?i-n:i;
      samples.forEach(([x,y],j)=>{
        const t=tau*k*j/n;
        a+=x*cos(t)+y*sin(t);b+=y*cos(t)-x*sin(t);
      });
      return {k,r:hypot(a,b)/n,angle:Math.atan2(b,a)};
    });
    return [terms[0],...terms.slice(1).sort((a,b)=>b.r-a.r)];
  }
  function sum(terms,t,visit){
    let x=0,y=0;
    for(const {k,r,angle} of terms){
      const a=k*t+angle;
      if(k&&visit)visit(x,y,r);
      x+=r*cos(a);y+=r*sin(a);
    }
    return [x,y];
  }
  function example(index){
    return range(512,i=>{
      const t=tau*i/512;
      const s=Math.exp(cos(t))-2*cos(4*t)+sin(t/12)**5;
      if(index===0)return [sin(t)*s,-cos(t)*s];
      if(index===1)return [16*sin(t)**3,-13*cos(t)+5*cos(2*t)+2*cos(3*t)+cos(4*t)];
      const r=.7+.18*sin(5*t)+.08*sin(15*t);
      return [cos(t)*r,sin(t)*r];
    });
  }
  M.makers.fourier=initial=>{
    let preset=0,samples,terms,chosen,curve,stroke=null,error;
    function take(n){
      chosen=terms.slice(0,n+1);
      curve=range(513,i=>sum(chosen,tau*i/512));
      error=Math.sqrt(terms.slice(n+1).reduce((a,b)=>a+b.r**2,0));
    }
    function load(path,n){
      const data=resample(path,192);
      if(!data)return;
      samples=data;terms=coefficients(samples);take(n);
    }
    load(example(0),initial);
    return {
      light:'#252148',original:true,
      loadTrace(path){load(path,this.v);this.t=0;},
      get curve(){return curve;},
      ink(){return {kind:'fourier',points:samples.map(p=>p.slice())};},
      get error(){return error;},
      adjust(){take(this.v);},
      action(){preset=(preset+1)%3;load(example(preset),this.v);this.t=0;},
      pointer(kind,p){
        if(kind==='down')stroke=[];
        if(stroke&&stroke.length<4096)stroke.push([p.x,p.y]);
        if(kind==='up'&&stroke){
          if(stroke.length>=4){load(stroke,this.v);this.t=0;}
          stroke=null;
        }
      },
      paint({c,x,y,r}){
        const s=([u,v])=>[x+u*r,y+v*r];
        if(stroke){
          line(c,stroke.map(s),mint,2.5);return '绘制中 · 松手闭合';
        }
        const t=(this.t*.8+1.14)%tau;
        if(this.original){
          c.setLineDash([4,6]);line(c,[...samples,samples[0]].map(s),'#fdc898ba',1.6);c.setLineDash([]);
        }
        const arms=[];
        const pen=sum(chosen,t,(a,b,d)=>{
          arms.push(s([a,b]));circle(c,...s([a,b]),d*r,null,'#c4b5ff76',1.2);
        });
        const head=Math.floor(512*t/tau);
        const path=[...curve.slice(head+1),...curve.slice(0,head+1),pen].map(s);
        line(c,path,mint+'24',7);
        for(let i=0;i<path.length;i+=32){
          c.globalAlpha=.24+i/path.length*.75;
          line(c,path.slice(i,i+33),mint,2.2);
        }
        c.globalAlpha=1;
        line(c,[...arms,s(pen)],'#ffe6a8',1.4);
        arms.slice(0,8).forEach(p=>circle(c,...p,2,gold));
        point(c,...s(pen),5,gold);
        return '均方根误差 '+error.toFixed(4)+'  ·  192 个采样点';
      }
    };
  };
  Object.assign(M,{resample,coefficients,sum});
})(window.MV);
