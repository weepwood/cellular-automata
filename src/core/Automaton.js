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
      this.wrap = options.wrap !== false; // 边界是否环绕（环面拓扑）
      this.rule = rule;
      this.grid = new CA.Grid(width, height, rule.states);
      this.state = rule.createState(width, height);
      this.generation = 0;
    }

    /** 切换规则类型，并清空网格与状态 */
    setRule(rule) {
      this.rule = rule;
      this.grid = new CA.Grid(this.width, this.height, rule.states);
      this.state = rule.createState(this.width, this.height);
      this.generation = 0;
    }

    /**
     * 切换规则（类型或配置）但保留当前网格内容与代数。
     * 仅重建规则私有状态（如蚂蚁位置）。
     */
    setRuleKeepGrid(rule) {
      this.rule = rule;
      this.grid.states = rule.states;
      for (let i=0;i<this.grid.data.length;i++) this.grid.data[i] %= rule.states;
      this.state = rule.createState(this.width, this.height);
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
