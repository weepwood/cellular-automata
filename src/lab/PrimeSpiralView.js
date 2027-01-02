/** 两幅图共用数学坐标的视口。每幅图按自己的 CSS 尺寸投影，设备像素比只由 plots.surface 处理。 */
(function(CA){
  'use strict';
  const S=CA.primeSpiral,el=id=>document.getElementById(id),$=key=>el('ps-'+key);
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const percent=(a,b)=>(100*a/b).toFixed(2)+'%';
  const fresh=()=>({x:0,y:0,zoom:1});
  const largestCell=86;
  function projection(w,h,n,view=fresh()){
    const r=S.layer(n),base=Math.max(.1,(Math.min(w,h)-16)/(2*r+1));
    const cell=Math.min(largestCell,base*view.zoom);
    const x0=w/2-view.x*cell,y0=h/2+view.y*cell;
    const screen=(x,y)=>[x0+x*cell,y0-y*cell];
    const at=(u,v)=>[(u-x0)/cell,(y0-v)/cell];
    const pick=(u,v)=>{
      const [x,y]=at(u,v).map(Math.round),k=S.number(x,y);
      return k<=n?k:null;
    };
    return {w,h,r,cell,x0,y0,screen,at,pick};
  }
  function marks(n,c){
    if(c.line==='euler')return S.terms(n);
    if(c.line==='off'||c.focus>n)return [];
    return S.diagonal(n,c.focus,c.line).values;
  }
  // 完整一圈且格子小到不画字时，A 和等量随机图只画亮点。
  // 按原画布行序存编号，正号标记质数。表与种子、当前圈数和视口无关。
  const radius=S.layer(S.max),stride=radius*2+1;
  let cells;
  function dots(g,proj,size,mask,minX,maxX,minY,maxY){
    if(!cells){
      cells=new Int32Array(stride*stride);
      let at=0;
      for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
        const k=S.number(x,y);
        cells[at++]=S.isPrime(k)?k:-k;
      }
    }
    const {cell:d,x0,y0}=proj;
    for(let y=minY;y<=maxY;y++){
      let at=(y+radius)*stride+minX+radius;
      const v=y0-y*d-size/2;
      for(let x=minX;x<=maxX;x++){
        const k=cells[at++];
        if(mask?mask[Math.abs(k)]:k>0)g.fillRect(x0+x*d-size/2,v,size,size);
      }
    }
  }
  function paint({g,w,h},n,c,side,view=fresh(),mask,marked=marks(n,c)){
    const proj=projection(w,h,n,view),{cell:d,x0,y0,r}=proj;
    const random=side&&c.mode==='random';
    if(random&&!mask)mask=S.sample(n,c.seed);
    const color=CA.plots.inks[side],half=d/2;
    g.save();
    g.fillStyle='#08141e';g.fillRect(0,0,w,h);
    g.fillStyle='#0f212d';g.fillRect(x0-(r+.5)*d,y0-(r+.5)*d,(2*r+1)*d,(2*r+1)*d);
    const minX=Math.max(-r,Math.floor(-x0/d)),maxX=Math.min(r,Math.ceil((w-x0)/d));
    const minY=Math.max(-r,Math.floor((y0-h)/d)),maxY=Math.min(r,Math.ceil(y0/d));
    const size=Math.max(.85,d*(d<3?.86:d<10?.73:.88));
    const font=Math.min(18,Math.floor(d/(.85+String(n).length*.57)));
    g.font='600 '+Math.max(font,9)+'px ui-monospace,monospace';
    g.textAlign='center';g.textBaseline='middle';
    if(d<8&&(!side||random)&&n===(2*r+1)**2){
      g.fillStyle=color;
      dots(g,proj,size,side?mask:null,minX,maxX,minY,maxY);
    }else for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const k=S.number(x,y),u=x0+x*d,v=y0-y*d;
      if(k>n){
        g.fillStyle='#08141e';g.fillRect(u-half,v-half,d+.15,d+.15);
        continue;
      }
      const prime=!random&&S.isPrime(k),on=!side?prime:random?mask[k]:k%c.b===c.residue;
      if(on||d>=8){
        g.fillStyle=on?color:'#192f3c';
        g.fillRect(u-size/2,v-size/2,size,size);
      }
      if(on&&side&&!random&&prime){
        const core=Math.max(.85,d*.35);
        g.fillStyle='#fff';g.fillRect(u-core/2,v-core/2,core,core);
      }
      if(font>=10){
        g.fillStyle=on?'#071c23':'#a2b9c8';g.fillText(k,u,v+.3);
      }
    }
    if(marked.length){
      const polynomial=c.line==='euler';
      if(!polynomial){
        const positions=[marked[0],marked.at(-1)].map(k=>{
          const p=S.point(k);return proj.screen(p.x,p.y);
        });
        CA.plots.line(g,'#e0b1ff91',positions,Math.max(1,Math.min(4,d*.2)));
      }
      g.lineWidth=d>12?1.8:1;
      for(const k of marked){
        const p=S.point(k),[u,v]=proj.screen(p.x,p.y),a=Math.max(3,half-.5);
        g.strokeStyle=polynomial&&!S.isPrime(k)?'#ff8269':'#dfaaff';
        g.strokeRect(u-a,v-a,a*2,a*2);
      }
    }
    if(c.focus<=n){
      const p=S.point(c.focus),[u,v]=proj.screen(p.x,p.y),a=Math.max(4,half);
      g.lineWidth=3.6;g.strokeStyle='#071018';g.strokeRect(u-a,v-a,2*a,2*a);
      g.lineWidth=1.6;g.strokeStyle='#ffffff';g.strokeRect(u-a,v-a,2*a,2*a);
    }
    g.restore();
    return proj;
  }

  class PrimeSpiralView{
    constructor(lab){
      this.lab=lab;
      $('range').onsubmit=e=>{e.preventDefault();this.range($('upper').valueAsNumber);};
      for(const [key,n] of [['small',100],['large',10000],['max',S.max]])$(key).onclick=()=>this.range(n);
      $('seeds').onsubmit=e=>{
        e.preventDefault();
        const seed=$('seed').valueAsNumber;
        if(!CA.labInteger(seed,0,4294967295))return this.error('种子请填 0 到 4294967295 的整数。','seed');
        this.change({seed});
      };
      $('next').onclick=()=>this.change({seed:(this.c.seed+1)>>>0});
      for(const mode of ['random','residue'])$(mode).onclick=()=>{
        this.change({mode});
        if(lab.visible==='a')lab.layout('b');
      };
      for(let i=2;i<=60;i++)$('mod').add(new Option(i,i));
      $('mod').onchange=()=>{
        const b=Number($('mod').value);
        this.change({b,residue:this.c.residue%b});
      };
      $('rem').onchange=()=>this.change({residue:Number($('rem').value)});
      $('match').onclick=()=>this.change({residue:this.focus%this.c.b});
      $('jump').onsubmit=e=>{
        e.preventDefault();const k=$('number').valueAsNumber;
        if(!CA.labInteger(k,1,this.c.upper))return this.error('定位请输入 1 到 '+this.c.upper+' 的整数。','number');
        this.select(k,true);
      };
      for(const line of ['off','rise','fall'])$(line).onclick=()=>this.change({line,focus:this.focus});
      $('euler').onclick=()=>this.term(0);
      $('index').max=S.terms(S.max).length-1;
      $('index').oninput=()=>this.term(Number($('index').value));
      $('fail').onclick=()=>this.term(S.terms(S.max).findIndex(k=>!S.isPrime(k)));
      $('challenge').onclick=()=>lab.app.challenges.open('prime-count');
      $('out').onclick=()=>this.zoom(1/1.6);
      $('in').onclick=()=>this.zoom(1.6);
      $('fit').onclick=()=>{this.view=fresh();lab.draw();};
      for(const {canvas} of lab.views)this.bind(canvas);
    }
    get c(){return this.lab.study.config;}
    get n(){return this.lab.study.frames[0][this.lab.study.t].n;}
    get focus(){return this.c.focus<=this.n?this.c.focus:1;}
    get active(){return this.lab.active&&this.lab.study.id==='prime-spiral';}
    reset(){
      this.view=fresh();this.cache=null;this.drag=null;this.suppressClick=false;
      $('error').hidden=true;$('more').open=false;
      this.sync();
    }
    sync(){
      const c=this.c;
      $('upper').value=c.upper;$('seed').value=c.seed;
      $('number').max=c.upper;$('number').value=this.focus;
      $('mod').value=c.b;
      if($('rem').children.length!==c.b){
        $('rem').replaceChildren();
        for(let i=0;i<c.b;i++)$('rem').add(new Option(i,i));
      }
      $('rem').value=c.residue;
      $('mods').hidden=c.mode!=='residue';$('seeds').hidden=c.mode!=='random';
      for(const k of ['random','residue','rise','fall','off','euler'])
        $(k).setAttribute('aria-pressed',String(k===c.mode||k===c.line));
      $('polynomial').hidden=c.line!=='euler';
    }
    error(text,key){$('error').textContent=text+' 已保留原图。';$('error').hidden=false;$(key).focus();}
    range(upper){
      if(!CA.labInteger(upper,1,S.max))return this.error('范围上限请填 1 到 66049 的整数。','upper');
      const next=this.lab.study.change({upper,focus:Math.min(this.c.focus,upper)});
      this.lab.install(next,next.spec.limit);
    }
    change(patch,t=this.lab.study.t){
      $('error').hidden=true;
      this.lab.update(patch,t);this.sync();
    }
    select(k,center=false){
      if(!k||k>this.c.upper)return;
      if(center&&this.view.zoom>1)Object.assign(this.view,S.point(k));
      this.change({focus:k},Math.max(this.lab.study.t,S.layer(k)));
    }
    term(index){
      const focus=S.euler(index);
      if(focus>this.c.upper)this.range(focus);
      if(this.view.zoom>1)Object.assign(this.view,S.point(focus));
      this.change({line:'euler',focus},Math.max(this.lab.study.t,S.layer(focus)));
    }
    // 用实际格宽限制放大倍数，避免小范围已到最大格宽，倍数仍上升。
    maxZoom(){
      let max=96;
      for(const {key,canvas} of this.lab.views){
        const {clientWidth:w,clientHeight:h}=canvas;
        if(!el('lab-side-'+key).hidden&&w&&h)
          max=Math.min(max,largestCell/projection(w,h,this.n).cell);
      }
      return max;
    }
    zoom(by,proj,u,v){
      const a=this.view,z=clamp(a.zoom*by,1,this.maxZoom());
      if(z===1)this.view=fresh();
      else if(proj){
        const [x,y]=proj.at(u,v);
        const d=projection(proj.w,proj.h,this.n,{...a,zoom:z}).cell;
        this.view={zoom:z,x:x-(u-proj.w/2)/d,y:y+(v-proj.h/2)/d};
      }else this.view={zoom:z,...S.point(this.focus)};
      this.lab.draw();
    }
    bind(canvas){
      const coords=e=>{
        const rect=canvas.getBoundingClientRect();
        return [(e.clientX-rect.left)*canvas.clientWidth/rect.width,(e.clientY-rect.top)*canvas.clientHeight/rect.height];
      };
      canvas.addEventListener('wheel',e=>{
        if(!this.active||!canvas.spiral||e.ctrlKey||e.metaKey)return;
        e.preventDefault();this.zoom(e.deltaY<0?1.25:.8,canvas.spiral,...coords(e));
      },{passive:false});
      canvas.addEventListener('pointerdown',e=>{
        if(!this.active||!canvas.spiral||e.button!==0)return;
        this.suppressClick=false;
        if(this.view.zoom===1||this.drag)return;
        const [u,v]=coords(e);
        canvas.setPointerCapture?.(e.pointerId);
        this.drag={canvas,id:e.pointerId,u,v,view:{...this.view},cell:canvas.spiral.cell};
      });
      const owns=e=>this.drag?.canvas===canvas&&this.drag.id===e.pointerId;
      canvas.addEventListener('pointermove',e=>{
        if(!this.active||!owns(e))return;
        const a=this.drag,[u,v]=coords(e),dx=u-a.u,dy=v-a.v;
        if(!this.suppressClick&&Math.hypot(dx,dy)<4)return;
        this.suppressClick=true;
        this.view.x=a.view.x-dx/a.cell;this.view.y=a.view.y+dy/a.cell;
        this.lab.draw();
      });
      for(const name of ['pointerup','pointercancel','lostpointercapture'])
        canvas.addEventListener(name,e=>{if(owns(e))this.drag=null;});
      canvas.addEventListener('click',e=>{
        if(!this.active||!canvas.spiral||this.suppressClick)return;
        const k=canvas.spiral.pick(...coords(e));
        if(k)this.select(k);
      });
      canvas.addEventListener('keydown',e=>{
        if(!this.active||window.OCKeys.blocked(e))return;
        const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
        if(delta){
          e.preventDefault();const p=S.point(this.focus),k=S.number(p.x+delta[0],p.y+delta[1]);
          if(k<=this.n)this.select(k,true);
        }else if(['Home','End','+','=','-','0'].includes(e.key)){
          e.preventDefault();
          if(e.key==='0')$('fit').click();
          else if(e.key==='Home'||e.key==='End')this.select(e.key==='Home'?1:this.n,true);
          else this.zoom(e.key==='-'?1/1.6:1.6);
        }
      });
    }
    draw(){
      const {lab,n,view}=this,r=S.layer(n),focus=this.focus;
      // 回看到选格出现之前时暂看中心。画面、斜线与读数使用同一个选格。
      const waiting=this.c.focus>n,c=waiting?{...this.c,focus}:this.c;
      const maxZoom=this.maxZoom();
      view.zoom=Math.min(view.zoom,maxZoom);
      if(view.zoom===1)view.x=view.y=0;
      view.x=clamp(view.x,-r,r);view.y=clamp(view.y,-r,r);
      const prime=S.count(n),marked=marks(n,c);
      el('lab').classList.toggle('ps-magnified',view.zoom>1);
      $('out').disabled=view.zoom===1;$('in').disabled=view.zoom>=maxZoom;
      $('zoom').textContent=Number(view.zoom.toFixed(2))+'×';
      for(const [i,{key,canvas,curve}] of lab.views.entries()){
        if(el('lab-side-'+key).hidden)continue;
        const f=lab.study.frames[i][lab.study.t],random=i&&c.mode==='random';
        const title=!i?'质数':random?'等量随机':'模 '+c.b+' 余 '+c.residue;
        curve.title='逐圈'+(!i?'质数':random?'随机点':'同余类')+'占比';
        curve.setAttribute('aria-label',curve.title);
        el('lab-cap-'+key).textContent=title+' · 1–'+n;
        el('lab-side-'+key).querySelector('small').textContent=!i?'埃氏筛':random?'种子 '+c.seed:'白芯为质数';
        const text=f.count+' / '+n+' · '+percent(f.count,n)+(i&&!random?' · 质数 '+f.value:'');
        el('lab-data-'+key).textContent=text;
        canvas.setAttribute('aria-label',key.toUpperCase()+' 侧 '+title+'，'+text+'。方向键选格，Home 到 1，End 到末格，加减号缩放，0 复位。');
        canvas.setAttribute('aria-describedby','ps-factor ps-class');
        const box=CA.plots.surface(canvas);
        if(!box)continue;
        if(random&&(this.cache?.n!==n||this.cache.seed!==c.seed))
          this.cache={n,seed:c.seed,mask:S.sample(n,c.seed)};
        canvas.spiral=paint(box,n,c,i,view,this.cache?.mask,marked);
        CA.plots.spark(curve,lab.study.frames[i],lab.study.t,CA.plots.inks[i],[v=>v.count/v.n]);
      }
      const {x,y}=S.point(focus),f=S.factors(focus);
      $('factor').textContent=focus+' · '+(focus===1?'既非质数也非合数':S.isPrime(focus)?'质数':'合数 · '+f.parts.join(' × '));
      $('class').textContent='坐标 ('+x+', '+y+')　'+focus+' ≡ '+focus%c.b+' (mod '+c.b+')'+
        (waiting?'　暂看中心，'+this.c.focus+' 尚未展开':'');
      $('divisors').textContent='正因子（'+f.divisors.length+' 个）　'+f.divisors.join('、');
      if(document.activeElement!==$('number'))$('number').value=focus;
      if(c.line==='euler'){
        const index=marked.indexOf(focus);
        $('index').value=Math.max(0,index);
        $('term').textContent=index<0?'拖动 n 定位函数值':'n = '+index+'　→　'+focus+
          (S.isPrime(focus)?' · 质数':' · 合数')+'　前 '+(index+1)+' 项中有 '+marked.slice(0,index+1).filter(S.isPrime).length+' 个质数';
        const hits=marked.filter(S.isPrime).length;
        $('line').textContent=(marked.length?'n = 0–'+(marked.length-1)+'　质数 '+hits+' / '+marked.length+' · '+percent(hits,marked.length):
          '第一个函数值为 41，尚未展开')+'。紫框为质数，红框为合数。拖动 n 可扩至所需范围。';
      }else if(marked.length){
        const {slope,intercept:d}=S.diagonal(n,focus,c.line);
        const hits=marked.filter(S.isPrime).length;
        $('line').textContent='y = '+(slope<0?'−':'')+'x'+(d?' '+(d>0?'+':'−')+' '+Math.abs(d):'')+
          '　过选格的质数 '+hits+' / '+marked.length+' · '+percent(hits,marked.length)+'　全图 '+percent(prime,n);
      }else $('line').textContent='1 在中心，2 在右侧，逆时针向外。点格选中，再选 ↗ 或 ↘ 比较斜线。';
    }
  }
  CA.PrimeSpiralView=PrimeSpiralView;
  CA.spiralPlot={projection,paint};
})(window.CA=window.CA||{});
