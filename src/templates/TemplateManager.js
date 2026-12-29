/** 图案 v2 保留格值。v1 只读，首次成功写入 v2 后才切换数据源。 */
(function (CA) {
  'use strict';
  const OLD = 'ca_templates_v1';
  const KEY = 'ca_templates_v2';

  function valid(t) {
    return t && typeof t.id === 'string' && t.id && typeof t.name === 'string' &&
      Array.isArray(t.cells) && t.cells.length > 0 && t.cells.every(cell =>
        Array.isArray(cell) && (cell.length === 2 || cell.length === 3) &&
        cell.every(Number.isSafeInteger) && cell[0] >= 0 && cell[1] >= 0 &&
        (cell.length === 2 || (cell[2] > 0 && cell[2] < 256)));
  }

  function bounds(cells) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity, max = 0;
    for (const [x, y, value = 1] of cells) {
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      max = Math.max(max, value);
    }
    return { left, top, width: right - left + 1, height: bottom - top + 1, max };
  }

  class TemplateManager {
    constructor() {
      this.custom = [];
      this.warning = '';
      this.locked = false;
      this.pending = false;
      try {
        this.source = localStorage.getItem(KEY);
        this.legacy = this.source === null ? localStorage.getItem(OLD) : null;
        const raw = this.source ?? this.legacy;
        if (raw === null) return;
        const records = JSON.parse(raw);
        if (!Array.isArray(records)) throw Error('Invalid template list');
        const ids = new Set();
        for (const record of records) {
          if (valid(record) && !ids.has(record.id)) {
            this.custom.push(record);
            ids.add(record.id);
          } else {
            this.protect('已跳过损坏或重复的模板，原数据已保留。');
          }
        }
      } catch (error) {
        this.protect('无法读取本地模板，未覆盖原数据。');
      }
    }

    protect(message) {
      this.locked = true;
      this.warning = message + '更改仅本次有效，请导出备份。';
    }

    save() {
      this.pending = true;
      if (this.locked) return false;
      try {
        if (localStorage.getItem(KEY) !== this.source ||
            (this.source === null && localStorage.getItem(OLD) !== this.legacy)) {
          this.protect('其他页面已更新模板，未覆盖其更改。');
          return false;
        }
        const text = JSON.stringify(this.custom);
        localStorage.setItem(KEY, text);
        if (localStorage.getItem(KEY) !== text) {
          this.protect('写入后核对失败。');
          return false;
        }
        this.source = text;
        this.warning = '';
        this.pending = false;
        return true;
      } catch (error) {
        this.warning = '本地保存失败，更改仅本次有效。请导出备份或清理空间后重试。';
        return false;
      }
    }

    all() { return this.custom; }
    get(id) { return this.custom.find(t => t.id === id); }

    add(name, cells, ruleId) {
      let id = 'custom_' + Date.now();
      while (this.get(id)) id += '_';
      const t = { id, name: name || '自定义 ' + (this.custom.length + 1),
        category: '自定义', cells, ruleId, custom: true };
      if (!valid(t)) throw new RangeError('模板必须包含有效的单元格。');
      const {width,height} = bounds(cells);
      Object.assign(t,{width,height});
      this.custom.push(t);
      this.save();
      return t;
    }

    remove(id) {
      this.custom = this.custom.filter(t => t.id !== id);
      this.save();
    }

    static validateBackup(records) {
      if (!records.length || !records.every(valid)) throw Error('备份中含有无效图案，未导入。');
      return records.map(({id,name,cells,ruleId}) => {
        const {width,height} = bounds(cells);
        if (width*height>CA.Experiment.MAX_CELLS) throw Error('备份含超出棋盘容量的图案，未导入。');
        return {id,name,cells,ruleId,width,height,custom:true};
      });
    }

    merge(records) {
      const keys = new Set(this.custom.map(t => JSON.stringify([t.name,t.cells])));
      const ids = new Set(this.custom.map(t => t.id));
      let count = 0;
      for (const t of records) {
        const key = JSON.stringify([t.name,t.cells]);
        if (keys.has(key)) continue;
        let id = t.id;
        while (ids.has(id)) id += '_';
        this.custom.push({...t,id});
        ids.add(id);
        keys.add(key);
        count++;
      }
      if (count) this.save();
      return count;
    }

    static capture(grid) {
      const cells = [];
      grid.data.forEach((value, i) => {
        if (value) cells.push([i % grid.width, Math.floor(i / grid.width), value]);
      });
      const { left, top } = bounds(cells);
      return cells.map(([x, y, value]) => [x - left, y - top, value]);
    }
  }

  CA.patternBounds = bounds;
  CA.TemplateManager = TemplateManager;
})(window.CA = window.CA || {});
