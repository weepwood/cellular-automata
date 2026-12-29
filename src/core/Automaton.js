/**
 * Automaton —— 自动机控制器
 * ----------------------------------------------------------------------------
 * 将「网格 + 规则 + 规则私有状态」绑在一起，对外提供 step / reset /
 * setDimensions / setRuleKeepGrid 等统一操作。是 UI 与具体规则之间的
 * 唯一耦合点，使上层无需关心规则细节。
 */
(function (CA) {
  'use strict';

  class Automaton {
    constructor(width, height, rule, options = {}) {
      this.width = width;
      this.height = height;
      this.rule = rule;
      this.setWrap(options.wrap ?? rule.config.wrap ?? true);
      this.grid = new CA.Grid(width, height, rule.states);
      this.state = rule.createState(width, height);
      this.generation = 0;
    }

    /** 切换规则类型，并清空网格与状态 */
    setRule(rule) {
      this.rule = rule;
      this.setWrap(rule.config.wrap ?? this.wrap);
      this.grid = new CA.Grid(this.width, this.height, rule.states);
      this.state = rule.createState(this.width, this.height);
      this.generation = 0;
    }

    setWrap(enabled) {
      this.wrap = enabled;
      this.rule.config.wrap = enabled;
    }

    affectedCells(rule) {
      if (this.grid.states <= rule.states) return 0;
      return this.grid.data.reduce((n, value) => n + (value >= rule.states ? 1 : 0), 0);
    }

    /** 同一规则改参数时保留私有状态，换模型才创建新状态。 */
    setRuleKeepGrid(rule) {
      if (this.rule.constructor !== rule.constructor) {
        this.state = rule.createState(this.width, this.height);
      }
      this.rule = rule;
      this.setWrap(rule.config.wrap ?? this.wrap);
      if (this.grid.states > rule.states) {
        for (let i = 0; i < this.grid.data.length; i++) this.grid.data[i] %= rule.states;
      }
      this.grid.states = rule.states;
    }

    /** 只允许扩展，已有内容和规则状态使用相同的偏移。 */
    expand(width, height) {
      if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
          width < this.width || height < this.height || width * height > 2048 * 2048) {
        throw new RangeError('棋盘只能扩大，最多支持 4,194,304 格。');
      }
      const dx = Math.floor((width - this.width) / 2);
      const dy = Math.floor((height - this.height) / 2);
      const next = new CA.Grid(width, height, this.grid.states);
      for (let y = 0; y < this.height; y++) {
        const start = y * this.width;
        next.data.set(this.grid.data.subarray(start, start + this.width), next.idx(dx, y + dy));
      }
      this.state = this.rule.translateState(this.state, dx, dy);
      this.width = width;
      this.height = height;
      this.grid = next;
    }

    /** 改变网格尺寸，重建网格与状态 */
    setDimensions(width, height) {
      this.width = width;
      this.height = height;
      this.grid = new CA.Grid(width, height, this.rule.states);
      this.state = this.rule.createState(width, height);
      this.generation = 0;
    }

    /** 清空网格、重建状态、代数归零 */
    reset() {
      this.grid.clear();
      this.state = this.rule.createState(this.width, this.height);
      this.generation = 0;
    }

    /** 推进一代 */
    step() {
      this.rule.step(this.grid, this.state, { wrap: this.wrap });
      this.generation++;
    }

    get population() { return this.grid.population(); }
  }

  CA.Automaton = Automaton;
})(window.CA = window.CA || {});
