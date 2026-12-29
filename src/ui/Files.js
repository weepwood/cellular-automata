(function (CA) {
  'use strict';
  const $ = id => document.getElementById(id);
  const PREFIX = 'ca_lab_v1:';

  function download(name, content, type) {
    const uri = URL.createObjectURL(new Blob([content], {type}));
    const link = document.createElement('a');
    link.href = uri;
    link.download = name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(uri),30000);
  }

  class Files {
    constructor(app) {
      this.app = app;
      this.sequence = 0;
      this.list = $('saved-experiments');
      this.list.onchange = () => this.cancel();
      $('save-experiment').onclick = () => this.tryAction(()=>this.save());
      $('read-experiment').onclick = () => this.tryAction(()=>{
        this.cancel();
        this.preview(CA.Experiment.unpack(this.savedText()));
      });
      $('delete-experiment').onclick = () => this.tryAction(()=>{
        if (this.list.value && window.confirm('删除所选本地实验？已导出的文件不会受影响。')) {
          localStorage.removeItem(this.list.value);
          this.cancel();
          this.refresh();
        }
      });
      $('export-json').onclick = () => this.tryAction(()=>{
        download('experiment-' + app.session.auto.generation + '.json',this.json(),'application/json');
      });
      $('export-rle').onclick = () => this.tryAction(()=>{
        download('pattern.rle',CA.RLE.encode(app.session.auto),'text/plain');
      });
      $('import-file').onchange = e => this.import(e.target);
      $('cancel-open').onclick = () => this.cancel();
      $('accept-open').onclick = () => this.accept();
      $('history').oninput = e => {
        app.pause();
        app.session.seek(Number(e.target.value));
        app.render();
      };
      $('bookmark').onclick = () => {
        app.pause();
        app.session.returnToBookmark();
        app.render();
      };
      this.tryAction(()=>this.refresh());
    }

    message(text, error=false) {
      $('file-note').textContent = text;
      $('file-note').classList.toggle('error',error);
      if (text && this.app.activeTab==='files') $('file-note').scrollIntoView({block:'nearest'});
    }

    tryAction(fn) {
      this.message('');
      try { fn(); } catch (error) {
        this.message(error.name === 'Error' || error.name === 'RangeError' ? error.message :
          '本地存储不可用或空间不足。当前实验仍在，请导出 JSON 文件。', true);
      }
    }

    name() { return $('exp-name').value.trim() || '实验 · 第 ' + this.app.session.auto.generation + ' 代'; }
    json() { return this.app.session.export(this.name()); }

    savedText() {
      if (!this.list.value?.startsWith(PREFIX)) throw Error('请先选择实验。');
      const text = localStorage.getItem(this.list.value);
      if (!text) throw Error('未找到这份实验，请重新打开面板。');
      return text;
    }

    refresh(selected) {
      this.list.replaceChildren();
      $('read-experiment').disabled = $('delete-experiment').disabled = true;
      const keys = [];
      for (let i=0; i<localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(PREFIX)) keys.push(key);
      }
      for (const key of keys.sort().reverse()) {
        let label;
        try {
          const data = JSON.parse(localStorage.getItem(key));
          label = data.name + '  /  ' + data.current.generation + ' 代';
        } catch { label = '损坏的实验 · ' + key.slice(PREFIX.length); }
        this.list.add(new Option(label,key));
      }
      if (selected) this.list.value = selected;
      if (!keys.length) this.list.add(new Option('暂无本地实验',''));
      $('read-experiment').disabled = $('delete-experiment').disabled = !keys.length;
    }

    save() {
      this.cancel();
      const name = PREFIX + Date.now() + '-' + Math.random().toString(36).slice(2,8);
      const text = this.json();
      localStorage.setItem(name,text);
      if (localStorage.getItem(name) !== text) throw Error('保存核对失败，请导出 JSON。');
      this.refresh(name);
      this.message('已另存起点和当前进度。');
    }

    cancel() {
      this.sequence++;
      this.pending = null;
      $('preview').hidden = true;
      this.message('');
    }

    async import(input) {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      this.cancel();
      this.app.pause();
      const token = this.sequence;
      try {
        if (file.size > CA.Experiment.MAX_BYTES) throw Error('请选择 12 MiB 以内的实验或图案。');
        const text = (await file.text()).trim();
        if (token !== this.sequence) return;
        if (text.startsWith('{')) {
          const parsed = JSON.parse(text);
          if (parsed?.format==='oc-experiment') {
            const recipe=CA.Study.read(text);
            this.app.closeSheet();
            this.app.lab.open();
            this.app.lab.recipes.review(recipe);
          } else if (parsed.version === 2 && Array.isArray(parsed.templates) && !parsed.format) {
            this.preview({patterns:CA.TemplateManager.validateBackup(parsed.templates)});
          } else this.preview(CA.Experiment.unpack(text));
        } else this.preview(CA.RLE.open(text,this.app.automaton));
      } catch (error) {
        if (token === this.sequence) this.message(error instanceof SyntaxError ?
          'JSON 文件格式错误，已保留当前实验。' : error.message, true);
      }
    }

    preview(data) {
      this.app.pause();
      this.pending = data;
      const a = data.current;
      $('preview').hidden = false;
      $('preview-image').hidden = !a;
      $('preview-summary').textContent = a ?
        [data.name, a.rule.config.rule || a.rule.config.turns, a.width+' × '+a.height+(a.depth?' × '+a.depth:''),
          a.wrap?'环绕':'固定边界', data.initial.generation+' → '+a.generation+' 代',
          a.population+' 个着色格', a.rule.stateInfo(a.state)].filter(Boolean).join(' · ') :
        '将添加 ' + data.patterns.length + ' 个图案，保留已有图案和实验。';
      $('accept-open').textContent = a ? (a.depth?'替换三维实验':'替换二维实验') : '合并图案';
      if (a) {
        const render = new CA.Renderer($('preview-image'));
        render.resize(a.width,a.height);
        render.showGrid = false;
        if (a.depth) CA.volumePreview($('preview-image'),a);
        else render.draw(a.grid,a.rule.palette());
      }
      $('preview').scrollIntoView({block:'nearest'});
    }

    accept() {
      const data = this.pending;
      if (!data) return;
      this.cancel();
      if (data.patterns) {
        const patterns = this.app.patterns;
        const count = patterns.store.merge(data.patterns);
        patterns.refresh();
        this.message('已新增 ' + count + ' 个图案，已跳过重复项。' + patterns.store.warning,
          !!patterns.store.warning);
      } else {
        this.app.load(data);
        $('exp-name').value = data.name;
        this.app.closeSheet();
      }
    }

    sync() {
      const t = this.app.session;
      $('file-scope').textContent=this.app.isVolume?'三维实验':'二维实验';
      $('history').max = t.frames.length - 1;
      $('history').value = t.index;
      $('history').disabled = t.frames.length < 2;
      $('history-label').textContent = t.frames[0].generation + ' – ' + t.frames[t.frames.length-1].generation + ' 代';
      $('bookmark').disabled = !t.bookmark;
      $('export-rle').disabled = !(this.app.session.auto.rule instanceof CA.LifeGameRule);
    }
  }
  CA.download=download;
  CA.Files = Files;
})(window.CA = window.CA || {});
