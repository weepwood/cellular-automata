(function(CA) {
  'use strict';
  const el=id=>document.getElementById(id);
  const $=id=>el('lab-'+id);
  const button=(parent,text,fn)=>{
    const b=document.createElement('button');
    b.textContent=text;b.onclick=fn;parent.append(b);
    return b;
  };
  function fill(slider){
    const at=(slider.valueAsNumber-slider.min)/(slider.max-slider.min);
    slider.style.setProperty('--fill',100*at+'%');
  }
  class LabView {
    constructor(app) {
      this.app=app;
      this.sessions=new Map();
      this.active=false;
      this.views=['a','b'].map(key=>({key,canvas:$('canvas-'+key),curve:$('curve-'+key)}));
      el('open-lab').onclick=()=>{this.open();this.focusCanvas();};
    }
    start() {
      if(window.location)this.bind();
      const key=window.location?.hash.slice(1)||document.body.dataset?.initial;
      if(key==='fish'&&!window.location.hash&&document.body.dataset.view==='3d')this.flocks.modes.set(key,true);
      if(key==='eca/atlas'||key==='eca/witness'){
        this.open('eca');
        this.dialog(key.slice(4));
      }else if(key==='rd/stability'){
        this.open('rd',0);
        this.dialog('map',{multi:true});
      }else if(key==='network-bridge/post')this.openPost();
      else if(/^mobius[/][0-4]$/.test(key))this.openPaper(Number(key.at(-1)));
      else if(CA.models.has(key))this.open(key);
    }
    openPaper(n){
      const prior=this.sessions.get('mobius');
      this.open('mobius');
      if(prior?.config.b!==n){
        this.install(new CA.Study('mobius',{a:prior?.config.a??(n?0:1),b:n,cut:prior?.config.cut??'center'}),0);
      }
      this.layout(this.narrow.matches?'b':'both');
    }
    openPost(){
      const prior=this.sessions.get('network-bridge');
      if(!prior)this.sessions.set('network-bridge',new CA.Study('network-bridge',{a:3,b:5}));
      this.open('network-bridge');
      this.network.choose(1);
      this.layout(this.narrow.matches?'b':'both');
      if(prior){
        // 从展馆进入时保留此前的编辑和重做记录，邮局预设单独占一步。
        if(prior.spec.limit<CA.network.maxEdits)prior.seek(prior.spec.limit);
        else return this.network.error('编辑记录已满。请保存配方并复原，再打开小世界邮局。');
        this.network.commit({type:'preset',preset:5,seed:42});
      }
    }
    bind() {
      this.recipes=new CA.Recipes(this);
      this.drawReadout=CA.mountLabReadout(this);
      this.interval=new CA.Playback(this);
      this.selections=new Map();
      for(const id of CA.studio.order) {
        const spec=CA.models.get(id);
        const b=button($('nav'),spec.name,()=>{this.open(id);this.focusCanvas();});
        b.id='lab-go-'+id;
        const short=spec.short||CA.catalog.short[id];
        if(short){
          b.setAttribute('aria-label',spec.name);b.title=spec.name;
          const full=document.createElement('span'),brief=document.createElement('span');
          full.textContent=spec.name;brief.textContent=short;brief.className='brief';
          b.replaceChildren(full,brief);
        }
        if(spec.field)b.className='nature';
        this.selections.set(id,b);
      }
      $('nav').onkeydown=e=>{
        const popup=$('nav').hasAttribute('popover');
        const cols=Number(window.getComputedStyle?.($('nav')).getPropertyValue('--menu-cols'))||4;
        const step={ArrowLeft:-1,ArrowRight:1};
        if(popup)Object.assign(step,{ArrowUp:-cols,ArrowDown:cols});
        if(window.OCKeys.blocked(e)||!(e.key in step||e.key==='Home'||e.key==='End'))return;
        const buttons=[...this.selections.values()].filter(b=>b.clientWidth);
        if(popup)buttons.unshift($('home'));
        const i=buttons.indexOf(e.target);
        if(i<0)return;
        e.preventDefault();e.stopPropagation();
        let j=e.key==='Home'?0:e.key==='End'?buttons.length-1:i+step[e.key];
        // 最后一行可能未填满，上下循环始终留在同一列。
        if(e.key==='ArrowDown'&&j>=buttons.length)j=i%cols;
        if(e.key==='ArrowUp'&&j<0)j=i+cols*Math.floor((buttons.length-1-i)/cols);
        buttons[(j+buttons.length)%buttons.length].focus();
      };
      $('home').onclick=()=>{if(this.active)this.leave();this.app.focusWorkspace();};
      $('list').onclick=()=>this.dialog('catalog');
      $('guide').onclick=()=>this.dialog('settings');
      $('files').onclick=()=>this.dialog('storage');
      $('close').onclick=()=>this.close();
      $('dialog').oncancel=e=>{
        e.preventDefault();
        if(!this.previousTool){this.close();return;}
        // 两个工具共用一个 dialog，各自的预览和编辑节点仍在原位置。
        const {name,top,button}=this.previousTool;
        this.previousTool=null;
        this.showPanel(name);
        $('dialog').scrollTop=top;
        button.focus({preventScroll:true});
      };
      $('dialog').onclick=e=>{
        const r=$('dialog').getBoundingClientRect();
        if (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) {
          if(e.target===$('dialog'))this.close();
        }
      };
      $('focus').onclick=el('focus').onclick;
      $('reset').onclick=()=>this.install(new CA.Study(this.study.id),this.study.spec.demo??120);
      $('value').oninput=()=>this.update({b:Number($('value').value)});
      $('clock').oninput=()=>{
        this.seek(Number($('clock').value));
        this.app.routes?.signal('time');
      };
      $('120').onclick=()=>this.seek(Math.min(120,this.study.spec.limit));
      $('restore').onclick=()=>{this.seek(this.interval.active?this.interval.start:0);this.app.togglePlay();};
      $('find').onclick=()=>this.locate();
      for(const key of ['a','b','both'])$(key).onclick=()=>this.layout(key);
      this.observer=new ResizeObserver(()=>{if(this.active)this.draw();});
      for(const {canvas} of this.views) {
        this.observer.observe(canvas);
        canvas.onclick=e=>this.pickCell(canvas,e);
      }
      const background=()=>{
        if(this.active)this.app.pause();
        this.sound?.player.close();
      };
      document.addEventListener('visibilitychange',()=>{if(document.hidden)background();});
      window.addEventListener('pagehide',background);
      for(let bit=7;bit>=0;bit--){
        button($('bits'),'',()=>this.update({b:this.study.config.b^(1<<bit)}));
      }
      $('normal').onclick=()=>{this.alternate=false;this.draw();};
      $('alternate').onclick=()=>{this.alternate=true;this.draw();};
      this.flocks=new CA.FlockControls(this);
      this.fields=new CA.FieldView(this);
      this.scan=new CA.ScanPanel(this);
      this.atlas=CA.mountRuleAtlas(this);
      this.witness=CA.mountWitness(this);
      $('atlas-open').onclick=()=>this.dialog('atlas');
      $('scan').onclick=()=>this.dialog('map');
      $('map-files').onclick=()=>{this.recipes.clear();this.dialog('map');};
      CA.studio.mount(this);
      for(const key of ['a','b'])el('plot-open-'+key).onclick=()=>this.dialog('charts');
      this.chartObserver=new ResizeObserver(()=>{if(this.modal==='charts')CA.diagnostics(this.study);});
      this.chartObserver.observe(el('plot-time'));
      this.narrow=window.matchMedia('(max-width: 540px), (max-width: 700px) and (min-height: 481px)');
      this.narrow.addEventListener('change',()=>{
        if(this.active)this.layout(this.narrow.matches?this.app.routes?.side||(this.study.id==='prime-spiral'?'a':'b'):'both');
      });
    }
    open(id=this.study?.id||'fish',initialStep) {
      if(this.app.routes?.task?.entry==='grid')this.app.routes.stop('board');
      if(!this.recipes)this.bind();
      const app=this.app;
      app.pause();
      if(!this.active) {
        app.input.cancel();app.spatial.rotate(false);
        this.active=true;
        this.boardSpeed=app.speed;
        this.setSpeed(this.speed||24);
        this.visible=this.narrow.matches?(id==='prime-spiral'?'a':'b'):'both';
        this.show(true);
      }
      const s=this.sessions.get(id);
      this.install(s||new CA.Study(id),s?s.t:(initialStep??CA.models.get(id).demo??120));
    }
    show(on) {
      document.body.classList.toggle('in-lab',on);
      el('study-tools').hidden=!on;
      $('home').setAttribute('aria-pressed',String(!on));
      el('stage').hidden=on||this.app.mode==='compare';
      el('compare').hidden=on||this.app.mode!=='compare';
      for(const id of ['lab','lab-time','lab-restore'])el(id).hidden=!on;
    }
    setSpeed(n) {
      el('speed').value=n;
      el('speed').oninput({target:el('speed')});
    }
    leave() {
      this.app.routes?.stop('lab');
      this.app.pause();
      this.sound?.player.close();
      this.target=null;
      this.speed=this.app.speed;
      this.setSpeed(this.boardSpeed);
      this.active=false;
      this.show(false);
      el('pick-study').firstElementChild.textContent='实验 · 元胞棋盘';
      this.selections.forEach(b=>b.setAttribute('aria-pressed','false'));
      el("btn-step").disabled=false;
      this.app.resize();
      el('open-lab').focus();
    }
    install(s,t) {
      if(this.study?.id!==s.id)this.app.routes?.stop('lab');
      if(this.narrow.matches&&this.study?.id!==s.id){
        if(s.id==='prime-spiral')this.visible='a';
        else if(this.study?.id==='prime-spiral')this.visible='b';
      }
      this.app.pause();
      if(s.id!=='fire')this.sound?.player.close();
      this.target=null;
      this.study=s;
      el('pick-study').firstElementChild.textContent='实验 · '+s.spec.name;
      this.interval.clear();
      this.sessions.set(s.id,s);
      this.pick=null;
      this.note='';
      this.flocks.setup();
      this.fields.reset();
      this.setup();
      this.seek(t);
      this.layout(this.visible);
    }
    setup() {
      const {id,spec,config}=this.study;
      el('lab').classList.toggle('fire-lab',id==='fire');
      el('fire-tools').hidden=id!=='fire';
      if(id==='fire')this.sound??=new CA.FireSound(this);
      el('lab').classList.toggle('walk-lab',id==='random-walk');
      const grammar=id==='l-system',prime=id==='prime-spiral',network=id==='network-bridge';
      const paper=id==='mobius';
      el('lab').classList.toggle('mobius-lab',paper);
      el('mb-tools').hidden=el('mb-inspector').hidden=!paper;
      if(!paper)el('lab').classList.toggle('mb-flat',false);
      if(paper){
        this.paper??=new CA.MobiusView(this);
        this.paper.reset();
      }
      el('lab').classList.toggle('network-lab',network);
      el('net-tools').hidden=el('net-inspector').hidden=!network;
      if(network){
        this.network??=new CA.NetworkView(this);
        this.network.reset();
      }
      el('lab').classList.toggle('prime-lab',prime);
      el('ps-tools').hidden=el('ps-inspector').hidden=!prime;
      if(prime){
        this.spiral??=new CA.PrimeSpiralView(this);
        this.spiral.reset();
      }
      el('lab').classList.toggle('ls-lab',grammar);
      el('ls-tools').hidden=el('ls-inspector').hidden=!grammar;
      $('clock').setAttribute('aria-label',paper?'同步回看两侧涂色或剪开过程':network?'同步回看两侧网络编辑':grammar?'同步调节两侧代数':prime?'同步调节整数螺旋圈数':'同步回看');
      if(grammar){
        this.lsystem??=new CA.LSystemView(this);
        this.lsystem.reset();
      }
      el('walk-tools').hidden=el('walk-results').hidden=id!=='random-walk';
      if(id==='random-walk'){
        this.walk??=new CA.WalkView(this);
        this.walk.reset();
      }
      for(const {key,curve,canvas} of this.views){
        if(!paper&&canvas.getAttribute('aria-describedby')?.startsWith('mb-'))canvas.removeAttribute('aria-describedby');
        if(!network&&canvas.getAttribute('aria-describedby')==='net-selection net-notice')canvas.removeAttribute('aria-describedby');
        if(!prime&&canvas.getAttribute('aria-describedby')==='ps-factor ps-class'){
          delete canvas.spiral;
          canvas.removeAttribute('aria-describedby');
        }
        curve.title=grammar?'逐代线段数':id==='random-walk'?(key==='a'?'A 是否已回过家':'B 累计回返频率'):'';
        curve.setAttribute('aria-label',curve.title||'指标变化');
      }
      if(!spec.group)for(const {key} of this.views) {
        $('side-'+key).querySelector('small').textContent=key==='a'?'基准':'可调';
        const why=el('herd-why-'+key);
        why.hidden=true;
        why.textContent='';
      }
      $('question').textContent=spec.title;
      $('label').textContent='B · '+spec.label;
      $('help').textContent=spec.help+(spec.group?' 3D 使用同一平面轨迹，另按编号、种子和步数生成高度。纵深仅供观察，不影响邻域与指标。拖动旋转，Shift 拖移，滚轮缩放，聚焦画布后用 WASD 旋转。点个体可追踪，惊扰优先命中个体，其余位置投到中平面。':'');
      for (const [key,b] of this.selections) b.setAttribute('aria-pressed',String(key===id));
      this.alternate=false;
      $('plot').hidden=id!=='eca'&&id!=='map';
      $('normal').textContent=id==='eca'?'活格':'时间序列';
      $('alternate').textContent=id==='eca'?'来源着色':'蛛网图';
      $('bits').hidden=$('atlas-open').hidden=id!=='eca';
      this.fields.setup();
      $('presets').replaceChildren();
      for(const [name,value] of spec.presets)button($('presets'),name,()=>this.update({b:value}));
      if(id==='rd')for(const [name] of spec.styles)
        button($('presets'),name,()=>this.update(spec.patch(name)));
      Object.assign($('value'),{min:spec.min,max:spec.max,step:spec.step,value:config.b});
      $('clock').max=spec.limit;
      this.sync();
    }
    sync() {
      const {spec,config,id}=this.study;
      $('value').value=config.b;
      fill($('value'));
      $('number').textContent=CA.formatParameter(config.b,spec);
      if(id==='eca') for(let i=0;i<8;i++) {
        const b=$('bits').children[7-i],on=config.b>>i&1;
        b.textContent=i.toString(2).padStart(3,'0')+' → '+on;
        b.setAttribute('aria-pressed',String(!!on));
      }
      if(id==='rd'){
        el('field-feed').value=config.feed;
        fill(el('field-feed'));
        el('field-F').textContent=config.feed.toFixed(4);
        for(const [i,b] of Array.from($('presets').children).entries()){
          const [,feed,k,key,bias]=spec.styles[i];
          b.setAttribute('aria-pressed',String(config.b===k&&config.feed===feed&&config.style===key&&config.bias===bias));
        }
        return;
      }
      for(const [i,b] of Array.from($('presets').children).entries())
        b.setAttribute('aria-pressed',String(spec.presets[i][1]===config.b));
    }
    update(patch,target=this.target??this.study.t) {
      const next=this.study.change(patch);
      this.study=next;this.sessions.set(next.id,next);
      this.pick=null;this.note='';this.fields.match=null;this.sync();
      this.seek(target);
    }
    layout(key) {
      if(this.visible!==key)this.sound?.player.stop();
      this.visible=key;
      this.flocks.gestures.forEach(g=>g.points.clear());
      for(const k of ['a','b','both'])$(k).setAttribute('aria-pressed',String(k===key));
      for(const {key:k} of this.views)$('side-'+k).hidden=key!=='both'&&k!==key;
      this.draw();
    }
    focusCanvas() {
      const side=this.study.id==='network-bridge'?this.network.side:this.visible==='b'?1:0;
      this.views[side].canvas.focus();
    }
    seek(t) {
      this.app.pause();
      this.fields.match=null;
      this.target=this.study.seek(t,8)?null:t;
      this.draw();
    }
    tick(ts) {
      const moved=this.flocks.tick(ts);
      if(this.target==null||this.modal)return moved;
      if(this.study.seek(this.target,9))this.target=null;
      return true;
    }
    prepare() {
      this.fields.match=null;
      this.target=null;
      const from=this.interval.play(this.study.t,this.study.spec.limit);
      if(from!==this.study.t)this.seek(from);
      this.flocks.playFrom=this.study.t;
    }
    advance(action) {
      this.fields.match=null;
      const s=this.study;
      this.target=null;
      const t=action==='restart'?0:action==='back'?Math.max(0,s.t-1):this.interval.next(s.t,s.spec.limit,this.app.running);
      if(!this.app.running&&t!==s.t)this.app.routes?.signal('time');
      if(t<s.t)this.flocks.playFrom=t;
      s.seek(t);
      if(this.app.running&&s.id==='fire'&&this.sound.player.ready)
        this.sound.player.advance(this.sound.current(),this.app.speed,this.interval);
      if(t===s.spec.limit&&!this.interval.active)this.app.pause();
    }
    locate() {
      if(this.study.id==='random-walk')return this.walk.locate();
      const s=this.study,old=s.t;
      s.seek(s.spec.limit);
      const found=s.id==='eca'?s.diff?.t:s.frames[1][s.t].first;
      this.pick=s.diff;
      this.note=found==null?'在 '+s.spec.limit+' 步内未出现差异。':'';
      this.seek(found??old);
    }
    pickCell(canvas,e) {
      if(this.study.id==='l-system')return this.lsystem.pick(this.views[1].canvas===canvas?1:0,e);
      if(this.study.id!=='eca')return;
      const r=canvas.getBoundingClientRect(),{dx,x0,y0}=canvas.origin;
      const x=Math.floor((e.clientX-r.left-x0)/dx),t=Math.floor((e.clientY-r.top-y0)/dx);
      this.app.pause();
      this.pick=x>=0&&x<=256&&t>=0&&t<=this.study.t?{x,t}:null;
      this.draw();
    }
    draw() {
      const s=this.study;
      if(!this.active||!s)return;
      const {id,spec,t}=s;
      this.interval.draw(s);
      $('step').textContent=id==='network-bridge'?'编辑 '+t+'/'+spec.limit:'第 '+t+(id==='l-system'?' 代':id==='prime-spiral'?' 圈':' 步');
      $('clock').value=this.target??t;
      el('back').disabled=t===0;
      el('btn-step').disabled=t>=spec.limit;
      this.drawReadout(s);
      if(id==='fire')this.sound.draw();
      if(spec.field)return this.fields.draw();
      if(id==='mobius'){
        $('hint').textContent=spec.guide;
        return this.paper.draw();
      }
      if(id==='network-bridge'){
        $('hint').textContent=spec.guide;
        return this.network.draw();
      }
      if(id==='prime-spiral'){
        $('hint').textContent=spec.guide;
        return this.spiral.draw();
      }
      if(id==='random-walk')return this.walk.draw();
      if(id==='l-system'){
        $('hint').textContent=spec.guide;
        return this.lsystem.draw();
      }
      if(!spec.group)$('find').textContent=id==='map'?'B 首次分离':'定位首差';
      $('hint').textContent=this.target!=null?'正在重算至第 '+this.target+' 步…':
        this.note||(id==='eca'&&s.diff&&s.diff.t<=t?'第 '+s.diff.t+' 步首次不同，点格子查看上一行。':
        id==='map'?'实线与白色虚线只差千万分之一。距离超过 0.01 时标记分离。':spec.guide);
      if(spec.group)return this.flocks.draw(s);
      $('normal').setAttribute('aria-pressed',String(!this.alternate));
      $('alternate').setAttribute('aria-pressed',String(this.alternate));
      if(id==='eca')for(const [j,button] of [...$('bits').children].entries()){
        button.style.color=this.alternate&&button.getAttribute('aria-pressed')==='true'?CA.plots.sources[7-j]:'';
      }
      if(this.alternate&&!this.note)$('hint').textContent=id==='eca'?'按上一行的三格组合着色 · 点格查来源':'向上或向下到曲线，再水平回到对角线 · 近 48 步';
      this.views.forEach(({key,canvas,curve},i)=>{
        if($('side-'+key).hidden)return;
        $('cap-'+key).textContent=spec.label+' '+CA.formatParameter(s.params[i],spec);
        const data=CA.plots.draw(canvas,s,i,this.pick,this.alternate);
        $('data-'+key).textContent=data;
        canvas.setAttribute('aria-label',key.toUpperCase()+' 组 '+data);
        CA.plots.spark(curve,s.frames[i],t,CA.plots.inks[i],[f=>id==='eca'?f.count/257:f.distance]);
      });
    }
    showPanel(name){
      this.modal=name;
      for(const tab of ['settings','catalog','storage','charts','map','atlas','witness'])$(tab).hidden=tab!==name;
      $('heading').textContent={settings:this.study?.spec.name+' · 实验原理',catalog:'秩序与混沌 · 实验库',atlas:'一维元胞 · 规则图鉴',witness:'给隐形开关找证人',storage:'保存与恢复配方',map:this.study?.spec.name+' · 参数地图',charts:this.study?.spec.name+' · 指标对照'}[name];
      $('dialog').dataset.page=name;
    }
    dialog(name,options) {
      if(name!=='atlas')this.app.routes?.stop('lab-dialog');
      this.app.pause();
      if(this.modal==='map')this.scan.close();
      // 打开面板时固定已展示的逻辑步，避免保存期间游标漂移。
      if(this.target!=null){this.target=null;this.draw();}
      const nested=this.modal==='atlas'&&name==='witness'||this.modal==='witness'&&name==='atlas';
      this.previousTool=nested?{name:this.modal,top:$('dialog').scrollTop,
        button:el(this.modal==='atlas'?'atlas-witness':'witness-atlas')}:null;
      this.showPanel(name);
      if(name==='settings'){this.flocks.settings();this.fields.settings();}
      if(name==='storage')this.recipes.attempt(()=>this.recipes.refresh());
      if(!$('dialog').open)$('dialog').showModal();
      else $('close').focus({preventScroll:true});
      $('dialog').scrollTop=0;
      if(name==='map')this.scan.open(options);
      if(name==='atlas'){this.atlas.open(options);el('atlas-filter').focus({preventScroll:true});}
      if(name==='witness'){this.witness.open(options);el('witness-first').focus({preventScroll:true});}
      if(name==='catalog')CA.studio.catalog(this);
      if(name==='charts')CA.diagnostics(this.study);
    }
    close() {
      this.app.routes?.stop('lab-dialog');
      if(this.modal==='map')this.scan.close();
      this.previousTool=null;
      this.modal=null;
      this.recipes.clear();
      $('dialog').close();
      this.app.restoreWorkspace();
    }
  }
  CA.LabView=LabView;
})(window.CA=window.CA||{});
