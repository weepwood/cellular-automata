/**
 * LifeGameRule —— 康威生命游戏（可配置 B/S 规则）
 * ----------------------------------------------------------------------------
 * 完整实现生命游戏逻辑：网格初始化由上层负责，本类只负责「一代迭代」与规则配置。
 * 通过 B/S（出生/存活）规则字符串支持任意生命游戏类（life-like）规则，例如：
 *   B3/S23  标准康威生命游戏
 *   B36/S23 HighLife（会产生复制子）
 *   B2/S    Seeds
 *   B3678/S34678 Day & Night
 * 也支持 23/3 简写（存活/出生）。
 *
 * 这是「基于邻域」规则的代表：step() 根据每个细胞邻居数查表决定下一状态。
 */
(function (CA) {
  'use strict';

  class LifeGameRule extends CA.RuleEngine {
    static get id() { return 'life'; }

    static get meta() {
      return {
        id: 'life',
        name: '生命游戏 (Conway Life)',
        description: '经典康威生命游戏，基于 Moore 邻域的 B/S 规则，可自定义出生与存活条件。',
        states: 2,
        configSchema: [
          {
            key: 'rule', label: 'B/S 规则', type: 'text', default: 'B3/S23',
            help: '格式 B<出生>/S<存活>，如 B3/S23；也支持 23/3 简写（存活/出生）。',
          },
          { key: 'wrap', label: '边界环绕', type: 'checkbox', default: true },
        ],
      };
    }

    constructor(config = {}) {
      super(config);
      this.parseRule(this.config.rule);
    }

    /** 解析 B/S 规则字符串为出生/存活集合 */
    parseRule(str) {
      const value = String(str).toUpperCase().replace(/\s/g, '');
      if (value.length>4096) throw new RangeError('B/S 规则过长。');
      const full = /^B([0-8]*)\/S([0-8]*)$/.exec(value);
      const short = /^([0-8]*)\/([0-8]*)$/.exec(value);
      if (!full && (!short || value === '/')) {
        throw new RangeError('请输入 B3/S23、B2/S 或 23/3 这样的规则，邻居数为 0–8。');
      }
      const birth = full ? full[1] : short[2];
      const survival = full ? full[2] : short[1];
      this.birth = new Set(Array.from(birth, Number));
      this.survival = new Set(Array.from(survival, Number));
      this.config.rule = 'B' + birth + '/S' + survival;
    }

    step(grid, state, opts) {
      const wrap = opts.wrap !== undefined ? opts.wrap : this.config.wrap;
      const w = grid.width, h = grid.height;
      const next = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const n = grid.countLiveNeighbors(x, y, wrap);
          const alive = grid.get(x, y) !== 0;
          let v = 0;
          if (alive) v = this.survival.has(n) ? 1 : 0;
          else v = this.birth.has(n) ? 1 : 0;
          next[y * w + x] = v;
        }
      }
      grid.setAll(next);
    }
  }

  CA.LifeGameRule = LifeGameRule;
  CA.RuleRegistry.register(LifeGameRule);
})(window.CA = window.CA || {});
