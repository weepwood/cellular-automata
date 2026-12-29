/** 只在验证完整后安装状态。快照保留每个格值，包括随机起点和蚂蚁私有状态。 */
(function (CA) {
  'use strict';
  const MAX_CELLS = 2048 * 2048;
  const MAX_BYTES = 12 * 1024 * 1024;
  const supported = ['life', 'seeds', 'highlife', 'daynight', 'langton-ant'];
  const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  function check(ok, message) { if (!ok) throw new Error(message); }

  function dimensions(w, h) {
    check(integer(w, 1, MAX_CELLS) && integer(h, 1, MAX_CELLS) && w * h <= MAX_CELLS,
      '尺寸无效，棋盘最多支持 4,194,304 格。');
  }

  function snapshot(auto, storedCells) {
    const {width, height, rule, wrap, generation, state, grid} = auto;
    return {width, height, ...(auto.depth ? {depth:auto.depth} : {}), ruleId: rule.constructor.id, config: {...rule.config},
      wrap, generation, state: {...state}, cells: storedCells || Array.from(grid.data)};
  }

  function fromSnapshot(data) {
    check(data && typeof data === 'object', '缺少实验快照。');
    const {width, height, ruleId, config, wrap, generation, state, cells} = data;
    dimensions(width, height);
    const volume = ruleId==='life-3d';
    if (volume) {
      check([width,height,data.depth].every(n=>integer(n,1,96)), '三维尺寸无效。');
    } else check(data.depth===undefined,'二维棋盘不应包含深度。');
    check(volume || supported.includes(ruleId), '无法识别此规则。');
    check(typeof wrap === 'boolean' && config?.wrap === wrap, '边界设置不一致。');
    check(integer(generation, 0, Number.MAX_SAFE_INTEGER - 1), '代数无效。');
    const agent = ruleId === 'langton-ant';
    const key = agent ? 'turns' : 'rule';
    check(typeof config[key] === 'string' && config[key].length <= 4096, '规则参数无效。');
    const rule = volume ? new CA.VolumeRule(config.rule,wrap) : CA.RuleRegistry.create(ruleId, { [key]: config[key], wrap });
    check(state && typeof state === 'object' && !Array.isArray(state), '缺少规则状态。');
    if (agent) {
      check(integer(state.x, 0, width - 1) && integer(state.y, 0, height - 1) &&
        integer(state.dir, 0, 3), '蚂蚁位置或朝向无效。');
    } else check(!Object.keys(state).length, '生命类规则不应包含私有状态。');
    check((Array.isArray(cells) || cells instanceof Uint8Array) && cells.length === width * height * (volume ? data.depth : 1) &&
      cells.every(v => integer(v, 0, rule.states - 1)), '网格长度或颜色超出规则范围。');
    const result = volume ? new CA.Volume(width,height,data.depth,rule) : new CA.Automaton(width, height, rule);
    result.grid.setAll(cells);
    result.generation = generation;
    if (agent) result.state = { x: state.x, y: state.y, dir: state.dir };
    return result;
  }

  // 新增的大盘用逐字节编码，原有的小盘仍能交给旧版本读取。
  function compact(data){
    const chunks=[];
    for(let i=0;i<data.length;i+=8192)chunks.push(String.fromCharCode(...data.slice(i,i+8192)));
    return btoa(chunks.join(''));
  }
  function expand(frame){
    check(typeof frame?.cells==='string'&&frame.cells.length<=Math.ceil(MAX_CELLS/3)*4,'大盘数据无效。');
    let bytes;
    try{bytes=atob(frame.cells);}catch{throw Error('无法读取大盘格值。');}
    frame.cells=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++)frame.cells[i]=bytes.charCodeAt(i);
  }
  function pack(name, initial, current) {
    if(current.grid.data.length>1048576){
      const now=snapshot(current,current.grid.data);
      const json=JSON.stringify({format:'ca-experiment',version:2,encoding:'u8-base64',name,
        initial:{...initial,cells:compact(initial.cells)},current:{...now,cells:compact(now.cells)}});
      check(json.length<=MAX_BYTES,'实验过大，无法导出。');
      return json;
    }
    const json = JSON.stringify({format:'ca-experiment', version:1, name,
      initial:{...initial,cells:Array.from(initial.cells)}, current:snapshot(current)});
    check(json.length <= MAX_BYTES, '实验过大，无法导出。');
    return json;
  }

  function unpack(text) {
    check(text.length <= MAX_BYTES, '文件过大。');
    let file;
    try { file = JSON.parse(text); } catch { throw new Error('JSON 文件不完整或格式错误。'); }
    const packed=file?.version===2&&file.encoding==='u8-base64';
    check(file?.format === 'ca-experiment' && (packed||file.version===1), '不支持的实验格式或版本。');
    check(typeof file.name === 'string' && file.name.length <= 100, '实验名称无效。');
    if(packed){expand(file.initial);expand(file.current);}
    const initial = fromSnapshot(file.initial);
    const current = fromSnapshot(file.current);
    check(initial.width === current.width && initial.height === current.height && initial.depth===current.depth &&
      initial.rule.constructor === current.rule.constructor &&
      JSON.stringify(initial.rule.config) === JSON.stringify(current.rule.config) &&
      initial.generation <= current.generation, '起点与进度的尺寸、规则或代数不一致。');
    return {name:file.name, initial:snapshot(initial,packed?initial.grid.data:undefined), current};
  }

  // 历史窗口只复制数据和私有状态。手工编辑、换规则或改边界时重设独立起点。
  class Timeline {
    constructor(auto) {
      this.auto = auto;
      this.reset();
    }

    reset(initial) {
      this.frames = [];
      this.limit = Math.min(256, Math.floor(16 * 1024 * 1024 / this.auto.grid.data.length));
      this.record();
      // 首帧不会被原地更改。直接复用其数据，绘制长笔画时不为每个点分配普通数组。
      this.initial = initial || snapshot(this.auto,this.frames[0].data);
      this.bookmark = initial ? this.frames[0] : null;
    }

    record() {
      const a = this.auto;
      if (this.index < this.frames.length - 1) this.frames.length = this.index + 1;
      this.frames.push({data:a.grid.data.slice(), state:{...a.state}, generation:a.generation,
        population:a.population});
      if (this.frames.length > this.limit) this.frames.shift();
      this.index = this.frames.length - 1;
    }

    step() {
      if (this.index + 1 < this.frames.length) return this.seek(this.index + 1);
      this.auto.step();
      this.record();
    }

    restore(frame) {
      this.auto.grid.setAll(frame.data);
      this.auto.state = {...frame.state};
      this.auto.generation = frame.generation;
    }

    seek(index) {
      if (!integer(index, 0, this.frames.length - 1)) return;
      this.index = index;
      this.restore(this.frames[index]);
    }

    restart() {
      this.bookmark = this.frames[this.frames.length - 1];
      this.restore({data:this.initial.cells, generation:this.initial.generation, state:this.initial.state});
      this.frames = [];
      this.record();
    }

    returnToBookmark() {
      if (!this.bookmark) return;
      this.restore(this.bookmark);
      this.frames = [this.bookmark];
      this.index = 0;
    }

    export(name) { return pack(name, this.initial, this.auto); }
  }

  CA.Experiment = {snapshot, fromSnapshot, pack, unpack, check, dimensions, MAX_BYTES, MAX_CELLS};
  CA.Timeline = Timeline;
})(window.CA = window.CA || {});
