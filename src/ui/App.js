/** 连接引擎、视口和控件。屏幕尺寸变化只触发渲染，不更改逻辑棋盘。 */
(function (CA) {
  'use strict';
  const $ = id => document.getElementById(id);

  class App {
    constructor() {
      const [w,h] = this.boardSize();
      this.automaton = new CA.Automaton(w,h,CA.RuleRegistry.create('life'));
      this.sample();
      this.mode = 'flat';
      this.time = new CA.Timeline(this.automaton);
      this.renderer = new CA.Renderer($('ca-canvas'));
      this.speed = Number($('speed').value);
      this.running = false;
      this.panMode = false;
      this.rules = new CA.RuleControls(this);
      this.patterns = new CA.PatternControls(this);
      this.files = new CA.Files(this);
      this.spatial = new CA.Spatial(this);
      this.space = this.spatial.cameras.relief;
      this.compare = new CA.CompareView(this);
      this.bindPanel();
      this.bindControls();
      this.plane=new CA.PlaneView(this);
      this.input = new CA.Pointer(this);
      this.lab=new CA.LabView(this);
      this.challenges=CA.mountChallenges?CA.mountChallenges(this):null;
      this.resize();
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe($('stage'));
      this.observer.observe($('view-a'));
      this.observer.observe($('view-b'));
      window.addEventListener('resize', () => this.resize());
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    get isVolume() { return this.mode==='space' && this.spatial.kind==='volume'; }
    get session() { return this.isVolume ? this.spatial.timeline : this.time; }

    focusWorkspace() {
      if (this.lab.active) this.lab.focusCanvas();
      else $(this.mode==='compare'?'btn-play':'ca-canvas').focus();
    }
    restoreWorkspace() {
      // 原生 dialog 通常会还焦。深链接、已隐藏的发起按钮、iframe 需要后备目标。
      const active=document.activeElement;
      if (!active || active===document.body || active===$('museum-frame') ||
          !active.getClientRects?.().length) this.focusWorkspace();
    }
    boardSize() {
      const {width,height} = $('stage').getBoundingClientRect();
      const factor = Number($('resolution').value) || 1;
      const dense=width>=980&&height>=480;
      const size = Math.max(5.5,Math.min(dense?9:13,Math.sqrt(width*height/(dense?9200:4400))))*factor;
      // 在相近的行列数中选择最接近窗口比例的组合，避免适应窗口时留白。
      const ideal = Math.max(1,Math.round(width/size));
      let best = [ideal,Math.max(1,Math.round(height/size))], score = Infinity;
      for (let cols=Math.max(1,ideal-2);cols<=ideal+2;cols++) {
        const rows = Math.max(1,Math.round(cols*height/width));
        const error = Math.abs(1-width*rows/(height*cols)) + .001*Math.abs(cols-ideal);
        if (error<score) { best = [cols,rows]; score = error; }
      }
      return best[0]*best[1]>CA.Experiment.MAX_CELLS ? [160,100] : best;
    }

    sample() {
      this.isSample = true;
      const {grid,width,height} = this.automaton;
      const cx = Math.floor(width/2), cy = Math.floor(height/2);
      const stamp = (name,dx,dy,sx=1,sy=1)=>{
        const cells = CA.Templates.find(t=>t.id===name).cells;
        const r = name==='pulsar' ? 6 : 1;
        for (const [x,y] of cells) grid.set(cx+dx+sx*(x-r),cy+dy+sy*(y-r),1);
      };
      stamp('pulsar',0,0);
      const horizontal = width>=height;
      const long = horizontal ? width : height;
      const short = horizontal ? height : width;
      for (const sign of [-1,1]) {
        if (long>=53) stamp('pulsar',horizontal?sign*18:0,horizontal?0:sign*18);
        if (short>=51) stamp('pulsar',horizontal?0:sign*17,horizontal?sign*17:0);
        for (const other of [-1,1]) {
          const d = Math.max(9,Math.min(15,Math.floor(short*.31)));
          stamp('glider',sign*d,other*d,sign,other);
          if (long>=72) stamp('glider',sign*(horizontal?32:8),other*(horizontal?8:32),sign,other);
        }
      }
    }

    bindPanel() {
      const panel = $('panel');
      const tabs = {rules:'panel-toggle',patterns:'patterns-toggle',files:'files-toggle'};
      const show = tab=>{
        this.files.cancel();
        this.activeTab = tab;
        if(window.location)$('lab-name').parentElement.inert=!!tab;
        panel.classList.toggle('gallery',tab==='patterns');
        panel.hidden = $('shade').hidden = !tab;
        $('main').inert = $('header').inert = !!tab;
        for (const [id,toggle] of Object.entries(tabs)) {
          $(id).hidden = id!==tab;
          $('tab-'+id).setAttribute('aria-pressed',String(id===tab));
          $(toggle).setAttribute('aria-expanded',String(id===tab));
        }
        if (!tab) return;
        this.input.cancel();
        this.pause();
        panel.scrollTop = 0;
        if (tab==='patterns') this.patterns.open();
        if (tab==='rules' && this.isVolume) this.spatial.rules();
        if (tab==='files') this.files.tryAction(()=>this.files.refresh());
        $('tab-'+tab).focus();
      };
      for (const [id,toggle] of Object.entries(tabs)) {
        $(toggle).onclick = $('tab-'+id).onclick = ()=>show(id);
      }
      this.closeSheet = ()=>{
        if (!this.activeTab) return;
        const opener = tabs[this.activeTab];
        show(null);
        $(opener).focus();
      };
      $('close-panel').onclick = $('shade').onclick = this.closeSheet;
      panel.setAttribute('role','dialog');
      panel.setAttribute('aria-modal','true');
      show(null);
    }

    changeMode(mode) {
      if (mode===this.mode) return;
      if(mode==='plane'||this.mode==='plane')this.pause();
      this.input.cancel();
      this.spatial.keepName();
      if (mode==='compare' || this.mode==='compare' || this.isVolume || this.spatial.kind==='volume') this.pause();
      this.spatial.rotate(false);
      this.mode = mode;
      document.body.classList.toggle('unbounded',mode==='plane');
      if(mode==='plane')this.plane.enter();
      document.body.classList.toggle('spatial',mode==='space');
      document.body.classList.toggle('comparing',mode==='compare');
      $('stage').hidden = mode==='compare';
      $('compare').hidden = mode!=='compare';
      this.spatial.sync();
      for (const id of ['flat','plane','space','compare']) {
        $('mode-'+id).setAttribute('aria-pressed',String(mode===id));
      }
      if (mode==='compare') this.compare.enter();
      else this.resize();
    }

    bindControls() {
      const auto = this.automaton;
      for (const id of ['flat','space','compare']) $('mode-'+id).onclick = ()=>this.changeMode(id);
      const focus = enabled=>{
        document.body.classList.toggle('focus-mode',enabled);
        $('exit-focus').hidden = $('focus-play').hidden = !enabled;
        if (this.lab.active) this.lab.focusCanvas();
        else if (this.mode!=='compare') $('ca-canvas').focus();
        this.resize();
      };
      $('focus').onclick = ()=>focus(true);
      $('exit-focus').onclick = ()=>focus(false);
      $('browse-patterns').onclick = $('patterns-toggle').onclick;
      $('dismiss').onclick = ()=>this.dismissStart();
      $('demo').onclick = () => {
        auto.reset();
        this.placeCells(CA.Templates.find(t => t.id === 'glider').cells);
        this.togglePlay();
        $('ca-canvas').focus();
      };
      $('blank').onclick = () => {
        this.pause(); this.edit(); auto.reset(); this.changed();
        $('ca-canvas').focus();
      };
      $('btn-play').onclick = $('focus-play').onclick = () => this.togglePlay();
      $('btn-step').onclick = () => this.stepOnce();
      $('back').onclick = () => this.stepOnce('back');
      $('restart').onclick = () => this.stepOnce('restart');
      $('replay').onclick = ()=>{
        this.closeSheet();
        this.stepOnce('restart');
        this.togglePlay();
      };
      $('btn-reset').onclick = () => {
        this.closeSheet(); this.pause(); this.edit(); auto.reset(); this.changed();
      };
      $('board-double').onclick=()=>{
        const {width:w,height:h}=auto;
        if(w*h*4>CA.Experiment.MAX_CELLS)return window.alert('扩盘后超过 4,194,304 格。稀疏图案可以切到无界。');
        if(!confirm('居中扩展至 '+w*2+' × '+h*2+'？保留格子和代数，从当前帧重新记录历史。'))return;
        this.pause();this.edit();auto.expand(w*2,h*2);this.time.reset();
        this.renderer.autoFit=true;this.spatial.cameras.relief.fit();this.spatial.cameras.trail.fit();this.resize();
      };
      $('resolution').onchange = ()=>$('proposed').textContent = this.boardSize().join(' × ');
      $('new-size').onclick = ()=>createBoard(...this.boardSize());
      $('custom-size').onclick = ()=>createBoard(Number($('columns').value),Number($('rows').value));
      const createBoard = (w,h)=>{
        try { CA.Experiment.dimensions(w,h); }
        catch(error) { $('size-error').textContent=error.message; return; }
        $('size-error').textContent='';
        if (!window.confirm('新建 '+w+' × '+h+' 空盘？当前实验及回看进度将被清空。')) return;
        this.closeSheet();
        this.edit();
        auto.setDimensions(w,h);
        this.time.reset();
        this.renderer.autoFit = true;
        this.spatial.cameras.relief.fit();
        this.spatial.cameras.trail.fit();
        this.resize();
      };
      const fill = random=>{
        this.pause();
        if (!this.isVolume) this.edit();
        const g=this.session.auto.grid;
        if (random) g.randomize(Number($(this.isVolume?'volume-density':'density').value)/100);
        else g.clear();
        this.session.reset();
        this.render();
      };
      $('btn-clear').onclick = ()=>fill(false);
      $('btn-random').onclick = ()=>fill(true);
      $('density').oninput = e => { $('density-label').textContent = e.target.value + '%'; };
      $('speed').oninput = e => {
        this.lab.sound?.player.stop();
        this.speed = Number(e.target.value);
        $('speed-label').textContent = this.speed + ' 步/秒';
      };
      $('apply-size').onclick = () => this.fitToViewport();
      $('zoom').oninput=e=>{
        const value=Number(e.target.value);
        this.zoom(this.mode==='space'?value:40*2**((value-40)/8));
      };
      $('minus').onclick = ()=>this.zoom(this.zoomValue()/1.25);
      $('plus').onclick = ()=>this.zoom(this.zoomValue()*1.25);
      $('ca-canvas').onwheel = e=>{
        if (e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        this.zoom(this.zoomValue() * Math.exp(-Math.sign(e.deltaY)*Math.min(.35,Math.abs(e.deltaY)*(e.deltaMode?.045:.002))), e);
      };
      $('show-grid').onchange = e => { this.renderer.showGrid = e.target.checked; this.render(); };
      $('pan').onclick = () => {
        this.panMode = !this.panMode;
        $('pan').setAttribute('aria-pressed', String(this.panMode));
        $('ca-canvas').classList.toggle('panning', this.panMode);
        this.render();
      };
      window.addEventListener('keydown', e => {
        if(window.OCKeys.blocked(e))return;
        if (this.lab.modal||$('challenge-window').open||$('museum-window').open||$('explore').open||$('task-window').open||$('lab-nav').matches?.(':popover-open')) return;
        if (e.key==='Escape') {
          if (this.activeTab) this.closeSheet();
          else if (!$('exit-focus').hidden) focus(false);
          return;
        }
        if (!this.activeTab && this.lab.active && this.lab.study.id==='fire' && CA.FireSound.shortcut(e)) {
          e.preventDefault();
          this.lab.sound.toggle(e);
          return;
        }
        if (this.activeTab || e.repeat || window.OCKeys.editing(e.target)) return;
        if (!this.lab.active && this.mode!=='compare' && ['+','=','-'].includes(e.key)) {
          e.preventDefault();
          this.zoom(this.zoomValue()*(e.key==='-' ? .8 : 1.25));
        }
        if (!this.lab.active && this.mode==='space') {
          const offset={KeyA:[-12,0],KeyD:[12,0],KeyW:[0,10],KeyS:[0,-10]}[e.code];
          if (offset) {
            this.spatial.rotate(false);
            this.space.orbit(...offset);
            this.render();
          }
        }
        if (e.code==='KeyF') focus($('exit-focus').hidden);
        if (e.code === 'Space' && !['BUTTON','A','SUMMARY'].includes(e.target.tagName)) { e.preventDefault(); this.togglePlay(); }
        if (e.key === 'ArrowRight') { e.preventDefault(); this.stepOnce(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.stepOnce('back'); }
      });
    }

    dismissStart() { $('start').hidden = true; }
    edit() {
      this.isSample = false;
      this.dismissStart();
      this.rules.discardUndo();
    }

    changed() {
      this.time.reset();
      this.render();
    }

    load(data) {
      this.pause();
      if (data.current.depth) {
        this.spatial.install(data.current,data.initial);
        this.spatial.choose('volume');
        this.changeMode('space');
        return;
      }
      if (this.isVolume||this.mode==='plane') this.changeMode('flat');
      this.edit();
      Object.assign(this.automaton,data.current);
      this.time.reset(data.initial);
      this.rules.refresh();
      this.renderer.autoFit = true;
      this.spatial.cameras.relief.fit();
      this.spatial.cameras.trail.fit();
      this.resize();
    }

    resize() {
      if (this.lab?.active) return this.lab.draw();
      this.input.cancel();
      if (this.mode==='compare') return this.compare.resize();
      this.renderer.resize(this.automaton.width, this.automaton.height);
      $('resolution').onchange();
      this.viewChanged();
    }

    fitToViewport() {
      if (this.mode==='space') {
        this.spatial.rotate(false);
        this.space.fit();
      } else if(this.mode==='plane')this.plane.fit();
      else this.renderer.fit();
      this.viewChanged();
    }

    zoomValue() { return this.mode==='space' ? this.space.scale*100 : this.mode==='plane'?this.plane.scale:this.renderer.cellSize; }

    zoom(size,event,next=event) {
      const r = this.renderer;
      const dx = event ? next.clientX-event.clientX : 0;
      const dy = event ? next.clientY-event.clientY : 0;
      if (this.mode==='space') {
        const old=this.space.scale;
        this.space.zoom(size/100);
        if (event) {
          const rect=r.canvas.getBoundingClientRect(), ratio=1-this.space.scale/old;
          this.space.pan(dx+ratio*(event.clientX-rect.left-r.width*(.5+this.space.dx)),
            dy+ratio*(event.clientY-rect.top-r.height*(.5+this.space.dy)));
        }
      } else {
        const view=this.mode==='plane'?this.plane:r;
        const [low,high]=this.limits();
        view.zoom(Math.max(low,Math.min(high,size)),event);
        view.pan(dx,dy);
      }
      this.viewChanged();
    }

    limits(){
      if(this.mode==='plane')return [1/262144,2048];
      const r=this.renderer,fit=Math.min(r.width/r.cols,r.height/r.rows);
      return [Math.min(1/64,fit),Math.max(2048,fit*2)];
    }

    viewChanged() {
      const spatial = this.mode==='space', r = this.renderer;
      const [low,high]=this.limits(),slider=n=>40+8*Math.log2(n/40);
      $('zoom').min=spatial?40:slider(low);
      $('zoom').max=spatial?600:slider(high);
      const size=this.zoomValue();
      $('zoom').value=spatial?size:slider(size);
      const label=spatial?Math.round(size)+'%':size<.1?'1/'+Math.round(1/size)+' px':Number(size.toFixed(size<1?2:1))+' px';
      $('zoom-label').textContent=label;
      $('zoom').setAttribute('aria-valuetext',label);
      const auto=this.session.auto;
      $('dims-label').textContent = auto.width+' × '+auto.height+(auto.depth?' × '+auto.depth:'');
      this.render();
    }

    placeCells(cells,replace=false) {
      if (!cells.length) return false;
      if(this.mode==='plane')return this.plane.place(cells,replace);
      const auto = this.automaton;
      const b = CA.patternBounds(cells);
      if (b.max >= auto.grid.states) {
        this.patterns.note('该图案需要至少 ' + (b.max + 1) + ' 种状态，请先切换到兼容规则。');
        return false;
      }
      const w = Math.max(b.width, auto.width), h = Math.max(b.height, auto.height);
      if (w !== auto.width || h !== auto.height) {
        if (w * h > CA.Experiment.MAX_CELLS) {
          this.patterns.note('图案超出棋盘容量，未放置或裁切。');
          return false;
        }
        if (!window.confirm('完整放置需要扩大棋盘至 ' + w + ' × ' + h + '。是否扩大并居中叠加？')) return false;
        auto.expand(w, h);
      }
      this.pause();
      if (this.isSample || replace) auto.reset();
      this.edit();
      const ox = Math.floor((w - b.width) / 2) - b.left;
      const oy = Math.floor((h - b.height) / 2) - b.top;
      for (const [x, y, value = 1] of cells) auto.grid.set(x + ox, y + oy, value);
      this.time.reset();
      this.renderer.autoFit = true;
      this.spatial.cameras.relief.fit();
      this.spatial.cameras.trail.fit();
      this.resize();
      return true;
    }

    render() {
      if (this.lab?.active) return this.lab.draw();
      if (this.mode==='compare') {
        const t = this.compare.model.sides[0];
        $('stat-gen').textContent = t.auto.generation;
        $('dims-label').textContent = t.auto.width+' × '+t.auto.height;
        $('back').disabled = t.index===0;
        this.compare.draw();
        return;
      }
      if(this.mode==='plane')return this.plane.draw();
      const auto = this.session.auto;
      if (this.mode==='space') this.spatial.draw();
      else this.renderer.draw(auto.grid,auto.rule.palette());
      $('stat-gen').textContent = auto.generation;
      $('stat-pop').textContent = auto.population;
      $('stat-info').textContent = auto.rule.stateInfo(auto.state);
      $('back').disabled = this.session.index===0;
      this.files.sync();
    }

    pause() {
      if (this.running) this.togglePlay();
      else this.lab.sound?.player.stop();
    }
    togglePlay() {
      this.lab.sound?.player.stop();
      if (!this.running && this.lab.active) this.lab.prepare();
      this.running = !this.running;
      if (this.lab.active&&this.lab.study.id==='fire')this.lab.sound.sync();
      if (this.running) {
        if (!this.lab.active && this.mode!=='compare' && this.mode!=='plane' && !this.isVolume) this.edit();
        this.acc = 0;
        this.lastTime = null;
      }
      $('play-icon').hidden = this.running;
      $('pause-icon').hidden = !this.running;
      $('play-label').textContent = $('focus-play').textContent = this.running ? '暂停' : '运行';
      $('status').textContent = this.running ? '运行中' : '已暂停';
      $('status').classList.toggle('running', this.running);
      if(!this.running&&this.lab.active&&this.lab.study?.spec.group)this.lab.draw();
    }

    advance(action) {
      if (this.lab.active) return this.lab.advance(action);
      if(this.mode==='plane')return this.plane.advance(action);
      if (this.mode==='compare') this.compare.model.advance(action);
      else if (action==='restart') this.session.restart();
      else if (action==='back') this.session.seek(this.session.index-1);
      else this.session.step();
    }

    stepOnce(action) {
      this.pause();
      if (!this.lab.active && this.mode!=='compare' && this.mode!=='plane' && !this.isVolume) this.edit();
      this.advance(action);
      this.render();
    }

    loop(ts) {
      if($('explore').open||$('task-window').open||$('museum-window').open||$('challenge-window').open){
        this.lastTime=ts;requestAnimationFrame(this.loop);return;
      }
      let repaint = this.lab.active ? this.lab.tick(ts) : this.spatial.tick(ts);
      if (this.running) {
        this.acc += Math.min(100, Math.max(0, ts - (this.lastTime ?? ts)));
        this.lastTime = ts;
        const interval = 1000 / this.speed;
        const steps = Math.floor(this.acc / interval);
        this.acc -= steps * interval;
        for (let i = 0; i < steps && this.running; i++) this.advance();
        if (steps||this.lab.active&&this.lab.flocks.smoothing()) repaint=true;
      }
      if (repaint) this.render();
      requestAnimationFrame(this.loop);
    }
  }
  window.addEventListener('DOMContentLoaded', () => {
    if(window.location)CA.studio.dock();
    window.app=new App();
    window.app.lab.start();
    if(window.location)CA.mountMuseum(window.app);
  });
  CA.App = App;
})(window.CA = window.CA || {});
