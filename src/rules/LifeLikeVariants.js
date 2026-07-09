/**
 * 衍生生命游戏类规则（life-like）
 * ----------------------------------------------------------------------------
 * Seeds / HighLife / Day & Night 都是“基于邻域”的生命游戏变体，
 * 因此直接复用 LifeGameRule 的逻辑，仅覆盖默认 B/S 规则即可。
 * 这展示了框架的复用性：无需重写迭代算法，换套参数就是新规则。
 */
(function (CA) {
  'use strict';

  // Seeds：只在恰好 2 个邻居处“出生”，从不存活（爆炸式生长）
  class SeedsRule extends CA.LifeGameRule {
    static get id() { return 'seeds'; }
    static get meta() {
      return {
        id: 'seeds', name: 'Seeds (B2/S)',
        description: '生命游戏变体：仅在恰好 2 个邻居处出生，细胞永不存活，呈爆炸式生长。',
        states: 2,
        configSchema: [
          { key: 'rule', label: 'B/S 规则', type: 'text', default: 'B2/S',
            help: '格式 B<出生>/S<存活>。' },
          { key: 'wrap', label: '边界环绕', type: 'checkbox', default: true },
        ],
      };
    }
  }
  CA.SeedsRule = SeedsRule;
  CA.RuleRegistry.register(SeedsRule);

  // HighLife：B36/S23，会出现“复制子”(replicator)
  class HighLifeRule extends CA.LifeGameRule {
    static get id() { return 'highlife'; }
    static get meta() {
      return {
        id: 'highlife', name: 'HighLife (B36/S23)',
        description: '生命游戏变体 B36/S23，因存在能自我复制的“复制子”而著名。',
        states: 2,
        configSchema: [
          { key: 'rule', label: 'B/S 规则', type: 'text', default: 'B36/S23',
            help: '格式 B<出生>/S<存活>。' },
          { key: 'wrap', label: '边界环绕', type: 'checkbox', default: true },
        ],
      };
    }
  }
  CA.HighLifeRule = HighLifeRule;
  CA.RuleRegistry.register(HighLifeRule);

  // Day & Night：B3678/S34678，黑白对称有趣
  class DayNightRule extends CA.LifeGameRule {
    static get id() { return 'daynight'; }
    static get meta() {
      return {
        id: 'daynight', name: 'Day & Night (B3678/S34678)',
        description: '生命游戏变体 B3678/S34678，具有昼夜对称的动力学特征。',
        states: 2,
        configSchema: [
          { key: 'rule', label: 'B/S 规则', type: 'text', default: 'B3678/S34678',
            help: '格式 B<出生>/S<存活>。' },
          { key: 'wrap', label: '边界环绕', type: 'checkbox', default: true },
        ],
      };
    }
  }
  CA.DayNightRule = DayNightRule;
  CA.RuleRegistry.register(DayNightRule);
})(window.CA = window.CA || {});
