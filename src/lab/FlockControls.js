(function(CA) {
  'use strict';
  const el=id=>document.getElementById(id);
  const $=id=>el('herd-'+id);
  const {W,H,unpack,maxCount}=CA.flock;
  const {spark,inks}=CA.plots;
  const press=(id,value)=>$(id).setAttribute('aria-pressed',String(value));
  class FlockControls {
    constructor(lab){
      this.lab=lab;
      this.view={zoom:1,dx:0,dy:0,trails:true,id:null};
      this.modes=new Map();
      $('flat').onclick=()=>this.dimension(false);
      $('volume').onclick=()=>this.dimension(true);
      $('spin').onclick=()=>{this.view.spin=!this.view.spin;this.lastSpin=0;lab.draw();};
      $('angle').onclick=()=>{
        const v=this.view;
        v.pitch=v.pitch<.32?1.43:v.pitch>1.1?.53:.18;
        v.spin=false;lab.draw();
      };
      for(const {canvas} of lab.views)canvas.addEventListener('keydown',e=>{
        if(!this.active||!this.view.spatial||e.ctrlKey||e.metaKey||e.altKey)return;
        const delta={a:[-15,0],d:[15,0],w:[0,12],s:[0,-12]}[e.key.toLowerCase()];
        if(!delta)return;
        e.preventDefault();CA.orbit.orbit(this.view,...delta);lab.draw();
      });
      this.gestures=lab.views.map(({canvas},i)=>new CA.flockScene.Gestures(canvas,this,i));
      $('fit').onclick=()=>{this.fit();lab.draw();};
      $('trails').onclick=()=>{this.view.trails=!this.view.trails;lab.draw();};
      $('pulse').onclick=()=>{this.disturb=true;lab.note='';this.select(null);};
      $('watch').onclick=()=>{this.disturb=false;lab.note='';lab.draw();};
      $('detail').onclick=()=>this.select(this.view.id===null?0:null);
      $('follow').onclick=()=>{
        this.view.follow=!this.view.follow;
        if(this.view.follow){
          this.view.zoom=Math.max(this.view.spatial?3.1:1.8,this.view.zoom);
          this.view.dx=this.view.dy=0;
        }else this.fit();
        lab.draw();
      };
      $('unselect').onclick=()=>this.select(null);
      $('prev').onclick=()=>this.select((this.view.id+lab.study.config.count-1)%lab.study.config.count);
      $('next').onclick=()=>this.select((this.view.id+1)%lab.study.config.count);
      $('settings').onclick=()=>lab.dialog('settings');
      $('undo').onclick=()=>lab.update({events:lab.study.config.events.slice(0,-1)});
      $('pull').oninput=()=>{$('weight').textContent=Number($('pull').value).toFixed(2);};
      $('apply').onclick=()=>{
        const count=$('count').valueAsNumber,seed=$('seed').valueAsNumber;
        if(!CA.labInteger(count,16,maxCount)||!CA.labInteger(seed,0,4294967295)){
          $('error').textContent='数量须为 16–'+maxCount+' 的整数，种子须为 0–4294967295 的整数。';
          return;
        }
        const opt={formation:$('formation').value,count,seed,pull:Number($('pull').value)};
        if(!lab.study.spec.fish)Object.assign(opt,{avoid:$('avoid').checked,rock:$('rock').checked});
        lab.close();this.view.id=null;this.fit();lab.update(opt);
      };
      $('swap').onclick=()=>lab.update({seed:(lab.study.config.seed+1)>>>0});
      $('example').onclick=()=>{
        const seed=lab.study.config.seed===33?42:33;
        lab.install(new CA.Study('fish',{seed}),120);
      };
      $('behavior').onclick=()=>{
        const mode=this.behavior();
        lab.update(mode==='完整规则'?{pull:0,avoid:true,rock:false}:
          mode==='关闭凝聚'?{pull:0,avoid:false,rock:false}:
          mode==='只对齐'?{pull:1,avoid:true,rock:true}:{pull:1,avoid:true,rock:false});
      };
    }
    get active(){return this.lab.active&&!!this.lab.study.spec.group;}
    behavior(){
      const {pull,rock,avoid}=this.lab.study.config;
      if (rock)return '绕障';
      if(!pull)return avoid?'关闭凝聚':'只对齐';
      return pull===1&&avoid?'完整规则':'自定义';
    }
    dimension(on){
      const v=this.view;
      if(!!v.spatial===on)return;
      const follow=v.follow;
      v.spatial=on;this.modes.set(this.lab.study.id,on);
      this.fit();
      if(follow){v.follow=true;v.zoom=on?3.1:1.8;}
      this.lab.draw();
    }
    smoothing(){
      return this.active&&this.lab.app.running&&this.lab.study.t>this.playFrom&&
        this.lab.study.config.count<=200&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    tick(ts){
      const v=this.view;
      if(!this.active||!v.spatial||!v.spin||this.lab.modal||document.hidden){this.lastSpin=0;return false;}
      const dt=this.lastSpin?ts-this.lastSpin:34;
      if(dt<32)return false;
      this.lastSpin=ts;v.yaw=(v.yaw+Math.min(dt,70)*.00032)%(Math.PI*2);
      return true;
    }
    fit(){
      const {spec}=this.lab.study;
      Object.assign(this.view,{zoom:1,dx:0,dy:0,follow:false,spin:false,yaw:-.38,pitch:spec.fish?.61:.42});
      this.gestures.forEach(g=>g.points.clear());
    }
    setup(){
      const spec=this.lab.study.spec;
      this.view.spatial=!!this.modes.get(this.lab.study.id);
      el('lab').classList.toggle('perspective',this.view.spatial);
      this.disturb=false;this.view.id=null;this.fit();
      el('lab').classList.toggle('collective',!!spec.group);
      $('tools').hidden=$('variants').hidden=el('lab-extra').hidden=!spec.group;
      $('inspector').hidden=true;
      el('lab-find').hidden=!!spec.group;
      $('example').hidden=!spec.fish;
      $('behavior').hidden=!!spec.fish;
      $('bird-options').hidden=!!spec.fish;
    }
    settings(){
      if(!this.active)return;
      const c=this.lab.study.config;
      for(const k of ['count','seed','formation','pull'])$(k).value=c[k];
      $('pull').oninput();$('avoid').checked=!!c.avoid;$('rock').checked=!!c.rock;
      $('error').textContent='';
    }
    select(id){
      if(id===null&&this.view.follow)this.fit();
      if(id!==null){
        this.disturb=false;
        this.lab.app.pause();this.lab.target=null;
      }
      this.view.id=id;
      this.lab.draw();
    }
    tap(canvas,side,point){
      const {study:s}=this.lab;
      this.lab.target=null;
      if(this.disturb){
        const p=canvas.projection;
        const pick=this.view.spatial?CA.orbit.pick(p,point):null;
        const data=unpack(s.frames[side][s.t].data);
        const [x,y]=(pick===null?p.world(...point):[data.x[pick],data.y[pick]]).map(Math.round);
        const events=s.config.events.filter(e=>e.at<s.t);
        if(x<0||x>W||y<0||y>H||s.t>=s.spec.limit||events.length>=32){
          this.lab.note=events.length>=32?'已有 32 次惊扰，请先撤回。':s.t>=s.spec.limit?'已经到终点，请先回看。':'请点在群体活动区域内。';
          this.lab.draw();return;
        }
        const running=this.lab.app.running;
        events.push({at:s.t,x,y});
        // 新事件从下一步起影响运动，旧的前缀仍然有效。
        s.config={...s.config,events};
        for(const series of s.frames)series.length=s.t+1;
        this.lab.note='';
        if(!running){
          if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)this.lab.advance();
          else this.lab.app.togglePlay();
        }
        this.lab.draw();return;
      }
      if(this.view.spatial){this.select(CA.orbit.pick(canvas.projection,point));return;}
      const {x,y}=unpack(s.frames[side][s.t].data);
      let best=Math.max(25,canvas.projection.scale*12),id=null;
      for(let j=0;j<x.length;j++){
        const [u,v]=canvas.projection.screen(x[j],y[j]);
        const d=Math.hypot(point[0]-u,point[1]-v);
        if(d<best){best=d;id=j;}
      }
      this.select(id);
    }
    draw(s){
      const {t,spec,config:c}=s;
      const id=this.view.id;
      const v=this.view;
      const {app}=this.lab;
      v.delay=this.smoothing()?Math.max(0,Math.min(1,1-app.acc*app.speed/1000)):0;
      press('flat',!v.spatial);press('volume',v.spatial);press('spin',v.spin);
      $('spin').hidden=$('angle').hidden=!v.spatial;
      $('angle').textContent=v.pitch<.32?'平视':v.pitch>1.1?'俯视':'斜视';
      el('lab').classList.toggle('perspective',v.spatial);
      $('inspector').hidden=id===null;
      press('follow',!!this.view.follow);
      if(id!==null)$('id').textContent='追踪 #'+(id+1);
      $('swap').textContent='种子 '+c.seed+' ↻';
      $('example').textContent=c.seed===33?'原例 42':'反例 33';
      $('behavior').textContent=this.behavior()+' ↻';
      $('fit').textContent=this.view.zoom===1?'适应':Math.round(this.view.zoom*100)+'%';
      $('undo').hidden=!c.events.length;
      press('watch',!this.disturb);press('pulse',this.disturb);press('trails',this.view.trails);press('detail',id!==null);
      el('lab').classList.toggle('show-hint',Boolean(this.lab.note||this.disturb||this.lab.target!=null));
      if(this.lab.target==null)el('lab-hint').textContent=this.lab.note||
        (this.disturb?'点按画面，惊扰两侧群体。':this.view.follow?'锁定选中个体 · 再点跟随退出':v.spatial?'拖动旋转 · 滚轮缩放 · Shift 拖移':id!==null?'白箭头为下一步朝向。':'点选个体 · 滚轮缩放 · 拖动平移');
      this.lab.views.forEach(({canvas,key,curve},i)=>{
        if(el('lab-side-'+key).hidden)return;
        const f=s.frames[i][t];
        const info=CA.flockScene.draw(canvas,s,i,this.view);
        el('lab-cap-'+key).textContent=spec.label+' '+CA.formatParameter(s.params[i],spec);
        el('lab-side-'+key).querySelector('small').textContent=(i?'可调':'基准')+' · '+(v.spatial?'3D · ':'')+c.count+(spec.fish?' 条':' 只');
        const stats='同向 P '+f.P.toFixed(3)+(spec.fish?'　环游 M '+f.M.toFixed(3):'　局部 '+f.local.toFixed(3));
        el('lab-data-'+key).textContent=stats;
        const desc=el('herd-why-'+key);
        desc.hidden=!info;
        if(info){
          const degrees=Math.atan2(Math.sin(info.angle),Math.cos(info.angle))*180/Math.PI;
          desc.textContent='#'+(id+1)+' · '+info.neighbors.length+' 邻居 · '+
            (spec.fish&&info.ns?'优先避让':((info.na?'对齐 '+info.na:'')+(info.nc&&c.pull?' 靠拢 '+info.nc:'')||'无对齐或靠拢'))+
            ' · '+(degrees>0?'右转 ':'左转 ')+Math.abs(degrees).toFixed(1)+'°';
        }
        canvas.setAttribute('aria-label',key.toUpperCase()+(v.spatial?' 组 · 3D · WASD 旋转 · ':' 组 · ')+c.count+(spec.fish?' 条鱼':' 只鸟')+' · '+stats+(info?' '+desc.textContent:''));
        spark(curve,s.frames[i],t,inks[i],[p=>p.P,spec.fish?p=>p.M:p=>p.local]);
      });
    }
  }
  CA.FlockControls=FlockControls;
})(window.CA=window.CA||{});
