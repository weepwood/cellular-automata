/** 一个样本只保留配方、数值与进度。正在计算的样本独占一份轨迹。 */
(function(CA){
  'use strict';
  const axes={
    mobius:[0,1,2,3,4],
    'network-bridge':[0,1,2,3,4],
    'prime-spiral':[3,4,6,8,12],'l-system':[30,45,60,90,120],
    'random-walk':[64,256,1024,4096,16384],
    lorenz:[12,22,24.5,28,36],pendulum:[25,90,120,120.1,175],flow:[0,.08,.18,.25,.42],magnet:[-.25,-.01,0,.01,.25],
    traffic:[12,24,36,60,90],particles:[-.9,-.45,0,.45,.9],
    sand:[-42,-24,0,24,42],brain:[1,2,3,4,5],fire:[0,.18,.45,.85,1.6],
    snow:[.56,.60,.64,.72,.74],dla:[.05,.15,.25,.6,1],rd:[.055,.058,.062,.0649,.068],
    fish:[22,55,80,95,115],birds:[.08,.4,.8,1.2,1.55],eca:[30,90,94,110,184],map:[2.85,3.5,3.83,3.91,4]
  };
  const cellCount=15,seedCount=5;
  // 只开放实际消费随机数的模型。旧地图用种子做行轴时，多次采样改用初态或取样时刻。
  const repeatable=new Set(['rd','dla','fish','birds','fire','particles','flow','random-walk','brain','sand','traffic']);
  function validateSeeds(id,seeds){
    check(repeatable.has(id),'此实验没有可重复抽样的随机参数。');
    check(Array.isArray(seeds)&&seeds.length===seedCount&&new Set(seeds).size===seedCount&&
      Array.from(seeds).every(n=>CA.labInteger(n,0,4294967295)),'请输入 5 个不同的整数种子，每个在 0 到 4294967295 之间。');
  }
  function rows(id,seed,t,multi=false){
    const spec=CA.models.get(id);
    if(multi){
      if(id==='fish'||id==='birds')return [['free','散布'],['ring','环形'],['parallel','平行']].map(
        ([formation,label])=>({label,patch:{formation},t}));
      if(id==='dla')return ['single','pair','bar'].map(start=>({label:spec.describe({start}),patch:{start},t}));
      if(id==='particles'||id==='fire')return spec.starts.map(start=>({label:spec.labels[start],patch:{start},t}));
      // 无随机刹车、固定底床和固定种子图案会人为制造零极差，改用随机条件的三个时刻。
      const randomStart={brain:['random','随机场'],sand:['rough','随机底'],traffic:['city','日常']}[id];
      if(randomStart)return [1,2,3].map(i=>{
        const n=Math.ceil(t*i/3),[start,label]=randomStart;
        return {label:label+' · 第 '+n+' 步',patch:{start},t:n};
      });
    }
    if(id==='mobius')return [
      {label:'未剪',patch:{mode:'cut',cut:'center'},t:0},
      {label:'中线',patch:{mode:'cut',cut:'center'},t:spec.limit},
      {label:'偏心 1/3',patch:{mode:'cut',cut:'third'},t:spec.limit}
    ];
    if(id==='network-bridge')return [0,1,2].map(n=>({label:n?'删 '+n+' 条':'原图',patch:{},t:n}));
    if(id==='prime-spiral')return [0,1,2].map(residue=>({label:'余 '+residue,patch:{mode:'residue',residue,line:'off',focus:1},t}));
    if(id==='random-walk')return [1,2,3].map(dimension=>({label:dimension+'D',patch:{dimension},t}));
    if(spec.chaos)return spec.starts.map(start=>({label:spec.labels[start],patch:{start},t}));
    if(id==='brain')return ['wave','glider','random'].map(start=>({label:spec.labels[start],patch:{start},t}));
    if(id==='traffic')return ['calm','city','rain'].map(start=>({label:CA.models.get(id).labels[start],patch:{start},t}));
    if(id==='sand')return ['empty','flat','rough'].map((start,i)=>({label:['空底','平底','随机底'][i],patch:{start},t}));
    if(id==='snow')return ['','rich','poor'].map((stage,i)=>({label:['恒定','后增供','后减供'][i],patch:{stage},t}));
    if(id==='rd')return [.0367,.045,.0545].map(feed=>({label:'F '+feed.toFixed(4),patch:multi?{feed,start:'scatter'}:{feed},t}));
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
  const equalMetric=(id,a,b)=>['eca','snow','sand','brain','prime-spiral','network-bridge','mobius'].includes(id)?a===b:
    Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));

  // 样本值只读。空组不返回数值，避免把缺测当成零；偶数个样本取中间两数的平均值。
  function summarize(values){
    const sorted=values.slice().sort((a,b)=>a-b),count=sorted.length;
    if(!count)return {count:0,median:null,min:null,max:null,range:null};
    const mid=count>>1,min=sorted[0],max=sorted[count-1];
    const median=count%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
    return {count,median,min,max,range:max-min};
  }

  class Scan{
    constructor(source,target=source.t||(source.id==='prime-spiral'?source.spec.limit:Math.min(120,source.spec.limit)),seeds=null){
      // 网络地图按统一次序删边，避开当前手绘图的节点编号和历史。
      if(source.id==='network-bridge'){
        const seedB=source.frames[1][source.t].graph.seed;
        source=new CA.Study(source.id,{a:0,b:0,seedB,edits:CA.network.cuts(0,seedB,2)});
        target=2;
      }
      if(source.id==='mobius')target=source.spec.limit;
      const {id,spec,config}=source;
      this.id=id;this.spec=spec;this.target=target;
      // 旧群体配方允许干预点附带额外字段。地图只分享演化实际使用的三项。
      this.config=spec.group?{...config,events:config.events.map(({at,x,y})=>({at,x,y}))}:config;
      this.#configure(seeds);
      this.axis=axes[id];
      [this.metric,this.key]=metric[id]||[spec.metric,'value'];
      this.checks=[];this.imported=false;this.verifying=false;
      this.records=[];this.batch=[];this.seen=new Map();this.running=false;this.round=0;
    }
    get canRepeat(){return repeatable.has(this.id);}
    get repeats(){return this.seeds?.length??1;}
    get total(){return cellCount*this.repeats;}
    get defaultSeeds(){return Array.from({length:seedCount},(_,i)=>(this.config.seed+i)>>>0);}
    // 在第 1、2 步按三等分取整可能落在同一时刻。保留真实游标，不向未来多算。
    get repeatedRows(){
      return this.rows.some((row,i)=>this.rows.some((other,j)=>j<i&&row.t===other.t&&same(row.patch,other.patch)));
    }
    #configure(seeds){
      if(seeds!==null)validateSeeds(this.id,seeds);
      this.seeds=seeds===null?null:Object.freeze(seeds.slice());
      this.rows=rows(this.id,this.config.seed,this.target,!!this.seeds);
    }
    start(seeds=this.seeds){
      if(this.running)return;
      this.#configure(seeds);
      this.round++;
      this.batch=[];this.checks=[];this.imported=false;this.verifying=false;
      for(const {t,label,patch} of this.rows)for(const b of this.axis)for(const seed of this.seeds??[null]){
        const config={...this.config,...patch,b};
        if(seed!==null)config.seed=seed;
        if(this.id==='network-bridge'){
          config.a=b;config.seedA=config.seedB;
          config.edits=CA.network.cuts(b,config.seedB,t);
        }
        const recipe=JSON.stringify({format:'oc-experiment',version:1,kernel:1,model:this.id,step:t,config});
        const index=this.records.length+1;
        const record={index,round:this.round,cell:this.cellOf(this.batch.length)+1,sample:this.batch.length%this.repeats+1,
          model:this.id,row:label,b,seed:config.seed??'',target:t,step:0,
          repeatOf:this.seen.get(recipe)??'',status:'pending',metric:this.metric,value:'',error:'',recipe};
        if(!record.repeatOf)this.seen.set(recipe,index);
        this.records.push(record);this.batch.push(record);
      }
      this.queue=this.batch.map((_,i)=>i);
      this.running=true;this.cursor=0;
    }
    cellOf(index){return Math.floor(index/this.repeats);}
    samples(index,local=false){
      const start=index*this.repeats;
      return (local&&this.imported?this.checks:this.batch).slice(start,start+this.repeats);
    }
    statistics(local=false){
      const cells=Array.from({length:cellCount},(_,i)=>{
        const values=this.samples(i,local).filter(r=>r?.status==='done'||r?.status==='match'||r?.status==='mismatch').map(r=>r.value);
        return {...summarize(values),complete:values.length===this.repeats,tone:'pending'};
      });
      const full=cells.filter(c=>c.complete),ranges=full.map(c=>c.range);
      const lo=Math.min(...ranges),hi=Math.max(...ranges);
      for(const c of full){
        // 相同指标、相同单位下比较绝对极差，不除以可能为零的中位数。
        const part=(c.range-lo)/(hi-lo||1);
        c.tone=full.length<2?'waiting':lo===hi?'equal':part<=1/3?'steady':part>=2/3?'variable':'middle';
      }
      return cells;
    }
    leaders(mode,local=false){
      const cells=this.statistics(local);
      if(!cells.every(c=>c.complete))return null;
      const stable=mode==='stable',values=cells.map(c=>stable?c.range:c.median);
      const value=stable?Math.min(...values):Math.max(...values);
      return {value,best:values.flatMap((v,i)=>v===value?[i+1]:[])};
    }
    // 原始记录始终用于分布、JSON 和 CSV。复算单独记账，不填补原文件的空格。
    verify(index,sample){
      if(this.running)return false;
      const queue=[];
      this.batch.forEach((r,i)=>{
        if(r.status==='done'&&(index===undefined||this.cellOf(i)===index)&&
          (sample===undefined||i%this.repeats===sample))queue.push(i);
      });
      if(!queue.length)return false;
      for(const i of queue)this.checks[i]={status:'pending',step:0};
      this.queue=queue;this.cursor=0;this.running=true;this.verifying=true;
      return true;
    }
    get activeIndex(){return this.queue?.[this.cursor];}
    step(budget=9,preview,{onlyB=!preview}={}){
      if(!this.running)return;
      const i=this.activeIndex,record=this.batch[i],task=this.verifying?this.checks[i]:record;
      try{
        this.study??=CA.Study.read(record.recipe).study;
        const s=this.study;
        task.status='running';
        // 反应扩散的 A、B 场独立。保留完整配方，实际打开样本时仍按双侧重建。
        const done=onlyB&&s.id==='rd'?s.history.seek(record.target,budget,true):s.seek(record.target,budget);
        task.step=s.t;
        if(!done)return;
        const value=s.frames[1][s.t][this.key];
        CA.checkLab(validMetric(value));
        preview?.(s,i);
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
        (this.seeds?'-seeds-'+this.seeds.join('-'):this.config.seed==null?'':'-seed'+this.config.seed)+'.json';
    }
    #snapshot(){
      // v2 共享源配置和轴补丁，避免把最多 4096 个干预格的列表重复保存 75 次。
      return {format:'oc-scan',version:this.seeds?2:1,kernel:1,model:this.id,target:this.target,seed:this.config.seed??null,
        ...(this.seeds?{seeds:this.seeds}:{}),
        config:this.config,axes:{columns:{key:'b',label:this.spec.label,values:this.axis},rows:this.rows},
        metric:{side:'B',key:this.key,label:this.metric},
        samples:this.batch.map((r,i)=>({row:Math.floor(this.cellOf(i)/5),column:this.cellOf(i)%5,target:r.target,seed:r.seed===''?null:r.seed,
          status:r.status,step:r.step,value:r.status==='done'?r.value:null,error:r.error,
          ...(this.seeds?{}:{recipe:JSON.parse(r.recipe)})}))};
    }
    export(){
      check(this.batch.length===this.total,'尚未开始扫描。');
      const text=JSON.stringify(this.#snapshot());
      checkSize(text);
      return text;
    }
    static read(text){
      checkSize(text);
      let data;
      try{data=JSON.parse(text);}catch{throw Error('参数地图 JSON 无法解析。');}
      if(data?.format==='oc-experiment')throw Error('这是单格实验配方，请在「实验配方」中导入。');
      check(data?.format==='oc-scan'&&[1,2].includes(data.version)&&data.kernel===1,'参数地图格式、版本或计算内核不支持。');
      const {model,config,target,samples}=data;
      // 上限为 1 的螺旋只有中心，唯一可复现的取样位置是第 0 圈。
      const centerOnly=model==='prime-spiral'&&config?.upper===1;
      check(CA.models.has(model)&&CA.labInteger(target,centerOnly?0:1,CA.models.get(model).limit));
      const multi=data.version===2;
      if(multi)check(Array.isArray(data.seeds),'参数地图版本 2 必须包含种子列表。');
      check(Array.isArray(samples)&&samples.length===cellCount*(multi?seedCount:1),
        multi?'五种子参数地图必须包含 75 次运行。':'参数地图必须包含 3 × 5 个样本。');
      const source=CA.Study.read(JSON.stringify({format:'oc-experiment',version:1,kernel:1,model,step:target,config})).study;
      const run=new Scan(source,target,multi?data.seeds:null);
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
          '第 '+(i+1)+' 次运行的进度与逐格扫描顺序不符。');
        if(!done&&status!=='failed')remaining=status==='cancelled'?'cancelled':'pending';
        if(done)check(step===template.target&&validMetric(value));
        else check(value===null&&(status==='failed'||template.target===0||step<template.target)&&(status!=='pending'||step===0));
        check(status==='failed'?typeof error==='string'&&error.length<=240&&errorText(error)===error:error==='');
        Object.assign(template,{status,step,value,error});
        Object.assign(run.batch[i],{status,step,value:done?value:'',error});
      }
      check(same(data,expected));
      // running 只描述保存时的状态。打开文件不会自动执行其中的计算。
      run.running=false;run.imported=true;run.queue=[];
      return run;
    }
    distribution(cells=this.statistics()){
      const values=cells.filter(c=>c.complete).map(c=>c.median);
      if(!values.length)return;
      const lo=Math.min(...values),hi=Math.max(...values),bins=Array(8).fill(0);
      for(const x of values)bins[Math.min(7,Math.floor((x-lo)*8/(hi-lo||1)))]++;
      return {lo,hi,bins};
    }
    csv(){
      const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
      const mixed=this.records.some(r=>r.sample>1);
      const keys=Object.keys(this.records[0]).filter(k=>mixed||!['round','cell','sample'].includes(k));
      // 导入文件中的错误信息是外部文本，避免表格软件把其解释为公式。
      const cell=(r,k)=>k==='error'&&/^[=+@-]/.test(r[k])?"'"+r[k]:r[k];
      return '\ufeff'+[keys,...this.records.map(r=>keys.map(k=>cell(r,k)))].map(a=>a.map(quote).join(',')).join('\r\n');
    }
  }
  Object.assign(Scan,{maxBytes,tooLarge,summarize,validateSeeds});
  CA.Scan=Scan;
})(window.CA=window.CA||{});
