(function (CA) {
  'use strict';
  const $ = id => document.getElementById(id);

  class RuleControls {
    constructor(app) {
      this.app = app;
      this.auto = app.automaton;
      this.select = $('rule-select');
      for (const rc of CA.RuleRegistry.all()) {
        this.select.add(new Option(rc.meta.name, rc.id));
      }
      this.select.onchange = () => {
        const rule = CA.RuleRegistry.create(this.select.value, { wrap: this.auto.wrap });
        if (!this.apply(rule)) this.select.value = this.auto.rule.constructor.id;
      };
      $('rule-form').onsubmit = e => {
        e.preventDefault();
        const rule = this.validate();
        if (rule && this.apply(rule)) this.fields[0]?.input.focus();
      };
      $('cancel-rule').onclick = () => {
        this.refresh();
        this.fields[0]?.input.focus();
      };
      $('undo-rule').onclick = () => this.undo();
      this.refresh();
    }

    refresh() {
      const rule = this.auto.rule;
      const meta = rule.constructor.meta;
      this.select.value = rule.constructor.id;
      $('rule-desc').textContent = meta.description;
      $('rule-name').textContent = rule.config.rule || rule.config.turns || meta.name;
      $('rule-config').replaceChildren();
      this.fields = [];
      for (const item of meta.configSchema || []) {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = item.type === 'checkbox' ? 'checkbox' : 'text';
        if (input.type === 'checkbox') {
          input.checked = !!rule.config[item.key];
          label.append(input, item.label);
        } else {
          input.value = rule.config[item.key];
          input.spellcheck = false;
          input.setAttribute('aria-describedby', 'rule-error');
          label.append(item.label, input);
        }
        if (item.key === 'wrap') {
          input.onchange = () => {
            this.auto.setWrap(input.checked);
            this.app.edit();
            this.app.changed();
          };
        } else {
          this.fields.push({ item, input });
          input.oninput = () => this.validate();
        }
        $('rule-config').append(label);
        if (item.help) {
          const help = document.createElement('p');
          help.className = 'hint';
          help.textContent = item.help;
          $('rule-config').append(help);
        }
      }
      $('draft').hidden = $('rule-error').hidden = true;
    }

    validate() {
      const config = { ...this.auto.rule.config };
      for (const { item, input } of this.fields) {
        config[item.key] = input.type === 'checkbox' ? input.checked : input.value;
      }
      let rule;
      try {
        rule = CA.RuleRegistry.create(this.select.value, config);
      } catch (error) {
        $('rule-error').textContent = error.message + ' 仍使用原规则。';
      }
      $('draft').hidden = false;
      $('rule-error').hidden = !!rule;
      $('apply-rule').disabled = !rule;
      for (const { input } of this.fields) input.setAttribute('aria-invalid', String(!rule));
      return rule;
    }

    apply(rule) {
      const n = this.auto.affectedCells(rule);
      if (n && !window.confirm(n + ' 格的颜色将按新状态数取余，部分格子可能变空。继续转换？')) return false;
      this.app.pause();
      this.app.edit();
      if (n) {
        this.before = { rule: this.auto.rule, state: { ...this.auto.state }, grid: this.auto.grid.clone() };
        $('undo-rule').hidden = false;
      }
      this.auto.setRuleKeepGrid(rule);
      this.refresh();
      this.app.changed();
      return true;
    }

    undo() {
      if (!this.before) return;
      const { rule, state, grid } = this.before;
      this.auto.setRuleKeepGrid(rule);
      this.auto.grid = grid;
      this.auto.state = state;
      this.discardUndo();
      this.refresh();
      this.app.changed();
    }

    discardUndo() {
      this.before = null;
      $('undo-rule').hidden = true;
    }
  }

  class PatternControls {
    constructor(app) {
      this.app = app;
      this.store = new CA.TemplateManager();
      this.select = $('template-select');
      this.select.onchange = () => {
        this.preview();
        $('pattern-note').hidden = true;
        $('btn-delete').disabled = !this.select.value.startsWith('c:');
      };
      $('btn-place').onclick = () => {
        const value = this.select.value;
        const pattern = value.startsWith('b:') ? CA.Templates.find(t => t.id === value.slice(2)) :
          this.store.get(value.slice(2));
        if (pattern && this.app.placeCells(pattern.cells)) {
          this.note('');
          this.app.closeSheet();
        }
      };
      $('btn-save').onclick = () => this.saveCurrent();
      $('btn-delete').onclick = () => {
        const t = this.store.get(this.select.value.slice(2));
        if (this.select.value.startsWith('c:') && t && window.confirm('确认删除「' + t.name + '」？')) {
          this.store.remove(t.id);
          this.refresh();
          this.note(this.store.pending ? '仅在本页移除。' : '图案已删除。');
        }
      };
      $('retry-storage').onclick = () => {
        this.store.save();
        this.refresh(this.select.value);
        this.note(this.store.pending ? '' : '已保存到本地。');
      };
      $('export-patterns').onclick = () => this.download();
      this.refresh();
    }

    refresh(selected) {
      this.select.replaceChildren();
      const groups = new Map();
      const add = (t, custom) => {
        const category = custom ? '自定义' : t.category;
        if (!groups.has(category)) {
          const group = document.createElement('optgroup');
          group.label = category;
          groups.set(category, group);
          this.select.append(group);
        }
        groups.get(category).append(new Option(t.name, (custom ? 'c:' : 'b:') + t.id));
      };
      CA.Templates.forEach(t => add(t, false));
      this.store.all().forEach(t => add(t, true));
      this.select.value = selected || 'b:glider';
      this.select.onchange();
      $('storage-warning').textContent = this.store.warning;
      $('storage-warning').hidden = !this.store.warning;
      $('retry-storage').hidden = this.store.locked || !this.store.pending;
      $('export-patterns').disabled = !this.store.all().length;
    }

    preview() {
      if (this.app.activeTab!=='patterns') return;
      const value = this.select.value;
      const item = value.startsWith('b:') ? CA.Templates.find(t=>t.id===value.slice(2)) :
        this.store.get(value.slice(2));
      const canvas = $('pattern-image');
      canvas.hidden = true;
      if (!item) return;
      const {left,top,width,height} = CA.patternBounds(item.cells);
      if (width*height>1048576) return;
      const grid = new CA.Grid(width,height,256);
      for (const [x,y,v=1] of item.cells) grid.set(x-left,y-top,v);
      canvas.hidden = false;
      const view = new CA.Renderer(canvas);
      view.resize(width,height);
      view.zoom(Math.min(20,view.cellSize));
      view.draw(grid);
    }

    note(text) {
      $('pattern-note').hidden = !text;
      $('pattern-note').textContent = text;
    }

    saveCurrent() {
      const auto = this.app.automaton;
      const cells = CA.TemplateManager.capture(auto.grid);
      if (!cells.length) return this.note('棋盘为空，请先绘制或放置图案。');
      const t = this.store.add($('tmpl-name').value.trim(), cells, auto.rule.constructor.id);
      this.refresh('c:' + t.id);
      $('tmpl-name').value = '';
      this.note(this.store.pending ? '' : '已保存到本地。');
    }

    download() {
      const text = JSON.stringify({ version: 2, templates: this.store.all() });
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ca-patterns.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  }

  CA.RuleControls = RuleControls;
  CA.PatternControls = PatternControls;
})(window.CA = window.CA || {});
