(function(CA) {
  'use strict';
  const $=id=>document.getElementById('lab-'+id);
  const prefix='oc_lab_v1:';
  class Recipes {
    constructor(lab) {
      this.lab=lab;
      this.reader=CA.fileIO.reader(CA.Experiment.MAX_BYTES,'文件过大。');
      this.list=$('saved');
      $('export').onclick=()=>{
        const {study:s}=lab;
        CA.download(s.id+'-'+s.t+'.json',s.export(),'application/json');
      };
      $('save').onclick=()=>this.attempt(()=>{
        const name=prefix+Date.now()+'-'+Math.random().toString(36).slice(2);
        const value=lab.study.export();
        CA.fileIO.write(name,value,'写入未完成，请导出文件。');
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
      this.reader.cancel();this.pending=null;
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
      if(s.id==='mobius')return spec.name+' · A / B 半扭 '+s.params.join(' / ')+
        ' · '+(config.mode==='paint'?'涂色':CA.mobius.position(config.cut)+'剪')+' · 第 '+t+' 步';
      if(s.id==='network-bridge'){
        const copy=new CA.Study(s.id,config);copy.seek(t);
        return spec.name+' · 编辑 '+t+'/'+spec.limit+' · '+copy.frames.map((frames,i)=>{
          const f=frames[t];return (i?'B ':'A ')+CA.network.names[f.graph.type]+' '+CA.networkPlot.summary(f);
        }).join('　');
      }
      if(s.id==='l-system'){
        const sides=['A','B'].map((name,i)=>{
          const g=CA.lsystem.get(config,i);
          return name+' '+CA.lsystem.title(g)+' · '+g.angle+'° · '+g.axiom.slice(0,20)+' / '+g.rules.replace(/\r\n?|\n/g,'；').slice(0,44);
        });
        return spec.name+' · 第 '+t+' 代 · '+sides.join('　');
      }
      if(s.id==='prime-spiral')return spec.name+' · 第 '+t+' 圈 · 1 到 '+CA.primeSpiral.through(config.upper,t)+
        ' · B '+(config.mode==='random'?'等量随机 · 种子 '+config.seed:'模 '+config.b+' 余 '+config.residue);
      if(s.id==='random-walk')return spec.name+' · '+config.dimension+'D · 第 '+t+' 步 · '+config.b+' 条 · 种子 '+config.seed;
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
      const keys=CA.fileIO.keys(prefix);
      for(const key of keys){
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
    upload(input) {
      this.clear();
      const file=CA.fileIO.takeFile(input);
      if(!file)return;
      return this.reader.read(file,text=>{
        const data=JSON.parse(text);
        if(data?.format==='oc-scan')throw Error('这是参数地图，请点「参数地图 · 导出与复现」后选择「导入地图」。');
        this.review(data?.format==='ca-experiment'?CA.Experiment.unpack(text):CA.Study.read(text));
      },e=>{
        $('note').textContent=e instanceof SyntaxError?'JSON 无法解析，已保留原实验。':e.message;
      });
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
