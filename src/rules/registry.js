/**
 * RuleRegistry —— 规则注册表（插件入口）
 * ----------------------------------------------------------------------------
 * 所有规则文件在加载时调用 register() 自我注册，UI 通过 all() 发现全部规则。
 * 这是“插件化接入新规则”的核心：新增规则文件只需被 index.html 引入并执行
 * register()，无需改动其它任何代码。
 */
(function (CA) {
  'use strict';

  const registry = {};
  const order = [];

  CA.RuleRegistry = {
    register(ruleClass) {
      const id = ruleClass.id;
      if (!id || id === 'rule') throw new Error('规则必须定义唯一的静态 id');
      registry[id] = ruleClass;
      if (order.indexOf(id) === -1) order.push(id);
    },
    get(id) { return registry[id]; },
    all() { return order.map(id => registry[id]); },
    create(id, config) {
      const C = registry[id];
      if (!C) throw new Error('未知规则: ' + id);
      return new C(config || {});
    },
    ids() { return order.slice(); },
  };
})(window.CA = window.CA || {});
