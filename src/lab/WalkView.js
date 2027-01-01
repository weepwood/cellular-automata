/** 随机游走的代表路径、逐步抽样和精确计数。图册与地图共用同一个绘图入口。 */
(function(CA){
  'use strict';
  const {line,inks}=CA.plots;
  const {exact,percent,limit}=CA.randomWalk;
  const grid='#213a4b',muted='#abc1cf',white='#edf8ff';
  const el=id=>document.getElementById(id),$=id=>el('walk-'+id);
  const fmt=n=>n.toLocaleString('en-US');

  function dot(g,x,y,r,color){
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle=color;g.fill();
  }

  function trail({g,w,h},{frames,t,config}){
    const d=config.dimension,series=frames[0].slice(0,t+1),end=series[t];
    const a=inks[0],gold=inks[1],pad=20;
    let points;
    g.fillStyle=muted;
    if(d===1){
      const bound=Math.max(2,...series.map(f=>Math.abs(f.x)));
      const px=n=>32+(w-49)*n/Math.max(t,4),py=x=>h/2-x*(h/2-pad)/bound;
      g.textAlign='right';
      for(const x of [-bound,0,bound]){
        line(g,x?grid:'#788d9a',[[px(0),py(x)],[w-12,py(x)]],1);
        g.fillText(x,24,py(x)+4);
      }
      g.textAlign='center';
      const stride=Math.ceil(Math.max(t,4)/Math.max(1,Math.floor(w/65)));
      for(let n=0;n<=Math.max(t,4);n+=stride){
        line(g,grid,[[px(n),pad],[px(n),h-pad]],1);
        g.fillText(n,px(n),h-4);
      }
      points=series.map((f,n)=>[px(n),py(f.x)]);
    }else{
      // 三维用固定斜投影，细虚线将终点连到 xy 平面。回返只由整数坐标判断。
      const project=(x,y,z)=>d===2?[x,-y]:[.88*x-.66*y,.42*x+.56*y-z];
      const bound=Math.max(2,...series.map(f=>Math.max(Math.abs(f.x),Math.abs(f.y))));
      const coords=series.map(f=>project(f.x,f.y,f.z));
      const corners=[-bound,bound].flatMap(x=>[-bound,bound].map(y=>project(x,y,0)));
      const area=[...coords,...corners];
      const dx=Math.max(...area.map(([u])=>Math.abs(u))),dy=Math.max(...area.map(([,v])=>Math.abs(v)));
      const scale=Math.min((w/2-pad)/dx,(h/2-pad)/dy);
      const pixel=([u,v])=>[w/2+scale*u,h/2+scale*v];
      const pos=(x,y,z=0)=>pixel(project(x,y,z));
      const step=Math.max(1,Math.ceil(9/scale));
      for(let k=0;k<=bound;k+=step)for(const n of k?[-k,k]:[0]){
        line(g,n?grid:'#456274',[pos(n,-bound),pos(n,bound)],1);
        line(g,n?grid:'#456274',[pos(-bound,n),pos(bound,n)],1);
      }
      g.textAlign='center';
      const [x,y]=pos(bound,0),[u,v]=pos(0,bound);
      g.fillText('x',x+10,y+4);g.fillText('y',u,v+(d===2?-7:13));
      if(d===3){
        line(g,'#57788d',[[w/2,h/2],[w/2,19]],1);g.fillText('z',w/2,14);
        g.setLineDash([3,3]);
        line(g,muted,[pos(end.x,end.y),pixel(coords[t])],1);g.setLineDash([]);
      }
      points=coords.map(pixel);
    }
    g.save();g.lineCap='round';
    for(let n=1;n<=t;n++){
      g.globalAlpha=.32+.68*n/t;
      line(g,d===3&&series[n].z!==series[n-1].z?'#bcacff':a,[points[n-1],points[n]],n===t?3.5:2.2);
    }
    g.restore();
    for(let n=0;n<=t;n++){
      if(series[n].home)dot(g,...points[n],5,gold);
      else if(t<=32)dot(g,...points[n],2.4,a);
    }
    dot(g,...points[t],8,'#e1faff45');dot(g,...points[t],4,white);
    const coords=[end.x,end.y,end.z].slice(0,d).join(', ');
    return '('+coords+') · '+(end.first?'第 '+end.first+' 步首次回家':t?'尚未回家':'起点');
  }

  const events={
    first:{label:'本步首次回家',key:'fresh',p:'pFirst'},
    home:{label:'此刻在原点',key:'home',p:'pHome'},
    ever:{label:'至今回过家',key:'returned',p:'pReturned'}
  };
  function histogram({g,w,h},{frames,t,config},event){
    const tiny=w<240||h<100;
    const {dimension:d,b}=config;
    const {key,p}=events[event];
    const left=tiny?3:46,right=w-(tiny?3:12),top=tiny?4:14,bottom=h-(tiny?4:22);
    const bandwidth=(right-left)/Math.max(t,4),px=n=>left+(n-.5)*bandwidth;
    // 画第 1 至 t 步。初态没有返回事件，不让第 0 步的 100% 遮掉后面的峰。
    const bins=[];
    let peak=0;
    for(let n=1;n<=t;n++){
      const observed=frames[1][n][key]/b,theory=exact(d,n)[p];
      peak=Math.max(peak,observed,theory);
      bins.push({n,observed,theory});
    }
    const max=Math.max(.2,Math.ceil(peak*10)/10),py=v=>bottom-(bottom-top)*v/max;
    g.fillStyle=muted;g.textAlign='right';
    for(const v of [0,max/2,max]){
      line(g,grid,[[left,py(v)],[right,py(v)]],1);
      if(!tiny)g.fillText(Math.round(v*100)+'%',left-6,py(v)+4);
    }
    const stride=Math.max(1,Math.ceil(30/bandwidth)),bar=Math.max(1,bandwidth*.72);
    g.textAlign='center';
    for(const {n,observed,theory} of bins){
      const x=px(n);
      if(n===t){
        g.fillStyle='#6a808f36';g.fillRect(x-bar/2,top,bar,bottom-top);
      }
      if(observed){
        g.fillStyle=inks[1];g.fillRect(x-bar/2,py(observed),bar,bottom-py(observed));
      }
      if(theory)dot(g,x,py(theory),Math.min(3.4,Math.max(1,bandwidth*.13)),white);
      if(!tiny&&(n===t||n%stride===0&&n<=t-stride)){
        g.fillStyle=n===t?white:muted;g.fillText(n,x,bottom+16);
      }
    }
    if(!tiny&&t<2){
      g.fillStyle=muted;
      g.fillText(t?'奇数步无法回到原点':'从第 1 步开始统计',w/2+14,h/2-12);
    }
    const f=frames[1][t];
    return fmt(f[key])+' / '+fmt(b)+' · '+percent(f[key]/b)+'　精确 '+percent(exact(d,t)[p]);
  }

  function draw(box,s,i,event){
    if(box.w<55||box.h<46)return '';
    return i?histogram(box,s,event||'first'):trail(box,s);
  }
  CA.walkPlot={draw};

  class WalkView {
    constructor(lab){
      this.lab=lab;
      for(const d of [1,2,3])$('d'+d).onclick=()=>lab.update({dimension:d});
      $('settings').onsubmit=e=>{
        e.preventDefault();
        const steps=$('steps').valueAsNumber,seed=$('seed').valueAsNumber;
        if($('steps').value===''||!CA.labInteger(steps,0,limit))return this.error('steps','步数须为 0 至 '+limit+' 的整数。');
        if($('seed').value===''||!CA.labInteger(seed,0,4294967295))return this.error('seed','种子须为 0 至 4294967295 的整数。');
        this.clearError();
        if(seed===lab.study.config.seed)lab.seek(steps);
        else lab.update({seed},steps);
      };
      for(const id of ['steps','seed'])$(id).oninput=()=>{
        lab.app.pause();this.clearError();
        if(lab.target!=null){
          // 中断分帧重算时同步时间轴。保留正在键入的目标，避免软键盘触发的重绘覆盖输入。
          lab.target=null;this.step=lab.study.t;lab.draw();
        }
      };
      $('next').onclick=()=>lab.update({seed:(lab.study.config.seed+1)>>>0});
      $('challenge').onclick=()=>lab.app.challenges.open('walk-return');
      $('four').onclick=()=>{
        lab.update({dimension:1},4);
        this.showProof();
      };
      for(const id of Object.keys(events))$(id).onclick=()=>{
        this.event=id;
        if(lab.visible==='a')lab.layout(lab.narrow.matches?'b':'both');
        else lab.draw();
      };
      this.bars=[1,2,3].map(d=>{
        const row=document.createElement('div'),title=document.createElement('b');
        const bar=document.createElement('span'),value=document.createElement('span'),infinite=document.createElement('span');
        title.textContent=d+'D';
        infinite.textContent=d===3?'≈ 34.05%':'100%';
        row.append(title,bar,value,infinite);
        $('limits').append(row);
        return {row,bar,value};
      });
      for(const {path,x,first} of CA.randomWalk.fourSteps()){
        const li=document.createElement('li'),label=document.createElement('b');
        label.textContent=path;
        li.className=first===4?'first':x===0?'again':'';
        li.append(label,first===4?'首次回家':x===0?'再次回家':first?'回过又离开':'未回家');
        $('paths').append(li);
      }
    }
    reset(){
      this.event='first';
      this.current=null;
      $('proof').open=$('count').open=false;
      this.clearError();
    }
    error(id,message){
      $('error').textContent=message;$('error').hidden=false;
      $(id).setAttribute('aria-invalid','true');$(id).focus();
    }
    clearError(){
      $('error').hidden=true;
      for(const id of ['seed','steps'])$(id).removeAttribute('aria-invalid');
    }
    showQuestion({event,at}){
      this.event=event;
      $('proof').open=at===4;
      $('count').open=true;
    }
    showProof(){
      $('proof').open=true;
      $('proof').scrollIntoView({block:'nearest'});
    }
    locate(){
      // 搜索只需要代表路径。批量计算仍由实验台分帧推进。
      const lab=this.lab,study=lab.study.change({b:1});
      study.seek(limit);
      const first=study.frames[0][limit].first;
      lab.note=first?'A 第 '+first+' 步首次回家。':'A 在 '+limit+' 步内没有回家，不能据此判定永不返回。';
      lab.seek(first??lab.study.t);
      if(lab.visible==='b')lab.layout(lab.narrow.matches?'a':'both');
    }
    draw(){
      const lab=this.lab,s=lab.study,{t,frames,config}=s,{dimension:d,b,seed}=config;
      const row=exact(d,t),sample=frames[1][t];
      const target=lab.target??t;
      if(this.current!==s){
        this.clearError();
        $('seed').value=seed;
        for(const n of [1,2,3])$('d'+n).setAttribute('aria-pressed',String(d===n));
      }
      if(this.current!==s||this.step!==target){
        $('steps').value=target;
        if($('steps').hasAttribute('aria-invalid'))this.clearError();
      }
      this.current=s;this.step=target;
      el('lab-find').textContent='A 首次回家';
      el('lab-hint').textContent=lab.target!=null?'正在重算至第 '+target+' 步…':lab.note||s.spec.guide;
      for(const [i,{key,canvas,curve}] of lab.views.entries()){
        const card=el('lab-side-'+key);
        if(card.hidden)continue;
        const title=i?events[this.event].label+' · '+fmt(b)+' 条':d+'D · '+['位置随步数','平面轨迹','空间投影'][d-1];
        el('lab-cap-'+key).textContent=title;
        card.querySelector('small').textContent=i?'金柱为频率 · 白点为精确概率':'金色原点 · 白色终点'+(d===3?' · 紫色沿 z 轴':'');
        const data=CA.plots.draw(canvas,s,i,null,this.event);
        el('lab-data-'+key).textContent=data;
        canvas.setAttribute('aria-label',title+'，第 '+t+' 步，'+data);
        CA.plots.spark(curve,frames[i],t,inks[i],[f=>f.value]);
      }
      $('at').textContent=d+'D · 第 '+t+' 步 · '+fmt(b)+' 条';
      for(const [id,{key,p}] of Object.entries(events)){
        $(id).setAttribute('aria-pressed',String(id===this.event));
        $(id+'-n').textContent=fmt(sample[key]);
        $(id+'-p').textContent=percent(sample[key]/b);
        $(id+'-exact').textContent=percent(row[p]);
      }
      $('counts').textContent=d+'D 第 '+t+' 步共有 '+row.total+' 条等可能路径。本步首次回家 '+row.first+
        ' 条，此刻在原点 '+row.home+' 条，至今回过家 '+row.returned+' 条。各自除以总条数就是精确概率。';
      $('until').textContent='截至第 '+t+' 步（精确）　无限步';
      this.bars.forEach(({row,bar,value},i)=>{
        const p=exact(i+1,t).pReturned;
        row.classList.toggle('selected',d===i+1);
        bar.style.setProperty('--probability',100*p+'%');
        value.textContent=percent(p);
      });
    }
  }
  CA.WalkView=WalkView;
})(window.CA);
