/** 纯模型。实验目录只提供可复算的初态与规则，不持有视图。 */
(function(CA) {
  'use strict';
  const models = new Map();
  const check = ok=>{ if (!ok) throw Error('配方版本、参数或演化记录无效。'); };
  const integer = (n,min,max)=>Number.isSafeInteger(n) && n>=min && n<=max;
  const inRange = (n,spec)=>Number.isFinite(n) && n>=spec.min && n<=spec.max &&
    Math.abs(n/spec.step-Math.round(n/spec.step))<1e-8;

  function rowFrame(cells,prev) {
    let count=0;
    for (const cell of cells) count+=cell;
    return {cells,count,total:count+(prev?.total||0)};
  }
  function key(cells,i) { return (cells[i-1]||0)*4+cells[i]*2+(cells[i+1]||0); }
  models.set('eca',{
    name:'一维元胞', title:'一格如何改变整幅纹理？', label:'规则', limit:128,
    min:0,max:255,step:1,a:90,b:30, presets:[['单点差异',94],['三角形',90],['行波',110],['平移',184]],
    help:'从中心一格出发，时间向下。上一行的左、中、右三格组成一个编号。按钮末位为 1，就点亮下一行的中心格。点画面可追查该格的来源。',
    guide:'试试「单点差异」，再定位首差。切换 010 就能让中心格改变。',
    init() { const cells=new Uint8Array(257); cells[128]=1; return rowFrame(cells); },
    next(prev,p) {
      return rowFrame(prev.cells.map((_,i,cells)=>(p>>key(cells,i))&1),prev);
    },
    key
  });

  const delta=1e-7;
  function orbit(x,y,sum,t,first) {
    const distance=Math.abs(x-y);
    return {x,y,sum,distance,lambda:t?sum/t:null,first:first??(distance>.01?t:null)};
  }
  models.set('map',{
    name:'混沌映射', title:'微小误差何时放大？', label:'增长率 r',limit:512,
    min:2.5,max:4,step:.01,a:3.2,b:3.91, presets:[['稳定',2.85],['四周期',3.5],['周期窗',3.83],['敏感',3.91]],
    help:'每步计算 x ← r × x × (1 − x)。实线从 0.237 起步，白色虚线只多 0.0000001。距离首次超过 0.01 时标出分离步。λ 是前 t 步 ln |r × (1 − 2x)| 的均值，正值提示扰动在这段时间平均放大。一次分离不足以证明混沌。',
    guide:'调到 3.83 再看两条曲线。即使最终进入周期，不同起点的过渡时间也可能不同。',
    init() { return orbit(.237,.237+delta,0,0,null); },
    next(prev,r,config,t) {
      const f=x=>r*x*(1-x);
      return orbit(f(prev.x),f(prev.y),prev.sum+Math.log(Math.abs(r*(1-2*prev.x))),t,prev.first);
    }
  });

  // 两类实验都按同一个逻辑步推进；模型不读取墙钟或渲染帧率。
  class Study {
    constructor(id,changes={}) {
      let spec=models.get(id);
      check(spec);
      this.id=id;
      this.config={b:spec.b,...spec.defaults,...changes};
      const c=this.config;
      check(inRange(c.b,spec));
      check(Object.keys(c).every(k=>k==='b'||Object.hasOwn(spec.defaults||{},k)||spec.optionalKeys?.includes(k)));
      if (spec.validate) spec.validate(c);
      // 文法的安全代数取决于两侧产生式。派生的上限与改写器只属于本次实验。
      if(spec.prepare)spec={...spec,...spec.prepare(c)};
      this.spec=spec;
      this.params=[c.a??spec.a,c.b];
      if(spec.field) {
        CA.fieldValidate(c,spec);
        this.history=new CA.FieldHistory(this);
        this.frames=this.history.points;
      } else if(spec.runner){
        // 批量实验只保留一份工作数组，历史帧保存读数与代表路径。
        this.runners=this.params.map(n=>spec.runner(c,n));
        this.frames=this.runners.map(run=>[run(0)]);
      } else this.frames=this.params.map((v,side)=>[spec.init(c,v,side)]);
      this.t=0;
      this.diff=null;
    }
    get end() { return this.frames[0].length-1; }
    // 轨迹有明确上限。回看只移动游标，已算好的未来仍可按原路径重播。
    seek(target,budget=Infinity) {
      check(integer(target,0,this.spec.limit));
      if(this.history)return this.history.seek(target,budget);
      const until=budget===Infinity?Infinity:performance.now()+budget;
      while (this.end<target) {
        const t=this.end+1;
        CA.advancePair(this.frames,(series,i)=>{
          series.push(this.runners?this.runners[i](t):this.spec.next(series[t-1],this.params[i],this.config,t,i));
        });
        if (this.id==='eca'&&!this.diff) {
          const [a,b]=this.frames.map(f=>f[t].cells);
          const x=a.findIndex((v,i)=>v!==b[i]);
          if (x!==-1) this.diff={t,x};
        }
        if (until!==Infinity && performance.now()>=until) break;
      }
      this.t=Math.min(target,this.end);
      return this.t===target;
    }
    change(patch) {
      return new Study(this.id,{...this.config,...patch});
    }
    export() {
      return JSON.stringify({format:'oc-experiment',version:1,kernel:1,model:this.id,
        step:this.t,config:this.config});
    }
    static read(text) {
      if (typeof text!=='string'||text.length>65536) throw Error('请选择 64 KiB 以内的实验配方。');
      let f;
      try { f=JSON.parse(text); } catch { throw Error('无法读取 JSON 配方。'); }
      check(f?.format==='oc-experiment'&&f.version===1&&f.kernel===1&&models.has(f.model));
      const spec=models.get(f.model);
      check(integer(f.step,0,spec.limit));
      check(f.config && typeof f.config==='object' && !Array.isArray(f.config) &&
        Object.hasOwn(f.config,'b')&&Object.keys(spec.defaults||{}).every(k=>Object.hasOwn(f.config,k)));
      const study=new Study(f.model,f.config);
      check(f.step<=study.spec.limit);
      return {study,step:f.step};
    }
  }
  // 所有参数标签使用同一小数位数。保存和计算始终使用原数值。
  const formatParameter=(value,spec)=>value.toFixed(spec.digits??(spec.step===1?0:2));
  Object.assign(CA,{Study,models,formatParameter,labRange:inRange,checkLab:check,labInteger:integer});
})(window.CA=window.CA||{});
