/** 二值 RLE 子集，参照 https://golly.sourceforge.io/Help/formats.html */
(function (CA) {
  'use strict';
  const { check, dimensions, MAX_BYTES } = CA.Experiment;

  function parse(text) {
    check(text.length <= MAX_BYTES, '文件过大。');
    const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/).map(s=>s.trim())
      .filter(s=>s && !s.startsWith('#'));
    const match = /^x\s*=\s*(\d+)\s*,\s*y\s*=\s*(\d+)(?:\s*,\s*rule\s*=\s*(.+))?$/i.exec(lines.shift() || '');
    check(match, '需要 RLE 头部，例如 x = 3, y = 3, rule = B3/S23。');
    const width = Number(match[1]), height = Number(match[2]);
    dimensions(width, height);
    const rule = CA.RuleRegistry.create('life', {rule:match[3] || 'B3/S23'});
    const cells = new Uint8Array(width * height);
    let x = 0, y = 0, count = 0, done = false;
    for (const c of lines.join('').toLowerCase()) {
      if (/\s/.test(c)) continue;
      check(!done, '结束标记后还有数据。');
      if (c >= '0' && c <= '9') {
        count = count * 10 + Number(c);
        check(count > 0 && count <= Math.max(width, height), 'RLE 重复次数越界。');
        continue;
      }
      const n = count || 1;
      if (c === '!') {
        check(!count, '结束标记前有孤立数字。');
        done = true;
      } else if (c === '$') {
        y += n;
        check(y <= height, '图案超出声明的高度。');
        x = 0;
      } else {
        check(c === 'o' || c === 'b', '仅支持二值 RLE 的 b、o、$ 和 !。');
        check(y < height && x + n <= width, '图案越过声明的边界。');
        if (c === 'o') cells.fill(1, y * width + x, y * width + x + n);
        x += n;
      }
      count = 0;
    }
    check(done, '缺少 RLE 结束标记 !。');
    return {width,height,rule,cells};
  }

  // 以完整图案为单位居中，预览后才替换旧棋盘。小图案保留演化空间。
  function open(text, board) {
    const p = parse(text);
    const w = Math.max(board.width, p.width), h = Math.max(board.height, p.height);
    dimensions(w, h);
    const current = new CA.Automaton(w, h, p.rule, {wrap:board.wrap});
    const x = Math.floor((w-p.width)/2), y = Math.floor((h-p.height)/2);
    for (let i=0; i<p.height; i++) {
      current.grid.data.set(p.cells.subarray(i*p.width, (i+1)*p.width), (i+y)*w+x);
    }
    return {name:'RLE 图案', initial:CA.Experiment.snapshot(current), current};
  }

  function encode(auto) {
    check(auto.rule instanceof CA.LifeGameRule, 'RLE 只支持二值生命类规则，其他模型请用 JSON 保存。');
    const {grid} = auto;
    let x0 = grid.width, y0 = grid.height, x1 = -1, y1 = -1;
    grid.data.forEach((v,i) => {
      check(v===0||v===1,'RLE 不支持多态格值，请用 JSON 保存。');
      if (!v) return;
      const x = i % grid.width, y = Math.floor(i/grid.width);
      x0 = Math.min(x0,x); x1 = Math.max(x1,x);
      y0 = Math.min(y0,y); y1 = Math.max(y1,y);
    });
    check(x1 >= 0, '棋盘为空，无法导出图案。');
    const lines = ['x = ' + (x1-x0+1) + ', y = ' + (y1-y0+1) + ', rule = ' + auto.rule.config.rule];
    let line = '', last = y0;
    function add(n, symbol) {
      const token = (n > 1 ? String(n) : '') + symbol;
      if (line.length + token.length > 70) { lines.push(line); line = ''; }
      line += token;
    }
    for (let y=y0; y<=y1; y++) {
      let end = x1;
      while (end >= x0 && !grid.get(end,y)) end--;
      if (end < x0) continue;
      if (y > last) add(y-last, '$');
      last = y;
      for (let x=x0; x<=end;) {
        const value = grid.get(x,y), first = x++;
        while (x<=end && grid.get(x,y) === value) x++;
        add(x-first, value ? 'o' : 'b');
      }
    }
    add(1,'!');
    return lines.concat(line).join('\n') + '\n';
  }
  CA.RLE = {parse,open,encode};
})(window.CA = window.CA || {});
