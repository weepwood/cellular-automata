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
      this.space = new CA.VoxelRenderer(this.renderer);
      this.compare = new CA.CompareView(this);
      this.bindPanel();
      this.bindControls();
      this.bindPointer();
      this.resize();
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe($('stage'));
      this.observer.observe($('view-a'));
      this.observer.observe($('view-b'));
      window.addEventListener('resize', () => this.resize());
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    boardSize() {
      const {width,height} = $('stage').getBoundingClientRect();
      const factor = Number($('resolution').value) || 1;
      const size = Math.max(5.5,Math.min(13,Math.sqrt(width*height/4400)))*factor;
      // 在相近的行列数中选择最接近窗口比例的组合，避免适应窗口时留白。
      const ideal = Math.max(1,Math.round(width/size));
      let best = [ideal,Math.max(1,Math.round(height/size))], score = Infinity;
      for (let cols=Math.max(1,ideal-2);cols<=ideal+2;cols++) {
        const rows = Math.max(1,Math.round(cols*height/width));
        const error = Math.abs(1-width*rows/(height*cols)) + .001*Math.abs(cols-ideal);
        if (error<score) { best = [cols,rows]; score = error; }
      }
      return best[0]*best[1]>1048576 ? [160,100] : best;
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
        panel.hidden = $('shade').hidden = !tab;
        $('main').inert = $('header').inert = !!tab;
        for (const [id,toggle] of Object.entries(tabs)) {
          $(id).hidden = id!==tab;
          $('tab-'+id).setAttribute('aria-pressed',String(id===tab));
          $(toggle).setAttribute('aria-expanded',String(id===tab));
        }
        if (!tab) return;
        this.pause();
        panel.scrollTop = 0;
        if (tab==='patterns') this.patterns.preview();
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
      if (mode==='compare' || this.mode==='compare') this.pause();
      this.mode = mode;
      this.drag = null;
      document.body.classList.toggle('spatial',mode==='space');
      document.body.classList.toggle('comparing',mode==='compare');
      $('stage').hidden = mode==='compare';
      $('compare').hidden = mode!=='compare';
      $('voxel-help').hidden = mode!=='space';
      for (const id of ['flat','space','compare']) {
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
        if (this.mode!=='compare') $('ca-canvas').focus();
        this.resize();
      };
      $('focus').onclick = ()=>focus(true);
      $('exit-focus').onclick = ()=>focus(false);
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
      $('resolution').onchange = ()=>$('proposed').textContent = this.boardSize().join(' × ');
      $('new-size').onclick = ()=>{
        const [w,h] = this.boardSize();
        if (!window.confirm('新建 '+w+' × '+h+' 空盘？当前实验及回看进度将被清空。')) return;
        this.closeSheet();
        this.edit();
        auto.setDimensions(w,h);
        this.time.reset();
        this.renderer.autoFit = true;
        this.space.fit();
        this.resize();
      };
      $('btn-clear').onclick = () => { this.pause(); this.edit(); auto.grid.clear(); this.changed(); };
      $('btn-random').onclick = () => {
        this.pause();
        this.edit();
        auto.grid.randomize(Number($('density').value) / 100);
        this.changed();
      };
      $('density').oninput = e => { $('density-label').textContent = e.target.value + '%'; };
      $('speed').oninput = e => {
        this.speed = Number(e.target.value);
        $('speed-label').textContent = this.speed + ' 步/秒';
      };
      $('apply-size').onclick = () => this.fitToViewport();
      $('zoom').oninput = e => this.zoom(Number(e.target.value));
      $('minus').onclick = ()=>this.zoom(this.zoomValue()/1.25);
      $('plus').onclick = ()=>this.zoom(this.zoomValue()*1.25);
      $('ca-canvas').onwheel = e=>{
        if (e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        this.zoom(this.zoomValue() * (e.deltaY>0 ? .9 : 1/.9), e);
      };
      $('show-grid').onchange = e => { this.renderer.showGrid = e.target.checked; this.render(); };
      $('pan').onclick = () => {
        this.panMode = !this.panMode;
        $('pan').setAttribute('aria-pressed', String(this.panMode));
        $('ca-canvas').classList.toggle('panning', this.panMode);
        this.render();
      };
      window.addEventListener('keydown', e => {
        if (e.key==='Escape') {
          if (this.activeTab) this.closeSheet();
          else if (!$('exit-focus').hidden) focus(false);
          return;
        }
        if (this.activeTab || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.isContentEditable ||
            ['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)) return;
        if (e.code==='KeyF') focus($('exit-focus').hidden);
        if (e.code === 'Space' && e.target.tagName!=='BUTTON') { e.preventDefault(); this.togglePlay(); }
        if (e.key === 'ArrowRight') { e.preventDefault(); this.stepOnce(); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.stepOnce('back'); }
      });
    }

    bindPointer() {
      const canvas = this.renderer.canvas;
      const begin = (e, id) => {
        if (this.drag || (e.button !== 0 && e.button !== 1)) return;
        const orbit = this.mode==='space' && !this.panMode && !e.shiftKey && e.button===0;
        const pan = orbit || this.panMode || e.shiftKey || e.button === 1;
        const { x, y } = this.renderer.eventToCell(e);
        const grid = this.automaton.grid;
        if (!pan && !grid.inBounds(x, y)) return;
        this.drag = { id, pan, orbit, cx: e.clientX, cy: e.clientY, x, y, value: grid.get(x, y) ? 0 : 1 };
        if (e.pointerType === 'touch' || e.pointerType === 'pen') {
          // 避免触控结束后合成的 mousedown 再次翻转同一格。
          e.preventDefault();
          canvas.setPointerCapture(id);
        }
        if (!pan) {
          this.pause();
          this.edit();
          grid.set(x, y, this.drag.value);
          this.changed();
        }
      };
      const move = (e, id) => {
        const d = this.drag;
        if (!d || d.id !== id) return;
        if ((id === 'mouse' || e.pointerType === 'mouse') && !e.buttons) {
          this.drag = null;
          return;
        }
        if (d.pan) {
          if (d.orbit) this.space.orbit(e.clientX-d.cx,e.clientY-d.cy);
          else if (this.mode==='space') this.space.pan(e.clientX-d.cx,e.clientY-d.cy);
          else this.renderer.pan(e.clientX - d.cx, e.clientY - d.cy);
          d.cx = e.clientX;
          d.cy = e.clientY;
        } else {
          const { x, y } = this.renderer.eventToCell(e);
          const grid = this.automaton.grid;
          if (!grid.inBounds(x, y)) return;
          grid.paintLine(d.x, d.y, x, y, d.value);
          d.x = x;
          d.y = y;
          this.time.reset();
        }
        this.render();
      };
      const end = id => { if (this.drag?.id === id) this.drag = null; };

      canvas.onpointerdown = e => { if (e.isPrimary) begin(e, e.pointerId); };
      window.addEventListener('pointermove', e => move(e, e.pointerId));
      window.addEventListener('pointerup', e => end(e.pointerId), true);
      window.addEventListener('pointercancel', e => end(e.pointerId), true);
      canvas.onlostpointercapture = e => end(e.pointerId);
      // 部分触控环境仍发送鼠标事件，但不发送对应的 pointerdown。
      // 已经由指针开始的笔画会拒绝第二次 begin，移动和松开也按来源匹配。
      // WebKit 还会在 touchend 后派发兼容鼠标事件，只在已接管触控时抑制。
      canvas.ontouchstart = e => {
        if (this.drag && this.drag.id !== 'mouse' && e.cancelable) e.preventDefault();
      };
      canvas.onmousedown = e => { if (!e.sourceCapabilities?.firesTouchEvents) begin(e, 'mouse'); };
      window.addEventListener('mousemove', e => move(e, 'mouse'));
      window.addEventListener('mouseup', () => end('mouse'), true);
      window.addEventListener('blur', () => { this.drag = null; });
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
      this.edit();
      Object.assign(this.automaton,data.current);
      this.time.reset(data.initial);
      this.rules.refresh();
      this.renderer.autoFit = true;
      this.space.fit();
      this.resize();
    }

    resize() {
      this.drag = null;
      if (this.mode==='compare') return this.compare.resize();
      this.renderer.resize(this.automaton.width, this.automaton.height);
      $('resolution').onchange();
      this.viewChanged();
    }

    fitToViewport() {
      if (this.mode==='space') this.space.fit();
      else this.renderer.fit();
      this.viewChanged();
    }

    zoomValue() { return this.mode==='space' ? this.space.scale*100 : this.renderer.cellSize; }

    zoom(size,event) {
      if (this.mode==='space') this.space.zoom(size/100);
      else this.renderer.zoom(Math.max(Number($('zoom').min),Math.min(Number($('zoom').max),size)), event);
      this.viewChanged();
    }

    viewChanged() {
      const spatial = this.mode==='space', r = this.renderer;
      const fit = Math.min(r.width/r.cols,r.height/r.rows);
      $('zoom').min = spatial ? 40 : Math.min(1,fit);
      $('zoom').max = spatial ? 600 : Math.max(40,fit*2);
      const size = this.zoomValue();
      $('zoom').value = size;
      $('zoom-label').textContent = spatial ? Math.round(size)+'%' : Number(size.toFixed(1))+' px';
      $('dims-label').textContent = this.automaton.width + ' × ' + this.automaton.height;
      this.render();
    }

    placeCells(cells) {
      if (!cells.length) return false;
      const auto = this.automaton;
      const b = CA.patternBounds(cells);
      if (b.max >= auto.grid.states) {
        this.patterns.note('该图案需要至少 ' + (b.max + 1) + ' 种状态，请先切换到兼容规则。');
        return false;
      }
      const w = Math.max(b.width, auto.width), h = Math.max(b.height, auto.height);
      if (w !== auto.width || h !== auto.height) {
        if (w * h > 1024 * 1024) {
          this.patterns.note('图案超出棋盘容量，未放置或裁切。');
          return false;
        }
        if (!window.confirm('完整放置需要扩大棋盘至 ' + w + ' × ' + h + '。是否扩大并居中叠加？')) return false;
        auto.expand(w, h);
      }
      this.pause();
      if (this.isSample) auto.reset();
      this.edit();
      const ox = Math.floor((w - b.width) / 2) - b.left;
      const oy = Math.floor((h - b.height) / 2) - b.top;
      for (const [x, y, value = 1] of cells) auto.grid.set(x + ox, y + oy, value);
      this.time.reset();
      this.renderer.autoFit = true;
      this.space.fit();
      this.resize();
      return true;
    }

    render() {
      if (this.mode==='compare') {
        const t = this.compare.model.sides[0];
        $('stat-gen').textContent = t.auto.generation;
        $('dims-label').textContent = t.auto.width+' × '+t.auto.height;
        $('back').disabled = t.index===0;
        this.compare.draw();
        return;
      }
      const auto = this.automaton;
      if (this.mode==='space') {
        $('orbit-help').textContent = this.panMode ? '拖动平移' : '拖动旋转';
        const stride = this.space.draw(auto);
        $('aggregate').textContent = stride===1 ? '' : ' · 每 '+stride+' × '+stride+' 格取首个有色格';
      } else this.renderer.draw(auto.grid, auto.rule.palette());
      $('stat-gen').textContent = auto.generation;
      $('stat-pop').textContent = auto.population;
      $('stat-info').textContent = auto.rule.stateInfo(auto.state);
      $('back').disabled = this.time.index===0;
      this.files.sync();
    }

    pause() { if (this.running) this.togglePlay(); }
    togglePlay() {
      this.running = !this.running;
      if (this.running) {
        if (this.mode!=='compare') this.edit();
        this.acc = 0;
        this.lastTime = null;
      }
      $('play-icon').hidden = this.running;
      $('pause-icon').hidden = !this.running;
      $('play-label').textContent = $('focus-play').textContent = this.running ? '暂停' : '运行';
      $('status').textContent = this.running ? '运行中' : '已暂停';
      $('status').classList.toggle('running', this.running);
    }

    advance(action) {
      if (this.mode==='compare') this.compare.model.advance(action);
      else if (action==='restart') this.time.restart();
      else if (action==='back') this.time.seek(this.time.index-1);
      else this.time.step();
    }

    stepOnce(action) {
      this.pause();
      if (this.mode!=='compare') this.edit();
      this.advance(action);
      this.render();
    }

    loop(ts) {
      if (this.running) {
        this.acc += Math.min(100, Math.max(0, ts - (this.lastTime ?? ts)));
        this.lastTime = ts;
        const interval = 1000 / this.speed;
        const steps = Math.floor(this.acc / interval);
        this.acc -= steps * interval;
        for (let i = 0; i < steps; i++) this.advance();
        if (steps) this.render();
      }
      requestAnimationFrame(this.loop);
    }
  }
  window.addEventListener('DOMContentLoaded', () => { window.app = new App(); });
  CA.App = App;
})(window.CA = window.CA || {});
