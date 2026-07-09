/**
 * TemplateManager —— 自定义模版管理
 * ----------------------------------------------------------------------------
 * 负责自定义模版的持久化（localStorage）与增删查。
 * 与内置模版库（CA.Templates）分离：内置为只读，自定义可保存/删除。
 * 若运行环境不支持 localStorage（如某些 file:// 场景），则自动降级为内存模式。
 */
(function (CA) {
  'use strict';

  const KEY = 'ca_templates_v1';

  class TemplateManager {
    constructor() {
      this.custom = this._load();
    }

    _load() {
      try {
        const raw = localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : [];
      } catch (e) {
        return [];
      }
    }

    _save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.custom));
      } catch (e) {
        /* 不支持持久化时静默降级为内存模式 */
      }
    }

    all() { return this.custom; }

    get(id) { return this.custom.find(t => t.id === id); }

    /** 保存当前网格内容为自定义模版，返回新模版对象 */
    add(name, cells) {
      const t = {
        id: 'custom_' + Date.now(),
        name: name || ('自定义 ' + (this.custom.length + 1)),
        category: '自定义',
        cells: cells,
        custom: true,
      };
      this.custom.push(t);
      this._save();
      return t;
    }

    remove(id) {
      this.custom = this.custom.filter(t => t.id !== id);
      this._save();
    }
  }

  CA.TemplateManager = TemplateManager;
})(window.CA = window.CA || {});
