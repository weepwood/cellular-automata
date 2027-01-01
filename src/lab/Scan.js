/** 一个样本只保留配方、数值与进度。正在计算的样本独占一份轨迹。 */
(function(CA){
  'use strict';
  const axes={
    'l-system':[30,45,60,90,120],
    'random-walk':[64,256,1024,4096,16384],
    lorenz:[12,22,24.5,28,36],pendulum:[25,90,120,120.1,175],flow:[0,.08,.18,.25,.42],magnet:[-.25,-.01,0,.01,.25],
    traffic:[12,24,36,60,90],particles:[-.9,-.45,0,.45,.9],
    sand:[-42,-24,0,24,42],brain:[1,2,3,4,5],fire:[0,.18,.45,.85,1.6],
    snow:[.56,.60,.64,.72,.74],dla:[.05,.15,.25,.6,1],rd:[.055,.058,.062,.0649,.068],
    fish:[22,55,80,95,115],birds:[.08,.4,.8,1.2,1.55],eca:[30,90,94,110,184],map:[2.85,3.5,3.83,3.91,4]
  };
  function rows(id,seed,t){
    const spec=CA.models.get(id);
    if(id==='random-walk')return [1,2,3].map(dimension=>({label:dimension+'D',patch:{dimension},t}));
    if(spec.chaos)return spec.starts.map(start=>({label:spec.labels[start],patch:{start},t}));
    if(id==='brain')return ['wave','glider','random'].map(start=>({label:spec.labels[start],patch:{start},t}));
    if(id==='traffic')return ['calm','city','rain'].map(start=>({label:CA.models.get(id).labels[start],patch:{start},t}));
    if(id==='sand')return ['empty','flat','rough'].map((start,i)=>({label:['空底','平底','随机底'][i],patch:{start},t}));
    if(id==='snow')return ['','rich','poor'].map((stage,i)=>({label:['恒定','后增供','后减供'][i],patch:{stage},t}));
    if(id==='rd')return [.0367,.045,.0545].map(feed=>({label:'F '+feed.toFixed(4),patch:{feed},t}));
    if(seed!=null)return [0,1,2].map(i=>{
      const n=(seed+i)>>>0;return {label:'种子 '+n,patch:{seed:n},t};
    });
    return [1,2,3].map(i=>{
      const n=Math.ceil(t*i/3);return {label:'第 '+n+(id==='l-system'?' 代':' 步'),patch:{},t:n};
    });
  }
  const metric={eca:['活格','count'],map:['轨道距离','distance'],fish:['环游 M','M'],birds:['同向 P','P']};
  const maxBytes=512*1024,tooLarge='参数地图超过 512 KiB，请选择较小的 JSON 文件。';
  const check=(ok,message='参数地图的字段、坐标或配方无效。')=>{if(!ok)throw Error(message);};
  function checkSize(text){
    check(typeof text==='string','请选择参数地图 JSON。');
    check(text.length<=maxBytes&&(text.length<=maxBytes/3||new TextEncoder().encode(text).length<=maxBytes),tooLarge);
    check(text.trim(),'请选择非空的参数地图 JSON。');
  }
  // 按已验证的配方重新生成坐标和样本模板，比较时允许 JSON 对象键顺序不同。
  function same(actual,expected){
    if(actual===expected)return true;
    if(!actual||!expected||typeof actual!=='object'||typeof expected!=='object'||
      Array.isArray(actual)!==Array.isArray(expected))return false;
    const keys=Object.keys(expected);
    return Object.keys(actual).length===keys.length&&keys.every(k=>Object.hasOwn(actual,k)&&same(actual[k],expected[k]));
  }
  function errorText(e){
    return (String(e?.message||e||'计算失败').replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,240).trim()||'计算失败');
  }
  const validMetric=value=>Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER;
  const equalMetric=(id,a,b)=>['eca','snow','sand','brain'].includes(id)?a===b:
    Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));

  class Scan{
    constructor(source,target=source.t||Math.min(120,source.spec.limit)){
      const {id,spec,config}=source;
      this.id=id;this.spec=spec;this.target=target;
      // 旧群体配方允许干预点附带额外字段。地图只分享演化实际使用的三项。
      this.config=spec.group?{...config,events:config.events.map(({at,x,y})=>({at,x,y}))}:config;
      this.rows=rows(id,config.seed,this.target);
      this.axis=axes[id];
      [this.metric,this.key]=metric[id]||[spec.metric,'value'];
      this.checks=[];this.imported=false;this.verifying=false;
      this.records=[];this.batch=[];this.seen=new Map();this.running=false;
    }
    start(){
      if(this.running)return;
      this.batch=[];this.checks=[];this.imported=false;this.verifying=false;
      for(const {t,label,patch} of this.rows)for(const b of this.axis){
        const config={...this.config,...patch,b};
        const recipe=JSON.stringify({format:'oc-experiment',version:1,kernel:1,model:this.id,step:t,config});
        const index=this.records.length+1;
        const record={index,model:this.id,row:label,b,seed:config.seed??'',target:t,step:0,
          repeatOf:this.seen.get(recipe)??'',status:'pending',metric:this.metric,value:'',error:'',recipe};
        if(!record.repeatOf)this.seen.set(recipe,index);
        this.records.push(record);this.batch.push(record);
      }
      this.queue=this.batch.map((_,i)=>i);
      this.running=true;this.cursor=0;
    }
    // 原始记录始终用于分布、JSON 和 CSV。复算单独记账，不填补原文件的空格。
    verify(index){
      if(this.running)return false;
      const queue=[];
      this.batch.forEach((r,i)=>{
        if(r.status==='done'&&(index===undefined||i===index))queue.push(i);
      });
      if(!queue.length)return false;
      for(const i of queue)this.checks[i]={status:'pending',step:0};
      this.queue=queue;this.cursor=0;this.running=true;this.verifying=true;
      return true;
    }
    get activeIndex(){return this.queue?.[this.cursor];}
    step(budget=9,preview=()=>{}){
      if(!this.running)return;
      const i=this.activeIndex,record=this.batch[i],task=this.verifying?this.checks[i]:record;
      try{
        this.study??=CA.Study.read(record.recipe).study;
        const s=this.study;
        task.status='running';
        const done=s.seek(record.target,budget);
        task.step=s.t;
        if(!done)return;
        const value=s.frames[1][s.t][this.key];
        CA.checkLab(validMetric(value));
        preview(s,i);
        task.value=value;
        task.status=this.verifying?(equalMetric(this.id,record.value,value)?'match':'mismatch'):'done';
      }catch(e){
        task.error=errorText(e);
        task.status='failed';
      }
      this.study=null;
      if(++this.cursor===this.queue.length)this.running=false;
    }
    stop(){
      if(!this.running)return;
      const tasks=this.verifying?this.checks:this.batch;
      for(const i of this.queue.slice(this.cursor))tasks[i].status='cancelled';
      this.running=false;this.study=null;
    }
    filename(){
      return 'oc-scan-'+this.id+'-b'+this.axis[0]+'-to-'+this.axis.at(-1)+'-t'+this.target+
        (this.config.seed==null?'':'-seed'+this.config.seed)+'.json';
    }
    #snapshot(){
      return {format:'oc-scan',version:1,kernel:1,model:this.id,target:this.target,seed:this.config.seed??null,
        config:this.config,axes:{columns:{key:'b',label:this.spec.label,values:this.axis},rows:this.rows},
        metric:{side:'B',key:this.key,label:this.metric},
        samples:this.batch.map((r,i)=>({row:Math.floor(i/5),column:i%5,target:r.target,seed:r.seed===''?null:r.seed,
          status:r.status,step:r.step,value:r.status==='done'?r.value:null,error:r.error,recipe:JSON.parse(r.recipe)}))};
    }
    export(){
      check(this.batch.length===15,'尚未开始扫描。');
      const text=JSON.stringify(this.#snapshot());
      checkSize(text);
      return text;
    }
    static read(text){
      checkSize(text);
      let data;
      try{data=JSON.parse(text);}catch{throw Error('参数地图 JSON 无法解析。');}
      if(data?.format==='oc-experiment')throw Error('这是单格实验配方，请在「实验配方」中导入。');
      check(data?.format==='oc-scan'&&data.version===1&&data.kernel===1,'参数地图格式、版本或计算内核不支持。');
      const {model,config,target,samples}=data;
      check(CA.models.has(model)&&CA.labInteger(target,1,CA.models.get(model).limit));
      check(Array.isArray(samples)&&samples.length===15,'参数地图必须包含 3 × 5 个样本。');
      const source=CA.Study.read(JSON.stringify({format:'oc-experiment',version:1,kernel:1,model,step:target,config})).study;
      const run=new Scan(source,target);
      run.start();
      const expected=run.#snapshot();
      let remaining;
      for(let i=0;i<samples.length;i++){
        const sample=samples[i],template=expected.samples[i];
        check(sample&&typeof sample==='object');
        const {status,step,value,error}=sample,done=status==='done';
        check(['pending','running','done','failed','cancelled'].includes(status));
        check(CA.labInteger(step,0,template.target));
        // 完成或失败的格子之后，最多一格正在计算或停止在中途，其余格尚未启动。
        check((!remaining||status===remaining&&step===0)&&(status!=='running'||step>0),
          '第 '+(i+1)+' 格的进度与逐格扫描顺序不符。');
        if(!done&&status!=='failed')remaining=status==='cancelled'?'cancelled':'pending';
        if(done)check(step===template.target&&validMetric(value));
        else check(value===null&&(status==='failed'||step<template.target)&&(status!=='pending'||step===0));
        check(status==='failed'?typeof error==='string'&&error.length<=240&&errorText(error)===error:error==='');
        Object.assign(template,{status,step,value,error});
        Object.assign(run.batch[i],{status,step,value:done?value:'',error});
      }
      check(same(data,expected));
      // running 只描述保存时的状态。打开文件不会自动执行其中的计算。
      run.running=false;run.imported=true;run.queue=[];
      return run;
    }
    distribution(){
      const values=this.batch.filter(r=>r.status==='done').map(r=>r.value);
      if(!values.length)return;
      const lo=Math.min(...values),hi=Math.max(...values),bins=Array(8).fill(0);
      for(const x of values)bins[Math.min(7,Math.floor((x-lo)*8/(hi-lo||1)))]++;
      return {lo,hi,bins};
    }
    csv(){
      const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
      const keys=Object.keys(this.records[0]);
      // 导入文件中的错误信息是外部文本，避免表格软件把其解释为公式。
      const cell=(r,k)=>k==='error'&&/^[=+@-]/.test(r[k])?"'"+r[k]:r[k];
      return '\ufeff'+[keys,...this.records.map(r=>keys.map(k=>cell(r,k)))].map(a=>a.map(quote).join(',')).join('\r\n');
    }
  }
  Object.assign(Scan,{maxBytes,tooLarge});
  CA.Scan=Scan;
})(window.CA=window.CA||{});
