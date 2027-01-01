(function(CA){
  'use strict';
  const el=id=>document.getElementById(id),$=id=>el('field-'+id);
  const pressed=(node,on)=>node.setAttribute('aria-pressed',String(on));
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const next=(a,x)=>a[(a.indexOf(x)+1)%a.length];
  class FieldView{
    constructor(lab){
      this.lab=lab;
      $('probe').onclick=()=>this.mode(false);
      $('seed').onclick=()=>this.mode(true);
      $('undo').onclick=()=>{
        const {id,config:{events}}=lab.study;
        lab.update({events:id==='brain'?events.slice(0,-1):events.filter(e=>e.at!==events[events.length-1].at)});
      };
      $('origin').onclick=()=>{
        const list=lab.study.spec.starts||(lab.study.id==='rd'?['scatter','center','empty']:lab.study.id==='snow'?['single','pair','empty']:['single','pair','bar']);
        lab.update({start:next(list,lab.study.config.start)});
      };
      $('stage').onclick=()=>lab.update({stage:next(['','rich','poor'],lab.study.config.stage)});
      $('match').onclick=()=>this.equal();
      $('pin').onclick=()=>{
        const {id,config:c}=lab.study;
        lab.update(id==='rd'?{a:c.b,feedA:c.feed,biasA:c.bias,styleA:c.style}:{a:c.b});
      };
      $('bias').oninput=()=>$('strength').textContent=Number($('bias').value).toFixed(3);
      $('apply').onclick=()=>{lab.close();lab.update({bias:Number($('bias').value)});};
      $('feed').oninput=()=>lab.update({feed:Number($('feed').value)});
      $('brush').onclick=()=>{
        const s=lab.study,c=s.config;
        s.config={...c,brush:next([1,2,3,4,5],c.brush),events:c.events.map(e=>({r:c.brush,...e}))};
        lab.draw();
      };
      $('random').onclick=()=>{
        const seed=(lab.study.config.seed+1)>>>0;
        if(lab.study.id==='brain')this.brain.seed('random',seed);
        else lab.update({seed});
      };
      $('picture').onclick=()=>this.picture();
      $('minus').onclick=()=>this.zoom(.8);
      $('plus').onclick=()=>this.zoom(1.25);
      $('fit').onclick=()=>{this.fit();lab.draw();};
      for(const {canvas} of lab.views)this.bind(canvas);
    }
    get active(){return this.lab.active&&this.lab.study?.spec.field;}
    reset(){cancelAnimationFrame(this.basinFrame);this.match=null;this.v={zoom:1,x:0,y:0,layer:0,seed:false,pick:null};}
    fit(){
      const reset=this.v.seed&&this.lab.study.id==='lorenz'?0:undefined;
      Object.assign(this.v,{zoom:1,x:0,y:0,yaw:reset,pitch:reset});
    }
    mode(seed){
      this.v.seed=seed;this.v.pick=null;
      if(seed&&this.lab.study.id==='lorenz'){
        this.v.layer=0;this.v.yaw=this.v.pitch=0;
      }
      if(seed&&this.match)this.match=null;
      if(this.lab.study.id==='snow'&&this.v.layer===3)this.v.layer=0;
      this.lab.note='';this.lab.draw();
    }
    settings(){
      const {id,config}=this.lab.study;
      $('options').hidden=id!=='rd';
      if(id!=='rd')return;
      $('bias').value=config.bias;$('bias').oninput();
    }
    setup(){
      const {study:s}=this.lab;
      const on=!!s.spec.field;
      el('lab').classList.toggle('in-field',on);
      el('lab').classList.toggle('brain-lab',s.id==='brain');
      el('brain-tools').hidden=s.id!=='brain';
      $('origin').hidden=s.id==='brain';
      if(s.id==='brain')this.brain??=new CA.brainView.Controls(this);
      el('lab').classList.toggle('sand-lab',s.id==='sand');
      el('sand-ledger').hidden=s.id!=='sand';
      if(s.id==='sand')this.ledger??=new CA.SandLedger(this.lab);
      for(const id of ['tools','actions'])$(id).hidden=!on;
      $('reaction').hidden=$('brush').hidden=s.id!=='rd';
      el('lab').classList.toggle('chemistry',s.id==='rd');
      if(!on)return;
      if(s.id==='magnet'){
        const view=this.v;
        const paint=()=>{
          if(!this.active||view!==this.v||view.layer!==2)return;
          const done=CA.chaosArt.build(6);
          this.lab.draw();
          if(!done)this.basinFrame=requestAnimationFrame(paint);
        };
        view.prepare=()=>{
          cancelAnimationFrame(this.basinFrame);
          if(CA.chaosArt.progress()<1)this.basinFrame=requestAnimationFrame(paint);
        };
      }
      $('layers').replaceChildren();
      s.spec.layers.forEach((name,i)=>{
        const b=document.createElement('button');b.textContent=name;
        b.onclick=()=>{
          this.v.layer=i;this.v.pick=null;this.v.seed=false;
          if(i===2)this.v.prepare?.();
          this.lab.note='';this.lab.draw();
        };
        $('layers').append(b);
      });
      $('stage').hidden=$('match').hidden=s.id!=='snow';
      $('random').hidden=s.id==='snow';
      $('seed').textContent=s.spec.action||'播种';
      $('undo').textContent=s.spec.action?'撤回'+s.spec.action:'撤回播种';
      el('lab-find').hidden=true;
    }
    equal(){
      const lab=this.lab,s=lab.study;
      lab.app.pause();lab.target=null;
      if(this.match){this.match=null;lab.draw();return;}
      const [a,b]=s.frames.map(series=>series[s.t].area);
      let at=s.t;
      const k=a>b?0:1,goal=Math.min(a,b);
      for(let t=s.t-1;t>=0;t--){
        if(Math.abs(s.frames[k][t].area-goal)<Math.abs(s.frames[k][at].area-goal))at=t;
      }
      const copy=new CA.Study(s.id,s.config);copy.seek(at);
      this.match={k,copy};this.v.seed=false;lab.layout('both');
    }
    side(i){return this.match?.k===i?this.match.copy:this.lab.study;}
    zoom(factor,proj,point){
      const v=this.v,z=clamp(v.zoom*factor,.5,6);
      if(proj){
        const delta=(1-z/v.zoom)/proj.base;
        v.x+=(point[0]-proj.x0)*delta;
        v.y+=(point[1]-proj.y0)*delta;
      }
      v.zoom=z;this.bound();this.lab.draw();
    }
    bound(){
      const v=this.v,m=this.lab.study.spec.size*.45*v.zoom;
      v.x=clamp(v.x,-m,m);v.y=clamp(v.y,-m,m);
    }
    bind(c){
      const xy=e=>{const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
      const pos=e=>c.fieldProjection.world(...xy(e));
      let down=null;
      const stroke=e=>{
        if(this.lab.study.id==='brain'){
          // 按经过的有效格去重。反复描同一格或移出画布不能耗掉后半笔的额度。
          const {size,valid}=this.lab.study.spec;
          const [x,y]=pos(e),[u,v]=down.last??down.points[0];
          down.last=[x,y];
          down.seen??=new Set(valid(u,v)?[v*size+u]:[]);
          const dx=x-u,dy=y-v,wide=Math.abs(dx)>=Math.abs(dy);
          // 长轴每步恰好走一格，跳过整段在盘外的采样。
          const start=wide?u:v,delta=wide?dx:dy,steps=Math.abs(delta);
          const enter=delta>0?-start:start-size+1,end=Math.min(steps,enter+size-1);
          for(let j=Math.max(1,enter);j<=end;j++){
            const col=Math.round(u+dx*j/steps),row=Math.round(v+dy*j/steps),i=row*size+col;
            if(!valid(col,row)||down.seen.has(i))continue;
            down.seen.add(i);
            down.points.push([col,row]);
          }
          return;
        }
        if(this.lab.study.id!=='rd'||down.points.length>=48)return;
        const p=xy(e),a=down.prev,proj=c.fieldProjection;
        const steps=Math.floor(Math.hypot(p[0]-a[0],p[1]-a[1])/(proj.z*this.lab.study.config.brush));
        if(!steps)return;
        for(let j=1;j<=steps&&down.points.length<48;j++)
          down.points.push(proj.world(a[0]+(p[0]-a[0])*j/steps,a[1]+(p[1]-a[1])*j/steps));
        down.prev=p;
      };
      c.addEventListener('wheel',e=>{
        if(!this.active||e.ctrlKey||e.metaKey)return;
        e.preventDefault();this.zoom(e.deltaY<0?1.14:1/1.14,c.fieldProjection,xy(e));
      },{passive:false});
      c.addEventListener('pointerdown',e=>{
        if(!this.active||e.button!==0)return;
        if(!e.isPrimary){down=null;return;}
        if(!c.fieldProjection)return;
        if(this.v.seed&&this.lab.study.id==='brain'){
          this.lab.app.pause();this.lab.target=null;
        }
        c.setPointerCapture(e.pointerId);
        down={id:e.pointerId,study:this.lab.study,spin:this.lab.study.id==='lorenz'&&this.v.layer!==2&&!e.shiftKey,
          yaw:this.v.yaw??-.27,pitch:this.v.pitch??.16,prev:xy(e),p:xy(e),x:this.v.x,y:this.v.y,drag:false,points:[pos(e)],view:this.v};
      });
      const current=e=>down?.id===e.pointerId&&this.active&&this.v===down.view&&this.lab.study===down.study;
      c.addEventListener('pointermove',e=>{
        if(!current(e))return;
        const [x,y]=xy(e),dx=x-down.p[0],dy=y-down.p[1];
        if(Math.hypot(dx,dy)<4&&!down.drag)return;
        down.drag=true;
        if(this.v.seed){
          stroke(e);
          return;
        }
        if(down.spin){
          this.v.yaw=down.yaw+dx*.008;this.v.pitch=clamp(down.pitch+dy*.008,-1.56,1.56);
          this.lab.draw();return;
        }
        this.v.x=down.x+dx/c.fieldProjection.base;
        this.v.y=down.y+dy/c.fieldProjection.base;this.bound();this.lab.draw();
      });
      window.addEventListener('blur',()=>{down=null;});
      const cancel=e=>{if(down?.id===e.pointerId)down=null;};
      c.addEventListener('pointercancel',cancel);
      c.addEventListener('lostpointercapture',cancel);
      c.addEventListener('pointerup',e=>{
        if(!current(e))return;
        if(this.v.seed&&this.lab.study.id==='brain')stroke(e);
        const start=down;down=null;
        if(this.v.seed)this.tap(start.points);
        else if(!start.drag)this.tap([pos(e)]);
      });
      c.addEventListener('keydown',e=>{
        if(!this.active||e.ctrlKey||e.metaKey||e.altKey)return;
        const n=this.lab.study.spec.size,m=Math.floor(n/2);
        const [x,y]=this.v.pick||[m,m];
        const delta={KeyW:[0,-1],KeyS:[0,1],KeyA:[-1,0],KeyD:[1,0]}[e.code];
        if(delta){
          const p=[x+delta[0],y+delta[1]];
          if(this.lab.study.spec.valid(...p)){this.v.pick=p;this.lab.draw();}
        }else if(e.key==='Enter')this.tap([[x,y]]);
        else if(['+','=','-'].includes(e.key))this.zoom(e.key==='-'?.8:1.25);
        else return;
        e.preventDefault();
      });
    }
    tap(points){
      const l=this.lab,s=l.study;
      points=points.filter(p=>s.spec.valid(...p));
      l.app.pause();l.target=null;l.note='';
      if(!points.length){this.v.pick=null;l.note='请在有效范围内操作';}
      else if(s.id==='snow'&&this.v.layer===3)l.note='切回平面图层可探测格值';
      else if(!this.v.seed)this.v.pick=points[0];
      else if(s.id==='brain'){
        try{CA.brain.paint(s,points,this.v.pen??CA.brain.ON);}
        catch{l.note='画笔最多记录 128 笔、4096 格，请撤回后再试。';}
      }
      else if(s.t===s.spec.limit)l.note='已到终点，请先回看';
      else{
        // at=t 在 t → t+1 才生效。回到 t 后重新落笔时，旧的这一笔仍属于未来。
        const events=s.config.events.filter(e=>e.at<s.t);
        if(events.length+points.length>96)l.note='最多记录 96 个操作点，请撤回后重试';
        else{
          for(const [x,y] of points)events.push(s.id==='rd'?{at:s.t,x,y,r:s.config.brush}:{at:s.t,x,y});
          // 原历史前缀有效。切断同一游标之后的检查点再继续。
          s.config={...s.config,events};
          s.history.truncate();
          l.advance();
        }
      }
      l.draw();
    }
    draw(){
      const lab=this.lab,s=lab.study,c=s.config,v=this.v;
      if(s.id==='sand')this.ledger.draw(s);
      if(s.id==='brain')this.brain.draw(c,v);
      pressed($('probe'),!v.seed);pressed($('seed'),v.seed);
      [...$('layers').children].forEach((b,i)=>pressed(b,i===v.layer));
      $('fit').textContent=Math.round(100*v.zoom)+'%';
      $('brush').textContent='半径 '+(c.brush||1)+' ↻';
      $('random').hidden=(s.spec.chaos&&!s.spec.random)||s.id==='snow'||(s.id==='sand'&&c.start!=='rough');
      $('origin').textContent=(s.spec.labels?.[c.start]||{flat:'平底',rough:'随机底',apart:'随机相位',together:'同相起点',scatter:'散布',center:'中心',single:'单核',pair:'双核',bar:'线核',empty:'空场'}[c.start])+' ↻';
      $('stage').textContent=({'':'恒定供给',rich:'60 步后增供',poor:'60 步后减供'}[c.stage]||'')+' ↻';
      $('random').textContent=s.id==='brain'?'随机播种 ↻':'种子 '+c.seed+' ↻';
      $('random').title=s.id==='brain'?'当前种子 '+c.seed+'，换种子会清除画笔，回到第 0 步':'';
      $('match').textContent=this.match?'同步时间':'近等面积';
      $('undo').hidden=!c.events.length;
      const hint=el('lab-hint');
      const mapProgress=s.id==='magnet'&&v.layer===2&&CA.chaosArt.progress()<1;
      const legend=mapProgress?'正在计算落点图 '+Math.floor(100*CA.chaosArt.progress())+'%':s.spec.hints?.[v.layer]||{'变化':'V 比上一步增加为青，减少为红','生长前沿':'近 12 步新增 · 越亮越新','时空环':'外新内旧 · 近 90 步 · 红慢青快','邻域':s.id==='particles'?'点选粒子 · 青线吸引，红线排斥':'点选时钟观察邻域'}[s.spec.layers[v.layer]];
      hint.textContent=lab.target!=null?'正在重算至第 '+lab.target+' 步…':lab.note||(this.match?'按最近冻结面积比较 · 拨动时间轴恢复同步':
        v.seed?s.spec.hint||(s.id==='rd'?'点击或拖绘 · A/B 同步播种':'两侧同步播种 · 下一步生效'):s.id==='snow'&&v.layer===3?'高度代表冻结时刻 · 越晚越高':legend||'点选取样 · 滚轮缩放 · 拖动平移');
      lab.views.forEach(({key,canvas,curve},i)=>{
        const card=el('lab-side-'+key);if(card.hidden)return;
        const study=this.side(i),{t,spec}=study,f=study.history.current[i];
        el('lab-cap-'+key).textContent=s.id==='rd'?spec.caption(c,i):
          spec.label+' '+CA.formatParameter(s.params[i],spec);
        card.querySelector('small').textContent=(i?'可调':'基准')+' · 第 '+t+' 步';
        CA.fieldSurface.draw(canvas,study,i,v);
        const info=spec.measure(f);
        let text=s.id==='snow'?'冻结 '+info.area+'　暴露边 '+info.edges:
          '粒子 '+info.area+'　回转半径 '+info.value.toFixed(1)+(f.stopped?' · 已到边界':'');
        if(spec.summary)text=spec.summary(f);
        if(s.id==='rd')text='覆盖 '+(info.value*100).toFixed(1)+'%　平均 V '+info.mean.toFixed(3)+'　间距 '+(info.spacing?info.spacing.toFixed(1):'—');
        if(v.pick){
          const [x,y]=v.pick;
          text=spec.chaos?canvas.fieldProjection?.readout||text:'('+x+', '+y+')　'+spec.probe(f,y*spec.size+x,c,t,i);
        }
        el('lab-data-'+key).textContent=text;
        canvas.setAttribute('aria-label',spec.name+' '+key+' '+text+'，WASD 移动，回车确认');
        const max=Math.max(1,...s.frames.map(row=>row.slice(0,s.t+1).reduce((hi,f)=>Math.max(hi,f.value),0)));
        curve.title=spec.metric+'随时间变化';
        CA.plots.spark(curve,study.frames[i],t,CA.plots.inks[i],[m=>m.value/max]);
      });
    }
    picture(){
      const {study:s}=this.lab;
      const out=document.createElement('canvas');out.width=1920;out.height=1080;
      const g=out.getContext('2d');g.fillStyle='#0c141b';g.fillRect(0,0,1920,1080);
      const label=(txt,x,y,color,size)=>{g.fillStyle=color;g.font='500 '+size+'px sans-serif';g.fillText(txt,x,y);};
      label('秩序与混沌   /   '+s.spec.name+'    ·    '+s.spec.layers[this.v.layer],40,56,'#e8f7ff',30);
      label(s.spec.describe(s.config)+(s.spec.chaos&&!s.spec.random?'':'    ·    种子 '+s.config.seed)+'    ·    '+(s.spec.action||'播种')+' '+s.config.events.length,40,1039,'#a1b8c7',23);
      for(const i of [0,1]){
        const x=40+i*936,study=this.side(i),color=CA.plots.inks[i];
        const c=document.createElement('canvas');c.style.cssText='position:fixed;left:-3000px;top:0;width:904px;height:822px';
        document.body.append(c);
        try{CA.fieldSurface.draw(c,study,i,{...this.v,exporting:true});g.drawImage(c,x,133,904,822);}
        finally{c.remove();}
        const caption=s.id==='rd'?s.spec.caption(s.config,i):s.spec.label+' '+CA.formatParameter(s.params[i],s.spec);
        label((i?'B':'A')+'    '+caption+'   ·   第 '+study.t+' 步',x,105,color,24);
        const m=study.frames[i][study.t];
        label(s.spec.metric+' '+Number(m.value.toFixed(3))+(s.id==='snow'?'   ·   暴露边 '+m.edges:''),x,991,color,22);
      }
      const a=document.createElement('a');a.download=s.id+'-'+s.t+'.png';a.href=out.toDataURL();a.click();
    }
  }
  CA.FieldView=FieldView;
})(window.CA=window.CA||{});
