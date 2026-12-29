/** 连接引擎、视口和控件。屏幕尺寸变化只触发渲染，不更改逻辑棋盘。 */
(function (CA) {
  'use strict';
  const $ = id => document.getElementById(id);

  class App {
    constructor() {
      // 仅在创建空白棋盘时选择朝向。之后跨断点、转屏和缩放都不改变拓扑。
      const portrait = window.matchMedia('(max-width: 820px) and (orientation: portrait)').matches;
      this.automaton = new CA.Automaton(portrait ? 50 : 80, portrait ? 80 : 50, CA.RuleRegistry.create('life'));
      this.renderer = new CA.Renderer($('ca-canvas'));
      this.speed = Number($('speed').value);
      this.running = false;
      this.panMode = false;
      this.rules = new CA.RuleControls(this);
      this.patterns = new CA.PatternControls(this);
      this.bindPanel();
      this.bindControls();
      this.bindPointer();
      this.resize();
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe($('stage'));
      window.addEventListener('resize', () => this.resize());
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    bindPanel() {
      const compact = window.matchMedia('(max-width: 820px)');
      const toggle = $('panel-toggle');
      const panel = $('panel');
      const show = open => {
        const modal = open && compact.matches;
        panel.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        $('shade').hidden = !modal;
        $('main').inert = $('header').inert = modal;
        if (modal) {
          panel.setAttribute('role', 'dialog');
          panel.setAttribute('aria-modal', 'true');
          $('close-panel').focus();
        } else {
          panel.removeAttribute('role');
          panel.removeAttribute('aria-modal');
        }
      };
      const sync = () => show(!compact.matches);
      compact.addEventListener('change', sync);
      toggle.onclick = () => show(panel.hidden);
      this.closeSheet = () => {
        if (compact.matches && !panel.hidden) {
          show(false);
          toggle.focus();
        }
      };
      $('close-panel').onclick = $('shade').onclick = this.closeSheet;
      panel.onkeydown = e => { if (e.key === 'Escape') this.closeSheet(); };
      sync();
    }

    bindControls() {
      const auto = this.automaton;
      $('demo').onclick = () => {
        this.placeCells(CA.Templates.find(t => t.id === 'glider').cells);
        this.togglePlay();
        $('ca-canvas').focus();
      };
      $('blank').onclick = () => {
        this.dismissStart();
        $('ca-canvas').focus();
      };
      $('btn-play').onclick = () => this.togglePlay();
      $('btn-step').onclick = () => this.stepOnce();
      $('btn-reset').onclick = () => { this.pause(); this.edit(); auto.reset(); this.render(); };
      $('btn-clear').onclick = () => { this.pause(); this.edit(); auto.grid.clear(); this.render(); };
      $('btn-random').onclick = () => {
        this.edit();
        auto.grid.randomize(Number($('density').value) / 100);
        this.render();
      };
      $('density').oninput = e => { $('density-label').textContent = e.target.value + '%'; };
      $('speed').oninput = e => {
        this.speed = Number(e.target.value);
        $('speed-label').textContent = this.speed + ' 步/秒';
      };
      $('apply-size').onclick = () => this.fitToViewport();
      $('zoom').oninput = e => {
        this.dismissStart();
        this.renderer.zoom(Number(e.target.value));
        this.viewChanged();
      };
      $('show-grid').onchange = e => { this.renderer.showGrid = e.target.checked; this.render(); };
      $('pan').onclick = () => {
        this.dismissStart();
        this.panMode = !this.panMode;
        $('pan').setAttribute('aria-pressed', String(this.panMode));
        $('ca-canvas').classList.toggle('panning', this.panMode);
      };
      window.addEventListener('keydown', e => {
        if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.isContentEditable ||
            ['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target.tagName)) return;
        if (e.code === 'Space') { e.preventDefault(); this.togglePlay(); }
        if (e.key === 'ArrowRight') { e.preventDefault(); this.stepOnce(); }
      });
    }

    bindPointer() {
      const canvas = this.renderer.canvas;
      const begin = (e, id) => {
        if (this.drag || (e.button !== 0 && e.button !== 1)) return;
        const pan = this.panMode || e.shiftKey || e.button === 1;
        const { x, y } = this.renderer.eventToCell(e);
        const grid = this.automaton.grid;
        if (!pan && !grid.inBounds(x, y)) return;
        this.dismissStart();
        this.drag = { id, pan, cx: e.clientX, cy: e.clientY, x, y, value: grid.get(x, y) ? 0 : 1 };
        if (e.pointerType === 'touch' || e.pointerType === 'pen') {
          // 避免触控结束后合成的 mousedown 再次翻转同一格。
          e.preventDefault();
          canvas.setPointerCapture(id);
        }
        if (!pan) {
          this.edit();
          grid.set(x, y, this.drag.value);
          this.render();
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
          this.renderer.pan(e.clientX - d.cx, e.clientY - d.cy);
          d.cx = e.clientX;
          d.cy = e.clientY;
        } else {
          const { x, y } = this.renderer.eventToCell(e);
          const grid = this.automaton.grid;
          if (!grid.inBounds(x, y)) return;
          grid.paintLine(d.x, d.y, x, y, d.value);
          d.x = x;
          d.y = y;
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
      this.dismissStart();
      this.rules.discardUndo();
    }

    resize() {
      this.drag = null;
      this.renderer.resize(this.automaton.width, this.automaton.height);
      this.viewChanged();
    }

    fitToViewport() {
      this.renderer.fit();
      this.viewChanged();
    }

    viewChanged() {
      const size = this.renderer.cellSize;
      $('zoom').value = size;
      $('zoom-label').textContent = Number(size.toFixed(1)) + ' px';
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
      this.edit();
      const ox = Math.floor((w - b.width) / 2) - b.left;
      const oy = Math.floor((h - b.height) / 2) - b.top;
      for (const [x, y, value = 1] of cells) auto.grid.set(x + ox, y + oy, value);
      this.renderer.autoFit = true;
      this.resize();
      return true;
    }

    render() {
      const auto = this.automaton;
      this.renderer.draw(auto.grid, auto.rule.palette());
      $('stat-gen').textContent = auto.generation;
      $('stat-pop').textContent = auto.population;
      $('stat-info').textContent = auto.rule.stateInfo(auto.state);
    }

    pause() { if (this.running) this.togglePlay(); }
    togglePlay() {
      this.running = !this.running;
      if (this.running) {
        this.edit();
        this.acc = 0;
        this.lastTime = null;
      }
      $('play-icon').textContent = this.running ? 'Ⅱ' : '▶';
      $('play-label').textContent = this.running ? '暂停' : '运行';
      $('status').textContent = this.running ? '运行中' : '已暂停';
      $('status').classList.toggle('running', this.running);
    }

    stepOnce() {
      this.pause();
      this.edit();
      this.automaton.step();
      this.render();
    }

    loop(ts) {
      if (this.running) {
        this.acc += Math.min(100, Math.max(0, ts - (this.lastTime ?? ts)));
        this.lastTime = ts;
        const interval = 1000 / this.speed;
        const steps = Math.floor(this.acc / interval);
        this.acc -= steps * interval;
        for (let i = 0; i < steps; i++) this.automaton.step();
        if (steps) this.render();
      }
      requestAnimationFrame(this.loop);
    }
  }
  window.addEventListener('DOMContentLoaded', () => { window.app = new App(); });
  CA.App = App;
})(window.CA = window.CA || {});
