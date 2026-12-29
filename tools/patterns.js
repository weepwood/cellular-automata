'use strict';
const assert = require('node:assert/strict');

// 非环绕棋盘，按当前模板方向和相位逐格比较。
// 参考 https://copy.sh/life/examples/lwss.rle（水平镜像）和 gosperglidergun.rle
module.exports = function patternTests(CA) {
  const W = 140, H = 125, margin = 40
  function start(id) {
    const patterns = CA.Templates.filter(t => t.id === id)
    assert.equal(patterns.length, 1, '缺失或重复的图案 ' + id)
    const sim = new CA.Automaton(W, H, CA.RuleRegistry.create('life', {rule:'B3/S23'}), {wrap:false})
    for (const [x,y] of patterns[0].cells) sim.grid.set(x + margin, y + margin, 1)
    assert.equal(sim.population, patterns[0].cells.length, '坐标重复或越界')
    return sim
  }
  function cells(sim) {
    const result = []
    sim.grid.data.forEach((s,i) => {
      if (s) result.push([i % W - margin, Math.floor(i / W) - margin])
    })
    return result
  }
  function same(a,b,dx=0,dy=0) {
    return a.length === b.length && a.every(([x,y],i) => x === b[i][0]+dx && y === b[i][1]+dy)
  }
  function periodic(id,period,dx,dy) {
    const sim = start(id), orig = cells(sim)
    assert.ok(orig.length > 0, '初始图案为空')
    for (let t=1;t<=period*3;t++) {
      sim.step()
      const current = cells(sim)
      if (t < period) assert.ok(!same(current,orig), '过早复原，第 ' + t + ' 代')
      if (t % period === 0) {
        const x = dx*t/period, y = dy*t/period
        assert.ok(same(current, orig, x, y),
          '第 '+t+' 代未按 ('+x+', '+y+') 平移复原，初始 '+orig.length+' 格，实际 '+current.length+' 格')
      }
    }
  }
  function checkGun() {
    const sim = start('gosper'), orig = cells(sim)
    const inBox = ([x,y]) => x>=0 && x<36 && y>=0 && y<9
    assert.ok(orig.length>0 && orig.every(inBox), '起始枪体超出参考范围')
    const errors = []
    if (orig.length!==36) errors.push('初态为 '+orig.length+' 格，参考相位为 36 格')
    let first
    for (let t=1;t<=120;t++) {
      sim.step()
      if (t % 30 === 0) {
        const live = cells(sim)
        if (!same(live.filter(inBox),orig)) errors.push('第 '+t+' 代枪体未复原')
        if (live.length!==36+t/30*5) errors.push('第 '+t+' 代总数 '+live.length+'，预期 '+(36+t/30*5))
        if (t===30) first=live.filter(p=>!inBox(p))
      }
      if (t===34) {
        const moved = cells(sim).filter(([,y]) => y>=9)
        if (first.length!==5 || !same(moved,first,1,1)) errors.push('第 30 至 34 代未检出向右下平移一格的五格滑翔机')
      }
    }
    assert.ok(!errors.length,errors.join('，'))
  }
  const specs = [
    ['block',1,0,0],['beehive',1,0,0],['loaf',1,0,0],['boat',1,0,0],['tub',1,0,0],
    ['blinker',2,0,0],['toad',2,0,0],['beacon',2,0,0],['pulsar',3,0,0],
    ['glider',4,1,1],['lwss',4,2,0],
    ['ship',1,0,0],['snake',1,0,0],['barge',1,0,0],['longboat',1,0,0],
    ['clock',2,0,0],['pentadecathlon',15,0,0],['quartet',2,0,0],
    ['mwss',4,2,0],['hwss',4,2,0],['twins',3,0,0]
  ]
  const tests = specs.map(args=>[args[0],()=>periodic(...args)])
  tests.push(['gosper',checkGun])
  return tests;
};
