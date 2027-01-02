(function(M,CA){
  'use strict';
  const {sin,cos,round,floor,hypot,PI}=Math;
  const {line,circle,point,mint,gold,dial,random,tau}=M;

  function garden(){
    const cols=121,rows=91,grid=new CA.Grid(cols,rows);
    let life=new CA.BinaryKernel([3],[2,3]);
    const rand=random(79),age=new Int8Array(cols*rows);
    let gen=0,fraction=0,prev;
    for(let i=0;i<16;i++){
      const rad=i<8?16:33,a=tau*i/8+(i<8?0:PI/8);
      for(let j=-5;j<=5;j++)for(let k=-5;k<=5;k++){
        if(j*j+k*k<26&&rand()<.49)grid.set(round(60+cos(a)*rad)+j,round(45+sin(a)*rad)+k,1);
      }
    }
    function plant(u,v){
      for(const [i,j] of [[0,-1],[1,0],[-1,1],[0,1],[1,1]]){
        grid.set((u+i+cols)%cols,(v+j+rows)%rows,1);
      }
    }
    function evolve(){
      life.step(grid,true);gen++;
      for(let i=0;i<age.length;i++){
        age[i]=grid.data[i]?Math.max(1,Math.min(12,age[i]+1)):age[i]>0?-6:Math.min(0,age[i]+1);
      }
    }
    plant(60,45);evolve();
    return {
      grid,light:'#113c3e',
      get generation(){return gen;},
      setRule(rule){
        if(!['B3/S23','B36/S23','B2/S'].includes(rule))throw Error('未知的生长规则');
        life=rule==='B2/S'?new CA.BinaryKernel([2],[]):new CA.BinaryKernel(rule==='B36/S23'?[3,6]:[3],[2,3]);
      },
      seed(data,generation=0){
        fraction=gen=0;grid.data.set(data);age.set(data);
        while(gen<generation)evolve();
      },
      get step(){return 1/this.v;},
      advance(dt){
        fraction+=dt*this.v;
        while(fraction>=1-1e-9&&gen<(this.limit??Infinity)){evolve();fraction-=1;}
      },
      action(){plant(14+gen%13,10);},
      pointer(kind,p){
        const u=round(60+p.x*42),v=round(45+p.y*42);
        if(!grid.inBounds(u,v)){prev=null;return;}
        if(kind==='down')plant(u,v);
        if(kind==='move'&&prev)grid.paintLine(...prev,u,v,1);
        prev=[u,v];
      },
      paint({c,x,y,r}){
        const s=r/42;
        for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
          const k=j*cols+i,a=age[k],X=x+(i-60)*s,Y=y+(j-45)*s;
          if(!grid.data[k]){
            if(a<0)circle(c,X,Y,s*.34,'rgba(78,174,219,'+(-a*.075)+')');
            else if(!(i%2||j%2))circle(c,X,Y,.7,'#7abccc4f');
            continue;
          }
          const color=a<=1?gold:a>6?'#61bced':mint;
          circle(c,X,Y,s*.76,color+'25');
          circle(c,X,Y,s*.43,color);
          if(a<=1)circle(c,X,Y,s*.2,'#fffce6');
        }
        return '第 '+gen+' 代  ·  '+grid.population()+' 个活格';
      }
    };
  }

  function pendulum(delta){
    const engine=CA.models.get('pendulum'),cfg={start:'fold'};
    let start=122,frames,paths,steps,rest;
    function release(d){
      frames=[start,start+d].map(a=>engine.init(cfg,a));
      paths=frames.map(f=>f.path.slice());
      steps=rest=0;
    }
    function evolve(){
      frames=frames.map((f,i)=>{
        const g=engine.next(f,0,cfg,0,i,[]);
        g.prev=null;
        paths[i].push(...g.path);
        if(paths[i].length>1400)paths[i].splice(0,4);
        return g;
      });
      steps++;
    }
    release(delta);
    // Start with a visible trail. "同时释放" returns both arms to t = 0.
    for(let i=0;i<205;i++)evolve();
    return {
      step:.04,light:'#192747',
      get settings(){return {a:start,b:start+this.v,step:steps};},
      capture(seconds=4){
        const points=paths[0].slice(-1-round(seconds*100)).map(([,,x,y])=>[x,y]);
        return {points,angle:start,end:steps*4/100};
      },
      adjust(){release(this.v);},action(){release(this.v);},
      pointer(kind,p){
        if(kind==='down'){start=round(Math.atan2(p.x,p.y)*180/PI);release(this.v);}
      },
      advance(dt){rest+=dt;while(rest>=.04-1e-9){rest-=.04;evolve();}},
      paint({c,x,y,r}){
        dial(c,x,y,r);circle(c,x,y,r*.48,null,'#95beec33');
        const end=([,,u,v])=>[x+u*r*.48,y+v*r*.48];
        const tips=paths.map((path,i)=>{
          const col=i?gold:mint;
          const pts=path.map(end);
          const stride=Math.ceil(pts.length/30);
          for(let j=0;j<pts.length;j+=stride){
            const part=pts.slice(j,j+stride+1);
            c.globalAlpha=.12+.88*j/pts.length;
            line(c,part,col+'27',7);line(c,part,col,1.9);
          }
          c.globalAlpha=1;
          const [a,b,u,v]=path.at(-1);
          const joint=[x+a*r*.48,y+b*r*.48];
          line(c,[[x,y],joint,pts.at(-1)],col,3);
          point(c,...joint,6,col);point(c,...pts.at(-1),10,col);
          return [u,v];
        });
        circle(c,x,y,8,'#102c43','#edfbff',2);
        const d=hypot(tips[1][0]-tips[0][0],tips[1][1]-tips[0][1]);
        return (steps*.04).toFixed(2)+' s  ·  末端间距 '+d.toFixed(3)+' m';
      }
    };
  }
  Object.assign(M.makers,{garden,pendulum});
})(window.MV,window.CA);
