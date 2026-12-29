/** 两侧各有自己的引擎与历史，只有一个推进/回退入口。 */
(function (CA) {
  'use strict';
  CA.advancePair = function(sides,update) {
    update(sides[0],0);
    update(sides[1],1);
  };

  function sample(task, source) {
    if (task === 'current') {
      if (!(source.rule instanceof CA.LifeGameRule)) throw Error('需要二值生命类规则。');
      return {width:source.width,height:source.height,wrap:source.wrap,data:source.grid.data.slice()};
    }
    const [width,height] = task === 'gosper' ? [68,46] : [9,9];
    const grid = new CA.Grid(width,height,2);
    if (task === 'six') {
      for (const y of [3,5]) for (const x of [3,4,5]) grid.set(x,y,1);
    } else {
      const cells = CA.Templates.find(t=>t.id === task).cells;
      const [dx,dy] = task === 'blinker' ? [3,4] : [5,6];
      for (const [x,y] of cells) grid.set(x+dx,y+dy,1);
    }
    return {width,height,wrap:false,data:grid.data};
  }

  class Comparison {
    constructor(seed, ruleA, ruleB) {
      const {width,height,wrap,data} = seed;
      this.sides = [ruleA,ruleB].map(rule=>{
        const auto = new CA.Automaton(width,height,CA.RuleRegistry.create('life',{rule,wrap}));
        auto.grid.setAll(data);
        return new CA.Timeline(auto);
      });
      this.x = Math.floor(width/2);
      this.y = Math.floor(height/2);
      this.mask = new Uint8Array(data.length);
      this.diff = 0;
    }

    advance(action) {
      CA.advancePair(this.sides,t=>{
        if (action === 'back') t.seek(t.index-1);
        else if (action === 'restart') t.restart();
        else t.step();
      });
      const [a,b] = this.sides.map(t=>t.auto.grid.data);
      this.diff = 0;
      for (let i=0; i<a.length; i++) this.diff += this.mask[i] = a[i] ^ b[i];
    }

    explain(t) {
      const {auto,index,frames} = t;
      const {x,y} = this;
      // 优先解释已发生的变化。起点和历史窗口最早一帧只能预测下一代。
      const grid = Object.create(auto.grid);
      if (index) grid.data = frames[index-1].data;
      const neighbors = grid.countLiveNeighbors(x,y,auto.wrap);
      const alive = !!grid.get(x,y);
      const result = (alive ? auto.rule.survival : auto.rule.birth).has(neighbors);
      return {neighbors,alive,result,predict:!index,
        condition:(alive?'S':'B')+neighbors,
        outcome:alive ? (result?'存活':'死亡') : (result?'出生':'保持空白')};
    }
  }
  CA.Comparison = Comparison;
  CA.comparisonSeed = sample;
})(window.CA = window.CA || {});
