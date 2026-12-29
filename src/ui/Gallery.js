/** 缩略图和放置共用同一份相对坐标。原生滚动同时支持滚轮、键盘和触屏。 */
(function (CA) {
  'use strict';
  const $ = id=>document.getElementById(id);
  const create = (tag,label)=>{
    const element=document.createElement(tag);
    if (label) element.textContent=label;
    return element;
  };
  const featured = ['glider','pulsar','gosper','orbit','star','inward','pentadecathlon','lwss','petal'];
  const rank = t=>featured.includes(t.id) ? featured.indexOf(t.id) : featured.length;

  class PatternControls {
    constructor(app) {
      this.app = app;
      this.store = new CA.TemplateManager();
      this.category = '全部';
      $('pattern-query').oninput = ()=>this.paint();
      $('btn-save').onclick = () => this.saveCurrent();
      $('retry-storage').onclick = ()=>{
        this.store.save();
        this.refresh();
        this.note(this.store.pending ? '' : '已保存到本地。');
      };
      $('export-patterns').onclick = ()=>this.download();
      this.refresh();
    }

    refresh() {
      $('storage-warning').textContent = this.store.warning;
      $('storage-warning').hidden = !this.store.warning;
      $('retry-storage').hidden = this.store.locked || !this.store.pending;
      $('export-patterns').disabled = !this.store.all().length;
      if (this.app.activeTab==='patterns') this.preview();
    }

    preview() {
      const volume = this.app.isVolume;
      const plane=this.app.mode==='plane';
      $('pattern-save').hidden = !!volume||plane;
      this.items = volume ? CA.VolumeSeeds :
        [...this.store.all().map(t=>({...t,custom:true,category:'自定义'})),
          ...CA.Templates.slice().sort((a,b)=>rank(a)-rank(b))];
      const categories = ['全部',...new Set(this.items.map(t=>t.category))];
      if (!categories.includes(this.category)) this.category = '全部';
      $('pattern-categories').replaceChildren();
      for (const name of categories) {
        const btn = create('button',name);
        btn.onclick = ()=>{
          this.category=name;
          this.paint();
        };
        $('pattern-categories').append(btn);
      }
      $('pattern-usage').textContent = volume ? '点选载入新的三维起点' :
        plane?'点选放置到当前视野中心':this.app.isSample ? '点选替换启动示例' : '点选居中放置';
      $('replace-label').hidden = !!volume || (!plane&&this.app.isSample);
      this.note('');
      this.paint();
    }

    open() {
      this.category = '全部';
      $('pattern-query').value = '';
      $('replace-pattern').checked = false;
      this.preview();
    }

    paint() {
      const list = $('pattern-list');
      const q = $('pattern-query').value.trim().toLowerCase();
      for (const btn of $('pattern-categories').children) {
        btn.setAttribute('aria-pressed',String(btn.textContent===this.category));
      }
      const matched = this.items.filter(t=>(this.category==='全部'||t.category===this.category)
        && (t.name+' '+t.category+' '+t.id).toLowerCase().includes(q));
      $('pattern-count').textContent = matched.length+' 个';
      list.replaceChildren();
      list.scrollTop = 0;
      this.note('');
      if (!matched.length) list.append(create('p','没有匹配的图案，请更换分类或关键词。'));
      for (const t of matched) {
        const box=create('div');
        const btn=create('button');
        const label=t.custom ? t.name : t.name.split(' (')[0];
        btn.setAttribute('data-pattern',(t.custom?'c:':'b:')+t.id);
        btn.setAttribute('aria-label',(this.app.isVolume?'载入':'放置')+' '+t.name);
        btn.title=t.name;
        const canvas=create('canvas');
        canvas.width=264;
        canvas.height=152;
        const meta=create('small');
        if (this.app.isVolume) {
          const volume=new CA.Volume(21,21,21);
          CA.stampVolume(volume,t);
          CA.volumePreview(canvas,volume);
          meta.textContent=t.category+' · '+t.cells.length+' 格';
        } else {
          const {width,height}=this.thumbnail(canvas,t.cells);
          meta.textContent=t.category+' · '+width+' × '+height;
        }
        btn.append(canvas,create('strong',label),meta);
        btn.onclick=()=>{
          if (this.app.isVolume) { if (!this.app.spatial.seed(t)) return; }
          else if (!this.app.placeCells(t.cells,$('replace-pattern').checked)) return;
          this.app.closeSheet();
        };
        box.append(btn);
        if (t.custom) {
          const remove=create('button','删除');
          remove.className='remove-pattern';
          remove.setAttribute('aria-label','删除 '+t.name);
          remove.onclick=()=>{
            if (!window.confirm('确认删除「'+t.name+'」？')) return;
            this.store.remove(t.id);
            this.refresh();
            this.note(this.store.pending ? '仅在本页移除。' : '图案已删除。');
          };
          box.append(remove);
        }
        list.append(box);
      }
    }

    thumbnail(canvas,cells) {
      const {left,top,width,height}=CA.patternBounds(cells);
      const ctx=canvas.getContext('2d');
      const s=Math.min(32,232/width,128/height);
      const x=(264-width*s)/2, y=(152-height*s)/2;
      const gap=s>6 ? 2 : s>3 ? .65 : 0;
      for (const [u,v,color=1] of cells) {
        ctx.fillStyle=this.app.renderer.colorFor(color);
        ctx.fillRect(x+(u-left)*s,y+(v-top)*s,Math.max(1,s-gap),Math.max(1,s-gap));
      }
      return {width,height};
    }

    note(text) {
      $('pattern-note').hidden = !text;
      $('pattern-note').textContent = text;
    }

    saveCurrent() {
      const auto = this.app.automaton;
      const cells = CA.TemplateManager.capture(auto.grid);
      if (!cells.length) return this.note('棋盘为空，请先绘制或放置图案。');
      this.store.add($('tmpl-name').value.trim(), cells, auto.rule.constructor.id);
      $('tmpl-name').value = $('pattern-query').value = '';
      this.category='自定义';
      this.refresh();
      this.note(this.store.pending ? '' : '已保存到本地。');
    }

    download() {
      const text = JSON.stringify({ version: 2, templates: this.store.all() });
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ca-patterns.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  }
  CA.PatternControls = PatternControls;
})(window.CA = window.CA || {});
