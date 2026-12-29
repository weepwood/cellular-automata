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

  CA.RuleControls = RuleControls;
})(window.CA = window.CA || {});
