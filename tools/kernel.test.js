'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window={};
for (const file of ['core/Grid','core/RuleEngine','core/Automaton','rules/registry',
  'rules/LifeGameRule','templates/library']) require('../src/'+file);
const CA=window.CA;

test('36 个图案的 ID、格值与坐标不重叠',()=>{
  assert.equal(CA.Templates.length,36);
  assert.equal(new Set(CA.Templates.map(t=>t.id)).size,36);
  assert.equal(new Set(CA.Templates.map(t=>t.category)).size,7);
  for (const t of CA.Templates) {
    assert.ok(t.cells.length>0);
    assert.equal(new Set(t.cells.map(c=>c.join(','))).size,t.cells.length);
    for (const c of t.cells) assert.ok(c.every(n=>Number.isSafeInteger(n) && n>=0));
  }
});

test('新内核逐格对照原八方向计数，含环绕重合、极端长宽比与 B0',()=>{
  for (const [w,h] of [[1,1],[1,9],[13,1],[2,2],[3,7],[77,43],[1024,128]]) {
    for (const wrap of [false,true]) for (const rule of ['B3/S23','B0/S08','B36/S23','B2/S','B3678/S34678']) {
      const a=new CA.Automaton(w,h,new CA.LifeGameRule({rule,wrap}));
      let seed=65;
      a.grid.data.forEach((_,i)=>a.grid.data[i]=((seed=(seed*1664525+1013904223)>>>0)<.3*2**32)?1:0);
      const before=a.grid.data;
      for(let t=0;t<(w>100?3:20);t++) {
        const expected=new Uint8Array(w*h);
        for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
          const live=a.grid.get(x,y);
          const count=a.grid.countLiveNeighbors(x,y,wrap);
          expected[y*w+x]=Number((live?a.rule.survival:a.rule.birth).has(count));
        }
        a.step();
        assert.equal(a.grid.data,before);
        assert.deepEqual(a.grid.data,expected);
      }
    }
  }
});
