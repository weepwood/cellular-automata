/**
 * LangtonsAntRule —— 兰顿蚂蚁（基于 agent 的元胞自动机）
 * ----------------------------------------------------------------------------
 * 这是「基于 agent」规则的代表，展示引擎如何支持与生命游戏截然不同的模型：
 *  - 维护一个“蚂蚁”私有状态（位置 + 朝向），存于 automaton.state。
 *  - 每代：读取蚂蚁所在格颜色 → 按转向表转向 → 翻转该格颜色 → 向前移动一格。
 *  - 转向序列（如 "RL"）长度即颜色数，支持广义兰顿蚂蚁（多色，如 "RLR"、"LLRR"）。
 *
 * 与生命游戏共享同一套 RuleEngine/Automaton 接口，证明框架的可扩展性。
 */
(function (CA) {
  'use strict';

  // 朝向：0=北(上) 1=东(右) 2=南(下) 3=西(左)
  const DX = [0, 1, 0, -1];
  const DY = [-1, 0, 1, 0];
  const DIR_NAME = ['北↑', '东→', '南↓', '西←'];

  class LangtonsAntRule extends CA.RuleEngine {
    static get id() { return 'langton-ant'; }

    static get meta() {
      return {
        id: 'langton-ant',
        name: "兰顿蚂蚁 (Langton's Ant)",
        description: '基于 agent 的元胞自动机：蚂蚁按所在格颜色转向并翻转颜色后前进，可配置多色转向序列。',
        states: 2,
        configSchema: [
          {
            key: 'turns', label: '转向序列', type: 'text', default: 'RL',
            help: '每个颜色对应的转向，长度即颜色数。R=右转, L=左转, U=掉头, N=不转。例如 "RL"、"RLR"、"LLRR"。',
          },
          { key: 'wrap', label: '边界环绕', type: 'checkbox', default: true },
        ],
      };
    }

    constructor(config = {}) {
      super(config);
      const turns = typeof this.config.turns === 'string' ? this.config.turns.trim().toUpperCase() : '';
      if (!/^[RLUN]{1,256}$/.test(turns)) {
        throw new RangeError('转向序列只能包含 R、L、U、N，长度为 1–256 个字符。');
      }
      this.config.turns = turns;
      this.turns = turns.split('');
      this._colors = Math.max(2, this.turns.length);
    }

    get states() { return this._colors; }

    createState(width, height) {
      return {
        x: Math.floor(width / 2),
        y: Math.floor(height / 2),
        dir: 0, // 初始朝北
      };
    }

    translateState(state, dx, dy) {
      return { ...state, x: state.x + dx, y: state.y + dy };
    }

    step(grid, state, opts) {
      const wrap = opts.wrap !== undefined ? opts.wrap : this.config.wrap;
      const w = grid.width, h = grid.height;

      const color = grid.get(state.x, state.y);
      const turn = this.turns[color % this.turns.length] || 'N';

      let dir = state.dir;
      if (turn === 'R') dir = (dir + 1) % 4;
      else if (turn === 'L') dir = (dir + 3) % 4;
      else if (turn === 'U') dir = (dir + 2) % 4;
      // 'N' 不转向

      const nextColor = (color + 1) % this._colors;
      grid.set(state.x, state.y, nextColor);

      // 前进一格
      let nx = state.x + DX[dir];
      let ny = state.y + DY[dir];
      if (wrap) {
        nx = (nx + w) % w;
        ny = (ny + h) % h;
      } else {
        nx = Math.max(0, Math.min(w - 1, nx));
        ny = Math.max(0, Math.min(h - 1, ny));
      }
      state.x = nx;
      state.y = ny;
      state.dir = dir;
    }

    stateInfo(state) {
      return `蚂蚁位置 (${state.x}, ${state.y}) · 朝向 ${DIR_NAME[state.dir]}`;
    }
  }

  CA.LangtonsAntRule = LangtonsAntRule;
  CA.RuleRegistry.register(LangtonsAntRule);
})(window.CA = window.CA || {});
