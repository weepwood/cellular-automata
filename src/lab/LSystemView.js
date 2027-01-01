/** 同一套海龟坐标用于实验台、目录缩略图、地图与挑战。只创建当前窗口内的符号按钮。 */
(function(CA){
  'use strict';
  const L=CA.lsystem,by=id=>document.getElementById(id),$=id=>by('ls-'+id);
  const fmt=x=>Math.abs(x)>0&&Math.abs(x)<.0001?x.toExponential(2):String(+x.toFixed(4));
  const distance=p=>p.closed?'0':fmt(p.distance);
  const pressed=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
  const names=['A','B'],fields=['axiom','rules','angle','step','divisor','heading'];
  const action={F:'画线',G:'画线',f:'向前空走','+':'向左转','-':'向右转','[':'保存位置和方向',']':'返回分枝起点'};
  function fit({w,h},p){
    const dx=p.maxX-p.minX,dy=p.maxY-p.minY;
    return Math.min(Math.max(1,w-44)/(dx||p.step),Math.max(1,h-42)/(dy||p.step));
  }
  function paint(box,p,side,index=-1,scale=fit(box,p)){
    const {g,w,h}=box,last=p.symbols.length;
    const ox=w/2-(p.minX+p.maxX)*scale/2,oy=h/2+(p.minY+p.maxY)*scale/2;
    const X=i=>ox+p.x[i]*scale,Y=i=>oy-p.y[i]*scale;
    g.save();
    const bg=g.createRadialGradient(w*.5,h*.45,1,w*.5,h*.45,Math.max(w,h)*.67);
    bg.addColorStop(0,side?'#262330':'#12323a');bg.addColorStop(1,'#09141e');
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.fillStyle='#99d6de20';
    for(let x=w/2%24;x<w;x+=24)for(let y=h/2%24;y<h;y+=24)g.fillRect(x,y,1.5,1.5);
    function mark(i,r,color){
      g.beginPath();g.arc(X(i),Y(i),r,0,Math.PI*2);g.fillStyle=color;g.fill();
    }
    const ink=g.createLinearGradient(0,h,0,0);
    ink.addColorStop(0,side?'#ff9763':'#58b7ff');
    ink.addColorStop(.55,CA.plots.inks[side]);ink.addColorStop(1,side?'#c8f390':'#b8ffce');
    g.lineJoin='round';g.lineCap='round';g.strokeStyle=ink;
    // 按分枝深度分批描线。每个绘图符号贡献一段，不把恢复位置的跳跃当成线。
    const batches=[[],[],[],[]];
    for(const i of p.segments)batches[Math.min(3,p.depth[i])].push(i);
    for(const [depth,batch] of batches.entries()){
      if(!batch.length)continue;
      g.lineWidth=Math.max(1,Math.min(3.2,p.step*scale*.36))*(p.peak?1.2-.16*depth:1);
      g.beginPath();
      for(const i of batch){g.moveTo(X(i),Y(i));g.lineTo(X(i+1),Y(i+1));}
      g.stroke();
    }
    mark(0,5,'#78e9e1');mark(last,3.5,'#ffbd6e');
    if(index>=0){
      const i=index,ch=p.symbols[i];
      if(L.draws(ch)||ch==='f'){
        if(ch==='f')g.setLineDash([3,4]);
        for(const [color,r] of [['#082130',7],['#fff288',4]]){
          g.beginPath();g.moveTo(X(i),Y(i));g.lineTo(X(i+1),Y(i+1));g.lineWidth=r;g.strokeStyle=color;g.stroke();
        }
      }else{
        // 旋转显示前后朝向，出栈同时标出离开的枝梢和恢复的位置。
        for(const j of [i,i+1]){
          const a=p.heading[j]*Math.PI/180;
          g.strokeStyle=j===i?'#9cc8e8':'#ffea76';g.lineWidth=2;
          g.beginPath();g.moveTo(X(j),Y(j));g.lineTo(X(j)+16*Math.cos(a),Y(j)-16*Math.sin(a));g.stroke();
        }
      }
      mark(i,3.5,'#8bbaff');mark(i+1,6,'#13202c');mark(i+1,4,'#fff288');
    }
    g.restore();
    return {ox,oy,scale};
  }
  function hit(p,projection,x,y){
    const {ox,oy,scale}=projection;
    let best=12**2,found=-1;
    for(const i of p.segments){
      const u=x-ox-p.x[i]*scale,v=y-oy+p.y[i]*scale;
      const dx=(p.x[i+1]-p.x[i])*scale,dy=(p.y[i]-p.y[i+1])*scale;
      const t=Math.min(1,Math.max(0,(u*dx+v*dy)/(dx*dx+dy*dy)));
      const d=(u-t*dx)**2+(v-t*dy)**2;
      if(d<best){best=d;found=i;}
    }
    return found;
  }
  class LSystemView{
    constructor(lab){
      this.lab=lab;
      this.sameScale=false;
      this.projections=[];
      this.side=1;
      this.indices=[0,0];
      const active=()=>lab.active&&lab.study.id==='l-system';
      for(const [i,{canvas,key}] of lab.views.entries()){
        $(key).onclick=()=>{
          this.select(i);
          if(lab.visible!=='both')lab.layout(key);
          else lab.draw();
        };
        canvas.addEventListener('keydown',e=>{
          if(!active()||window.OCKeys.blocked(e))return;
          this.navigate(e,i);
        });
      }
      $('preset').onchange=()=>this.apply(L.preset($('preset').value));
      $('copy').onclick=()=>this.apply(L.get(lab.study.config,1-this.side));
      $('revert').onclick=()=>{this.drafts[this.side]=null;this.load();};
      $('form').onsubmit=e=>{
        e.preventDefault();
        const g={};
        for(const key of fields)g[key]=key==='axiom'||key==='rules'?$(key).value:$(key).value===''?NaN:$(key).valueAsNumber;
        this.apply(g);
      };
      for(const key of fields)$(key).oninput=()=>{
        lab.app.pause();
        if(lab.target!=null){lab.target=null;lab.draw();}
        this.drafts[this.side]=Object.fromEntries(fields.map(k=>[k,$(k).value]));
        this.notice('输入未应用，画面沿用上一次文法。');
        $('preset').value='';
      };
      $('scale').onclick=()=>{
        this.sameScale=!this.sameScale;pressed('scale',this.sameScale);lab.draw();
      };
      $('challenge').onclick=()=>lab.app.challenges.open('l-system-count');
      $('index').oninput=()=>this.choose(this.side,Number($('index').value)-1);
      $('prev').onclick=()=>this.choose(this.side,this.indices[this.side]-1);
      $('next').onclick=()=>this.choose(this.side,this.indices[this.side]+1);
      $('parent').onclick=()=>{
        const i=this.side,at=this.point(i).parents?.[this.indices[i]];
        if(at==null)return;
        lab.seek(lab.study.t-1);
        this.choose(i,at,true);
      };
      $('pair').onclick=()=>this.choose(this.side,this.partner,true);
      $('symbols').onkeydown=e=>{if(!window.OCKeys.blocked(e))this.navigate(e,this.side,true);};
      $('all').onclick=()=>{
        lab.app.pause();
        $('full').hidden=!$('full').hidden;
        $('all').setAttribute('aria-expanded',String(!$('full').hidden));
        this.inspect();
        if(!$('full').hidden)$('full').focus();
      };
      $('full').onclick=()=>{
        const el=$('full');
        if(el.selectionStart===el.selectionEnd)this.choose(this.side,el.selectionStart);
      };
    }
    reset(){
      this.indices=[0,0];this.drafts=[null,null];this.last=null;
      this.side=this.lab.visible==='a'?0:1;
      $('full').hidden=true;$('all').setAttribute('aria-expanded','false');
      this.load();
    }
    notice(text,error=false){
      $('error').hidden=!error;$('error').textContent=error?text:'';
      $('status').textContent=error?'':text;
    }
    load(){
      const i=this.side,draft=this.drafts[i],g=L.get(this.lab.study.config,i);
      const data=draft||g;
      for(const k of fields)$(k).value=data[k];
      pressed('a',!i);pressed('b',!!i);
      $('apply').textContent='应用到 '+names[i];
      $('copy').textContent='复制 '+names[1-i]+' 到 '+names[i];
      $('preset').value=draft?'':Object.keys(L.presets).find(k=>L.presets[k].name===L.title(g))||'';
      this.notice(draft?'输入未应用，画面沿用上一次文法。':names[i]+' 侧 · '+L.title(g));
      const {limit,limits}=this.lab.study.spec;
      const capped=names.filter((_,i)=>limits[i]===limit).join('、');
      $('limit').textContent='共同范围 0–'+limit+' 代'+(limit<L.maxGeneration?
        ' · '+capped+' 第 '+(limit+1)+' 代将超过 '+L.maxSymbols+' 个符号':'');
    }
    select(i){
      if(this.side===i)return;
      this.side=i;this.load();
    }
    apply(g){
      const lab=this.lab,i=this.side;
      lab.app.pause();
      let study;
      try{
        L.compile(g);
        const pair=[0,1].map(k=>k===i?g:L.get(lab.study.config,k));
        study=new CA.Study('l-system',L.config(...pair));
        if((lab.target??lab.study.t)>study.spec.limit)throw Error('当前代数将超过 '+L.maxSymbols+' 个符号。请先移到第 '+study.spec.limit+' 代或更早。');
      }catch(e){
        this.load();
        this.notice(e.message+' 已保留上一次图形。',true);
        return;
      }
      const t=lab.target??lab.study.t,other=this.drafts[1-i];
      lab.install(study,t);
      this.drafts[1-i]=other;
      this.side=i;this.load();lab.draw();
    }
    point(i){
      const s=this.lab.study;return s.frames[i][s.t];
    }
    pick(i,e){
      const canvas=this.lab.views[i].canvas,rect=canvas.getBoundingClientRect();
      const proj=this.projections[i];
      if(!proj||!rect.width||!rect.height)return;
      const index=hit(this.point(i),proj,(e.clientX-rect.left)*canvas.clientWidth/rect.width,
        (e.clientY-rect.top)*canvas.clientHeight/rect.height);
      if(index>=0)this.choose(i,index);
    }
    choose(side,index,focus=false){
      this.lab.app.pause();this.lab.target=null;this.select(side);
      this.indices[side]=Math.min(this.point(side).symbols.length-1,Math.max(0,index));
      this.lab.draw();
      if(focus)this.selected.focus();
    }
    navigate(e,side,focus=false){
      const pos=this.indices[side],to={ArrowLeft:pos-1,ArrowRight:pos+1,Home:0,End:this.point(side).symbols.length-1,
        PageUp:pos-16,PageDown:pos+16};
      if(!Object.hasOwn(to,e.key))return;
      e.preventDefault();this.choose(side,to[e.key],focus);
    }
    inspect(){
      const side=this.side,p=this.point(side),i=this.indices[side],s=p.symbols,n=s.length;
      const at=j=>'('+fmt(p.x[j])+', '+fmt(p.y[j])+')';
      const ch=s[i],label=action[ch]||'变量，保留当前位置';
      $('summary').textContent=names[side]+' · '+n+' 个符号 · F + G = '+p.count+' 段 · 栈深峰值 '+p.peak;
      $('index').max=n;$('index').value=i+1;$('position').textContent=(i+1)+' / '+n;
      $('index').setAttribute('aria-valuetext','第 '+(i+1)+' 个符号 '+ch+'，'+label);
      $('prev').disabled=i===0;$('next').disabled=i===n-1;
      const start=Math.floor(i/16)*16;
      const list=$('symbols'),focused=list.contains?.(document.activeElement);
      const buttons=[];
      for(let j=start;j<Math.min(n,start+16);j++){
        const button=document.createElement('button');
        button.type='button';button.textContent=s[j];
        button.setAttribute('aria-label','第 '+(j+1)+' 个符号 '+s[j]+'，'+(action[s[j]]||'变量'));
        button.setAttribute('aria-pressed',String(i===j));button.tabIndex=i===j?0:-1;
        button.dataset.op=L.draws(s[j])?'draw':'command';
        if(i===j){this.selected=button;button.setAttribute('aria-describedby','ls-detail');}
        button.onclick=()=>this.choose(side,j,true);
        buttons.push(button);
      }
      list.replaceChildren(...buttons);
      if(focused)this.selected.focus({preventScroll:true});
      // depth[i] 为动作前的深度。最近一次从较浅一层进栈的位置就是栈顶。
      const top=p.depth[i]?p.depth.lastIndexOf(p.depth[i]-1,i):-1;
      this.partner=ch==='['?p.depth.indexOf(p.depth[i],i+1)-1:top;
      $('pair').hidden=this.partner<0;
      if(this.partner>=0)$('pair').textContent=(ch==='['?'转到 ]':'转到 [')+' · '+(this.partner+1);
      $('action').textContent=ch+' · '+label+(L.draws(ch)?'，第 '+p.ordinal[i+1]+' 段':'')+
        '　'+at(i)+' → '+at(i+1)+'　方向 '+fmt(p.heading[i])+'° → '+fmt(p.heading[i+1])+
        '°　栈深 '+p.depth[i]+' → '+p.depth[i+1]+(top<0?'':'　操作前栈顶 '+at(top)+' · '+fmt(p.heading[top])+'°');
      $('parent').disabled=!p.parents;
      if(p.parents){
        const {frames,t}=this.lab.study,j=p.parents[i],from=frames[side][t-1].symbols[j];
        let lo=i,hi=i+1;
        while(p.parents[lo-1]===j)lo--;
        while(p.parents[hi]===j)hi++;
        const part=s.slice(lo,hi);
        $('source').textContent='第 '+(t-1)+' 代第 '+(j+1)+' 个符号　'+from+
          (part===from?' 原样保留':' → '+part+'　取第 '+(i-lo+1)+' 个');
      }else $('source').textContent='第 0 代 · 公理';
      if($('full').value!==s)$('full').value=s;
      if(!$('full').hidden)$('full').setSelectionRange(i,i+1);
    }
    draw(){
      const lab=this.lab,s=lab.study,{t}=s;
      if(lab.visible!=='both')this.select(lab.visible==='a'?0:1);
      if(this.last!==this.point(1)){
        this.last=this.point(1);
        this.indices=[0,1].map(i=>this.point(i).segments[0]??0);
      }
      const boxes=lab.views.map(({key,canvas})=>by('lab-side-'+key).hidden?null:CA.plots.surface(canvas));
      // 单侧显示时也按此窗口能同时容纳两幅图的比例绘制，切换 A/B 才能比较长度。
      const visible=boxes.find(Boolean);
      const common=this.sameScale&&visible?Math.min(...boxes.map((box,i)=>fit(box||visible,this.point(i)))):null;
      for(const [i,{key,canvas,curve}] of lab.views.entries()){
        by('lab-side-'+key).classList.toggle('ls-current',this.side===i);
        const p=this.point(i),g=L.get(s.config,i),box=boxes[i];
        const data=p.count+' 段 · 步长 '+fmt(p.step)+' · 端距 '+distance(p)+(p.closed?' · 闭合':'');
        by('lab-cap-'+key).textContent=L.title(g)+' · '+g.angle+'°';
        by('lab-side-'+key).querySelector('small').textContent='第 '+t+' 代';
        by('lab-data-'+key).textContent=data;
        canvas.setAttribute('aria-label',names[i]+' 侧，第 '+t+' 代，'+data+'。左右键逐符号查看。');
        if(!box)continue;
        this.projections[i]=paint(box,p,i,this.side===i?this.indices[i]:-1,common??fit(box,p));
        const max=Math.max(1,...s.frames[i].slice(0,t+1).map(f=>f.count));
        CA.plots.spark(curve,s.frames[i],t,CA.plots.inks[i],[f=>f.count/max]);
      }
      this.inspect();
    }
  }
  CA.lsystemPlot={paint,fit,hit,distance};
  CA.LSystemView=LSystemView;
})(window.CA);
