(function(CA) {
  'use strict';
  const $=id=>document.getElementById('lab-'+id);
  const prefix='oc_lab_v1:';
  class Recipes {
    constructor(lab) {
      this.lab=lab;
      this.token=0;
      this.list=$('saved');
      $('export').onclick=()=>{
        const {study:s}=lab;
        CA.download(s.id+'-'+s.t+'.json',s.export(),'application/json');
      };
      $('save').onclick=()=>this.attempt(()=>{
        const name=prefix+Date.now()+'-'+Math.random().toString(36).slice(2);
        const value=lab.study.export();
        localStorage.setItem(name,value);
        if(localStorage.getItem(name)!==value)throw Error('写入未完成，请导出文件。');
        this.refresh();$('note').textContent='配方已另存。';
      });
      $('read').onclick=()=>this.attempt(()=>this.review(CA.Study.read(localStorage.getItem(this.key()))));
      $('delete').onclick=()=>this.attempt(()=>{
        if(window.confirm('删除这份本地配方？')) { localStorage.removeItem(this.key());this.refresh(); }
      });
      $('upload').onchange=e=>this.upload(e.target);
      $('accept').onclick=()=>this.accept();
      this.list.onchange=$('cancel').onclick=()=>this.clear();
    }
    key() {
      if (!this.list.value.startsWith(prefix)) throw Error('请先选择配方。');
      return this.list.value;
    }
    clear() {
      this.token++;this.pending=null;
      $('preview').hidden=true;$('note').textContent='';
    }
    attempt(fn) {
      this.clear();
      try { fn(); } catch(e) {
        $('note').textContent=e instanceof DOMException?'本地存储不可用，请导出 JSON。':e.message;
      }
    }
    summary(s,t) {
      const {spec,config}=s;
      const parameters=s.id==='rd'?spec.describe(config):
        spec.label+' '+s.params.map(p=>CA.formatParameter(p,spec)).join(' / ')+
        (spec.field?' · '+spec.describe(config):'');
      return spec.name+' · 第 '+t+' 步 · '+parameters+
        (config.seed!==undefined?((spec.chaos&&!spec.random?'':' · 种子 '+config.seed)+' · 干预 '+config.events.length+' 次'):'');
    }
    refresh() {
      this.clear();
      $('summary').textContent=this.summary(this.lab.study,this.lab.study.t);
      this.list.replaceChildren();
      $('read').disabled=$('delete').disabled=true;
      const keys=[];
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(key?.startsWith(prefix)) keys.push(key);
      }
      for(const key of keys.sort().reverse()){
        let name='失效配方';
        try {
          const {study,step}=CA.Study.read(localStorage.getItem(key));
          name=this.summary(study,step);
        } catch { /* 损坏的数据保留给用户处理。 */ }
        this.list.add(new Option(name,key));
      }
      if(keys.length)$('read').disabled=$('delete').disabled=false;
      else this.list.add(new Option('暂无本地配方',''));
    }
    async upload(input) {
      this.clear();
      const ticket=this.token,file=input.files[0];input.value='';
      if (!file) return;
      try {
        if(file.size>CA.Experiment.MAX_BYTES)throw Error('文件过大。');
        const text=await file.text();
        if (ticket!==this.token) return;
        const data=JSON.parse(text);
        this.review(data?.format==='ca-experiment'?CA.Experiment.unpack(text):CA.Study.read(text));
      } catch(e) {
        if(ticket===this.token)$('note').textContent=e instanceof SyntaxError?'JSON 无法解析，已保留原实验。':e.message;
      }
    }
    review(data) {
      if(!this.lab.modal)this.lab.dialog('storage');
      this.pending=data;
      $('pending').textContent=data.study?this.summary(data.study,data.step):
        '元胞棋盘 · '+data.name+' · '+data.current.rule.constructor.id+' · 第 '+data.current.generation+' 代';
      $('preview').hidden=false;
      $('preview').scrollIntoView({block:'nearest'});
    }
    accept() {
      const data=this.pending;
      if(!data)return;
      const lab=this.lab;
      lab.close();
      if (data.study) lab.install(data.study,data.step);
      else {
        lab.leave();
        if(lab.app.mode==='compare')lab.app.changeMode('flat');
        lab.app.load(data);
        document.getElementById('exp-name').value=data.name;
      }
    }
  }
  CA.Recipes=Recipes;
})(window.CA=window.CA||{});
