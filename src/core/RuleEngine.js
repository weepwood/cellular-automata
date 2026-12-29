/**
 * RuleEngine —— 规则引擎抽象基类
 * ----------------------------------------------------------------------------
 * 所有元胞自动机规则都必须继承此类并实现 step() 方法。
 *
 * 设计要点（可扩展性）：
 *  - meta：静态元数据，包含 id、名称、描述、状态数、配置表单 schema。
 *    UI 据此自动生成配置面板，新增规则无需改动界面代码。
 *  - configSchema：声明本规则可调参数（文本/勾选），由 App 动态渲染。
 *  - createState()：创建规则私有的“持久状态”（如兰顿蚂蚁的位置/朝向），
 *    与网格数据分离，使引擎既能支持“基于邻域”的规则（生命游戏），
 *    也能支持“基于 agent”的规则（兰顿蚂蚁）。
 *  - step()：推进一代。直接修改 grid，并可读写 state。
 *
 * 新增一种规则只需：继承 RuleEngine → 实现 step/meta → 调用
 * CA.RuleRegistry.register(MyRule) 即可被系统发现。
 */
(function (CA) {
  'use strict';

  class RuleEngine {
    constructor(config = {}) {
      this.config = Object.assign({}, this.constructor.defaultConfig || {}, config);
    }

    /** 规则唯一标识（注册表键、持久化键） */
    static get id() { return 'rule'; }

    /** 元数据：驱动 UI 自动生成配置面板 */
    static get meta() {
      return {
        id: this.id,
        name: 'Rule',
        description: '',
        states: 2,
        configSchema: [],
      };
    }

    static get defaultConfig() {
      const d = {};
      (this.meta.configSchema || []).forEach(it => { d[it.key] = it.default; });
      return d;
    }

    /** 本规则实际使用的状态数（可能随配置变化，如广义兰顿蚂蚁） */
    get states() { return this.constructor.meta.states || 2; }

    /** 创建规则私有状态；在 (重新)初始化时调用 */
    createState(/* width, height */) {
      return {};
    }

    /** 棋盘扩展时，规则可以按新原点平移其私有状态。 */
    translateState(state, dx, dy) { return state; }

    /**
     * 推进一代。
     * @param {CA.Grid} grid 网格（直接修改）
     * @param {Object} state 规则私有状态（可读写）
     * @param {Object} opts 运行选项，如 { wrap: boolean }
     */
    step(/* grid, state, opts */) {
      throw new Error('RuleEngine.step() 未被实现');
    }

    /** 可选：返回多状态调色板（数组，下标即状态值） */
    palette() { return null; }

    /** 可选：返回人类可读的规则运行信息（如蚂蚁位置/朝向） */
    stateInfo(/* state */) { return ''; }
  }

  CA.RuleEngine = RuleEngine;
})(window.CA = window.CA || {});
