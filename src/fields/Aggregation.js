/** 四邻接格点随机游走。吸附失败时继续游走，离开释放区则重新投放。 */
(function(CA){
  'use strict';
  const N=281,C=140,L=N*N,origin=C*N+C,steps=[-N,1,N,-1];
  const valid=(x,y)=>(x-C)**2+(y-C)**2<110**2;
  function add(f,i,t){
    if(f.age[i])return;
    const x=i%N-C,y=(i/N|0)-C,d=x*x+y*y;
    f.ids.push(i);
    f.age[i]=t+1;
    f.r=Math.max(f.r,Math.sqrt(d));
    f.sx+=x;f.sy+=y;f.ss+=d;
    for(const step of steps)f.touch[i+step]=1;
  }
  function init(c){
    const f={age:new Uint16Array(L),touch:new Uint8Array(L),ids:[],r:0,state:c.seed,sx:0,sy:0,ss:0,walks:0,path:[]};
    if(c.start==='pair'){add(f,origin-18,0);add(f,origin+18,0);}
    else if(c.start==='bar')for(let x=-26;x<=26;x++)add(f,origin+x,0);
    else add(f,origin,0);
    return f;
  }
  function next(prev,p,c,t,side,events){
    const f={...prev,age:prev.age.slice(),touch:prev.touch.slice(),ids:prev.ids.slice(),path:[]};
    for(const e of events)add(f,e.y*N+e.x,t);
    let state=f.state,remaining=900000,added=0;
    while(added<16&&remaining>0&&f.r<122){
      const a=(state=CA.fieldRandom(state))*Math.PI/2147483648;
      const r=f.r+4,kill=Math.min(138,r+16);
      let x=Math.round(r*Math.cos(a)),y=Math.round(r*Math.sin(a)),i=origin+y*N+x;
      let len=0;
      while(remaining-->0&&x*x+y*y<kill*kill){
        if(added===15)f.path[len++%96]=i;
        if(f.touch[i]&&(state=CA.fieldRandom(state))<p*4294967296){
          add(f,i,t);added++;
          if(added===16&&len>96)f.path=f.path.slice(len%96).concat(f.path.slice(0,len%96));
          break;
        }
        const j=i+steps[(state=CA.fieldRandom(state))>>>30];
        if(!f.age[j]){i=j;x=j%N-C;y=(j/N|0)-C;}
      }
      if(added===15)f.path.length=0;
    }
    f.state=state;f.walks+=900000-Math.max(remaining,0);
    f.stopped=f.r>=122;
    return f;
  }
  function measure(f){
    const n=f.ids.length;
    return {area:n,radius:f.r,value:Math.sqrt(Math.max(0,f.ss/n-(f.sx/n)**2-(f.sy/n)**2))};
  }
  CA.models.set('dla',{
    field:true,name:'扩散聚集',title:'随机游走怎样长出枝杈？',label:'黏附概率',limit:200,
    size:N,min:.05,max:1,step:.01,a:.15,b:1,valid,init,next,measure,metric:'回转半径',
    defaults:{a:.15,start:'single',events:[],seed:42},
    validate:c=>CA.checkLab(['single','pair','bar'].includes(c.start)),
    presets:[['致密',.05],['疏枝',.25],['分叉',.6],['触即黏',1]],
    layers:['枝晶','粒子路径','沉积时间','生长前沿','格点'],
    probe:(f,i)=>f.age[i]?'第 '+(f.age[i]-1)+' 步黏附':f.touch[i]?'接触区 · 可黏附':'游走区',
    describe:c=>({single:'单核',pair:'双核',bar:'线核'}[c.start]),
    help:'扩散限制聚集（DLA）。粒子从团簇外围沿上下左右随机游走，在接触处按概率黏附。每步尝试新增 16 粒，设有游走预算与边界保护。回转半径衡量粒子距质心的均方根距离。枝晶层按附着先后估算分枝粗细，格点层保留每一粒的位置。路径图显示最后一粒最近的游走片段，沉积时间从深到浅。'
  });
})(window.CA=window.CA||{});
