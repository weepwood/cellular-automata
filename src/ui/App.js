/**
 * App —— 主控制器（UI 与引擎的粘合层）
 * ----------------------------------------------------------------------------
 * 职责：
 *  - 初始化自动机、渲染器，并构建所有交互控件。
 *  - 根据当前规则的 meta.configSchema 动态生成配置面板（无需为每种规则写界面）。
 *  - 实现暂停/继续、步进、调速、清空、随机、尺寸调整、网格线开关。
 *  - 实现鼠标绘制单元格（按下决定本次绘制的状态，拖拽连续绘制）。
 *  - 模版库：从内置/自定义模版选取并生成到网格中心；保存当前图案为自定义模版。
 *
 * 设计原则：App 仅依赖 Automaton / Renderer / RuleRegistry / Templates /
 * TemplateManager 的公共接口，不直接感知任何具体规则——新增规则或模版时
 * 本文件无需改动。
 */
(function (CA) {
  'use strict';

  class App {
    constructor() {
      this.automaton = null;
      this.renderer = null;
      this.running = false;
      this.speed = 12;            // 每秒步数
      this.lastTime = 0;
      this.acc = 0;
      this.drawing = false;
      this.paintValue = 1;
      this.lastCell = null;
      this.density = 0.3;
      this.currentRuleId = 'life';
      this.cellSize = 14;       // 单元格像素尺寸（缩放级别）
      this.cols = 80;
      this.rows = 50;
      this.configInputs = [];
      this.templateManager = new CA.TemplateManager();

      this.cacheDom();
      this.bindUI();
      this.initRule('life', {});
      this.fitToViewport();        // 初始化后让网格铺满整个视口
      this.refreshTemplateList();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    cacheDom() {
      const $ = (id) => document.getElementById(id);
      this.dom = {
        canvas: $('ca-canvas'),
        ruleSelect: $('rule-select'),
        ruleConfig: $('rule-config'),
        ruleDesc: $('rule-desc'),
        playBtn: $('btn-play'),
        stepBtn: $('btn-step'),
        resetBtn: $('btn-reset'),
        clearBtn: $('btn-clear'),
        randomBtn: $('btn-random'),
        speed: $('speed'),
        speedLabel: $('speed-label'),
        zoom: $('zoom'),
        zoomLabel: $('zoom-label'),
        dimsLabel: $('dims-label'),
        applySize: $('apply-size'),
        showGrid: $('show-grid'),
        templateSelect: $('template-select'),
        placeBtn: $('btn-place'),
        saveBtn: $('btn-save'),
        delBtn: $('btn-delete'),
        tmplName: $('tmpl-name'),
        genLabel: $('stat-gen'),
        popLabel: $('stat-pop'),
        infoLabel: $('stat-info'),
      };
    }

    bindUI() {
      const d = this.dom;

      // 规则下拉框
      CA.RuleRegistry.all().forEach(rc => {
        const opt = document.createElement('option');
        opt.value = rc.id;
        opt.textContent = rc.meta.name;
        d.ruleSelect.appendChild(opt);
      });
      d.ruleSelect.addEventListener('change', (e) => this.initRule(e.target.value, {}));

      d.playBtn.addEventListener('click', () => this.togglePlay());
      d.stepBtn.addEventListener('click', () => this.stepOnce());
      d.resetBtn.addEventListener('click', () => {
        this.automaton.reset(); this.render(); this.updateStats();
      });
      d.clearBtn.addEventListener('click', () => {
        this.automaton.grid.clear(); this.render(); this.updateStats();
      });
      d.randomBtn.addEventListener('click', () => {
        this.automaton.grid.randomize(this.density); this.render(); this.updateStats();
      });

      const density = document.getElementById('density');
      density.addEventListener('input', e => { this.density = Number(e.target.value) / 100; document.getElementById('density-label').textContent = e.target.value + '%'; });
      window.addEventListener('keydown', e => {
        if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || ['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target?.tagName) || e.target?.isContentEditable) return;
        if (e.code === 'Space') { e.preventDefault(); this.togglePlay(); }
        if (e.key === 'ArrowRight') { e.preventDefault(); this.stepOnce(); }
      });

      d.speed.addEventListener('input', (e) => {
        this.speed = parseInt(e.target.value, 10);
        d.speedLabel.textContent = this.speed + ' 步/秒';
      });

      d.applySize.addEventListener('click', () => this.applySize());
      d.showGrid.addEventListener('change', (e) => {
        this.renderer.showGrid = e.target.checked; this.render();
      });

      d.placeBtn.addEventListener('click', () => this.placeSelectedTemplate());
      d.saveBtn.addEventListener('click', () => this.saveCurrentAsTemplate());
      d.delBtn.addEventListener('click', () => this.deleteSelectedTemplate());

      // 画布鼠标绘制
      const c = d.canvas;
      c.addEventListener('pointerdown', e => { if (e.button !== 0 || !e.isPrimary) return; this.onMouseDown(e); if (this.drawing) c.setPointerCapture(e.pointerId); });
      c.addEventListener('pointermove', e => { if (e.isPrimary) this.onMouseMove(e); });
      const end = () => { this.drawing = false; this.lastCell = null; };
      c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('lostpointercapture', end);

      // 初始控件值
      d.zoom.value = this.cellSize;
      d.zoomLabel.textContent = this.cellSize + ' px';
      d.speed.value = this.speed;
      d.speedLabel.textContent = this.speed + ' 步/秒';

      // 缩放（单元格大小）：改变后让网格重新铺满窗口
      d.zoom.addEventListener('input', (e) => {
        this.cellSize = parseInt(e.target.value, 10) || 14;
        d.zoomLabel.textContent = this.cellSize + ' px';
        this.fitToViewport();
      });

      // 窗口尺寸变化时自动重新铺满（防抖，避免拖拽过程频繁重建）
      let resizeTimer = null;
      window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => this.fitToViewport(), 150);
      });

      // 设置面板折叠 / 展开
      const toggle = document.getElementById('panel-toggle');
      const panel = document.getElementById('panel');
      if (toggle && panel) {
        toggle.addEventListener('click', () => panel.classList.toggle('collapsed'));
      }
    }

    /** 初始化/切换规则（类型或配置变化） */
    initRule(id, configOverride) {
      const ruleClass = CA.RuleRegistry.get(id);
      const defaults = {};
      (ruleClass.meta.configSchema || []).forEach(it => defaults[it.key] = it.default);
      const config = Object.assign({}, defaults, configOverride || {});
      this.currentRuleId = id;
      this.rebuildConfigUI(ruleClass, config);
      if (this.dom.ruleDesc) this.dom.ruleDesc.textContent = ruleClass.meta.description || '';

      const rule = CA.RuleRegistry.create(id, config);
      if (!this.automaton) {
        this.automaton = new CA.Automaton(this.cols, this.rows, rule, { wrap: !!config.wrap });
        this.renderer = new CA.Renderer(this.dom.canvas);
        this.renderer.cellSize = this.cellSize;
        this.renderer.showGrid = this.dom.showGrid.checked;
        this.renderer.resize(this.cols, this.rows);
      } else {
        this.automaton.wrap = (config.wrap !== undefined) ? !!config.wrap : this.automaton.wrap;
        this.automaton.setRuleKeepGrid(rule);
      }
      this.render();
      this.updateStats();
    }

    /** 依据规则 meta 动态生成配置面板 */
    rebuildConfigUI(ruleClass, config) {
      const schema = ruleClass.meta.configSchema || [];
      const container = this.dom.ruleConfig;
      container.innerHTML = '';
      this.configInputs = [];
      schema.forEach(item => {
        const wrap = document.createElement('div');
        wrap.className = 'cfg-item';
        const label = document.createElement('label');
        label.textContent = item.label;
        let el;
        if (item.type === 'checkbox') {
          el = document.createElement('input');
          el.type = 'checkbox';
          el.checked = !!config[item.key];
        } else {
          el = document.createElement('input');
          el.type = 'text';
          el.value = config[item.key];
        }
        el.addEventListener('change', () => this.applyConfig());
        el.addEventListener('input', () => this.applyConfig());
        label.appendChild(document.createTextNode(' '));
        label.appendChild(el);
        wrap.appendChild(label);
        if (item.help) {
          const h = document.createElement('small');
          h.textContent = item.help;
          wrap.appendChild(h);
        }
        container.appendChild(wrap);
        this.configInputs.push({ key: item.key, type: item.type, el });
      });
    }

    /** 配置面板变更时，重建规则实例并保留网格 */
    applyConfig() {
      const config = {};
      this.configInputs.forEach(ci => {
        if (ci.type === 'checkbox') config[ci.key] = ci.el.checked;
        else config[ci.key] = ci.el.value;
      });
      const rule = CA.RuleRegistry.create(this.currentRuleId, config);
      if (config.wrap !== undefined) this.automaton.wrap = !!config.wrap;
      this.automaton.setRuleKeepGrid(rule);
      this.render();
      this.updateStats();
    }

    togglePlay() {
      this.running = !this.running;
      this.dom.playBtn.textContent = this.running ? '⏸ 暂停' : '▶ 继续';
      if (this.running) { this.lastTime = 0; this.acc = 0; }
    }

    stepOnce() {
      if (this.running) this.togglePlay();
      this.automaton.step();
      this.render();
      this.updateStats();
    }

    /** 让网格重新铺满整个视口：依据当前单元格大小计算行列数，并保留已有图案 */
    fitToViewport() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cols = Math.max(8, Math.floor(vw / this.cellSize));
      const rows = Math.max(8, Math.floor(vh / this.cellSize));
      this.cols = cols;
      this.rows = rows;
      this.resizeGridPreserve(cols, rows);
      this.renderer.cellSize = this.cellSize;
      this.renderer.resize(cols, rows);
      if (this.dom.dimsLabel) {
        this.dom.dimsLabel.textContent = cols + ' × ' + rows;
      }
      this.render();
      this.updateStats();
    }

    /** 改变网格尺寸，但保留左上角重叠区域的已有内容（避免缩放/resize 时图案丢失） */
    resizeGridPreserve(newCols, newRows) {
      if (newCols === this.automaton.width && newRows === this.automaton.height) return;
      const old = this.automaton.grid;
      const oldW = this.automaton.width;
      const oldH = this.automaton.height;
      this.automaton.width = newCols;
      this.automaton.height = newRows;
      const ng = new CA.Grid(newCols, newRows, this.automaton.rule.states);
      const cw = Math.min(oldW, newCols);
      const ch = Math.min(oldH, newRows);
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          ng.set(x, y, old.get(x, y));
        }
      }
      this.automaton.grid = ng;
      this.automaton.state = this.automaton.rule.createState(newCols, newRows);
      this.automaton.generation = 0;
    }

    applySize() {
      this.fitToViewport();
    }

    render() {
      const palette = this.automaton.rule.palette ? this.automaton.rule.palette() : null;
      this.renderer.draw(this.automaton.grid, palette);
    }

    updateStats() {
      this.dom.genLabel.textContent = this.automaton.generation;
      this.dom.popLabel.textContent = this.automaton.population;
      this.dom.infoLabel.textContent = this.automaton.rule.stateInfo
        ? this.automaton.rule.stateInfo(this.automaton.state)
        : '';
    }

    /** 主循环：按速度累加时间，分多步推进，避免高速时掉帧 */
    loop(ts) {
      if (!this.lastTime) this.lastTime = ts;
      const dt = Math.min(100, Math.max(0, ts - this.lastTime));
      this.lastTime = ts;
      if (this.running) {
        this.acc += dt;
        const interval = 1000 / this.speed;
        let steps = 0;
        while (this.acc >= interval && steps < 200) {
          this.automaton.step();
          this.acc -= interval;
          steps++;
        }
        if (steps > 0) { this.render(); this.updateStats(); }
      }
      requestAnimationFrame(this.loop);
    }

    // ---- 鼠标绘制 ----
    onMouseDown(e) {
      const { x, y } = this.renderer.eventToCell(e);
      if (!this.automaton.grid.inBounds(x, y)) return;
      const cur = this.automaton.grid.get(x, y);
      this.paintValue = cur ? 0 : 1; // 首次点击决定本次是“画”还是“擦”
      this.automaton.grid.set(x, y, this.paintValue);
      this.drawing = true;
      this.lastCell = {x,y};
      this.render();
      this.updateStats();
    }

    onMouseMove(e) {
      if (!this.drawing) return;
      const { x, y } = this.renderer.eventToCell(e);
      if (!this.automaton.grid.inBounds(x, y)) return;
      const start = this.lastCell || {x,y};
      this.automaton.grid.paintLine(start.x,start.y,x,y,this.paintValue);
      this.lastCell = {x,y};
      this.render();
      this.updateStats();
    }

    // ---- 模版 ----
    refreshTemplateList() {
      const sel = this.dom.templateSelect;
      sel.innerHTML = '';
      const builtin = CA.Templates;
      const cats = {};
      builtin.forEach(t => { (cats[t.category] = cats[t.category] || []).push(t); });
      Object.keys(cats).forEach(cat => {
        const og = document.createElement('optgroup');
        og.label = cat;
        cats[cat].forEach(t => {
          const o = document.createElement('option');
          o.value = 'b:' + t.id;
          o.textContent = t.name;
          og.appendChild(o);
        });
        sel.appendChild(og);
      });
      const custom = this.templateManager.all();
      if (custom.length) {
        const og = document.createElement('optgroup');
        og.label = '自定义';
        custom.forEach(t => {
          const o = document.createElement('option');
          o.value = 'c:' + t.id;
          o.textContent = t.name;
          og.appendChild(o);
        });
        sel.appendChild(og);
      }
    }

    placeSelectedTemplate() {
      const val = this.dom.templateSelect.value;
      if (!val) return;
      let cells = null;
      if (val.startsWith('b:')) {
        const t = CA.Templates.find(x => x.id === val.slice(2));
        cells = t ? t.cells : null;
      } else if (val.startsWith('c:')) {
        const t = this.templateManager.get(val.slice(2));
        cells = t ? t.cells : null;
      }
      if (!cells) return;
      this.placeCells(cells);
      this.render();
      this.updateStats();
    }

    placeCells(cells) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      cells.forEach(([x, y]) => {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      });
      const w = maxX - minX + 1, h = maxY - minY + 1;
      const ox = Math.floor((this.automaton.width - w) / 2) - minX;
      const oy = Math.floor((this.automaton.height - h) / 2) - minY;
      cells.forEach(([x, y]) => this.automaton.grid.set(ox + x, oy + y, 1));
    }

    saveCurrentAsTemplate() {
      const name = (this.dom.tmplName.value || '').trim() ||
        ('自定义 ' + (this.templateManager.all().length + 1));
      const grid = this.automaton.grid;
      const live = [];
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) {
          if (grid.get(x, y) !== 0) {
            live.push([x, y]);
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (!live.length) { alert('当前网格为空，无法保存为模版。'); return; }
      const rel = live.map(([x, y]) => [x - minX, y - minY]);
      this.templateManager.add(name, rel);
      this.dom.tmplName.value = '';
      this.refreshTemplateList();
    }

    deleteSelectedTemplate() {
      const val = this.dom.templateSelect.value;
      if (val && val.startsWith('c:')) {
        this.templateManager.remove(val.slice(2));
        this.refreshTemplateList();
      } else {
        alert('只能删除自定义模版。');
      }
    }
  }

  window.addEventListener('DOMContentLoaded', () => { window.app = new App(); });
  CA.App = App;
})(window.CA = window.CA || {});
