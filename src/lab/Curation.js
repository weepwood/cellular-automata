/** 可携带的策展任务。站点只引用本地目录，实验原配方与暂停时的快照分别保存。 */
(function(CA){
  'use strict';
  const format='oc-task',version=1,maxBytes=512*1024,maxStations=24;
  const tooLarge='任务文件超过 512 KiB，请减少站点或配方后再试。';
  const check=(ok,message)=>{if(!ok)throw Error(message);};
  const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
  const fields=(o,keys)=>object(o)&&Object.keys(o).every(key=>keys.includes(key));
  const line=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n;
  const prefix='oc-task:v1:',latest='oc-task:last:v1';
  function size(text){
    check(typeof text==='string'&&text.trim(),'请选择非空的任务 JSON 文件。');
    if(text.length>maxBytes/3)check(text.length<=maxBytes&&new TextEncoder().encode(text).length<=maxBytes,tooLarge);
  }

  function directory(){
    const entries=[];
    for(const id of CA.catalog.labOrder)entries.push({id,name:CA.models.get(id).name,type:'lab'});
    entries.push({id:'grid',name:'元胞棋盘',type:'board'});
    for(const h of window.MV.halls)entries.push({id:'m:'+h.key,name:h.name,type:'museum'});
    entries.push({id:'t:journey',name:'一条线的旅行',type:'museum'});
    for(const c of CA.Challenge.cards)entries.push({id:'c:'+c.id,name:c.name,type:'challenge',variants:c.variants});
    return new Map(entries.map(s=>[s.id,s]));
  }
  function recipe(value,entry){
    check(fields(value,['format','version','kernel','model','step','config'])&&value.format==='oc-experiment',
      '请使用实验台导出的实验配方 JSON。');
    check(value.model===entry,'配方与本站实验不匹配。');
    // 复用实验台的完整参数校验和各自的回看上限。导入时不演化、不安装。
    try{
      const text=JSON.stringify(value);
      if(text.length>65536/3)check(new TextEncoder().encode(text).length<=65536);
      const {study,step}=CA.Study.read(text);
      return {...JSON.parse(study.export()),step};
    }catch{throw Error('实验配方版本、参数或回看位置无效。');}
  }
  function station(s,entries=directory()){
    check(fields(s,['entry','goal','recipe','variant']),'站点字段无效。');
    const item=entries.get(s.entry);
    check(item,'未知站点「'+(typeof s.entry==='string'?s.entry.slice(0,80):'缺少编号')+'」。');
    check(line(s.goal,240),'请填写 1 至 240 字的观察目标。');
    const out={entry:s.entry,goal:s.goal};
    if('recipe' in s){
      check(item.type==='lab','只有实验站能附带实验配方。');
      out.recipe=recipe(s.recipe,s.entry);
    }
    if(item.type==='challenge'){
      check(item.variants.some(v=>v.key===s.variant),'挑战变体不存在。');
      out.variant=s.variant;
    }else check(!('variant' in s),'只有挑战站能指定变体。');
    return out;
  }
  function task(title,stations,completed=0){
    return {format,version,title,stations,progress:{completed}};
  }
  function read(text){
    size(text);
    let raw;
    try{raw=JSON.parse(text);}catch{throw Error('无法解析 JSON，请检查文件是否完整。');}
    if(raw?.format==='oc-experiment')throw Error('这是实验配方，请在编排站点时选择「附加配方」。');
    check(raw?.format===format&&raw.version===version,'不支持的任务格式或版本，请使用 oc-task 第 1 版。');
    check(fields(raw,['format','version','title','stations','progress']),'任务含有无法识别的字段。');
    check(line(raw.title,80),'任务标题应为 1 至 80 字。');
    check(Array.isArray(raw.stations)&&raw.stations.length>0&&raw.stations.length<=maxStations,'任务需要 1 至 '+maxStations+' 站。');
    const entries=directory();
    const stations=raw.stations.map((s,i)=>{
      try{return station(s,entries);}catch(e){throw Error('第 '+(i+1)+' 站 · '+e.message);}
    });
    const p=raw.progress;
    check(fields(p,['completed','checkpoint'])&&CA.labInteger(p.completed,0,stations.length),'已完成站数无效，请检查任务进度。');
    const out=task(raw.title,stations,p.completed);
    if('checkpoint' in p){
      const current=stations[p.completed];
      check(current&&entries.get(current.entry).type==='lab','暂停位置必须对应当前实验站。');
      try{out.progress.checkpoint=recipe(p.checkpoint,current.entry);}
      catch(e){throw Error('第 '+(p.completed+1)+' 站 · 续走位置 · '+e.message);}
    }
    size(JSON.stringify(out));
    return out;
  }
  function serialize(value){
    return JSON.stringify(read(JSON.stringify(value)));
  }

  function example(id){
    const meta=CA.catalog.taskEntries.find(t=>t.id==='q:'+id);
    check(meta&&id!=='editor','未知示范任务。');
    const lab=(entry,goal,step,patch={})=>{
      const study=new CA.Study(entry,patch);
      return {entry,goal,recipe:{...JSON.parse(study.export()),step}};
    };
    if(id==='pendulum')return task(meta.name,[
      lab('pendulum','比较 A、B 两条摆迹。初角只差 0.1°，回看它们从哪一段开始明显分开。',240),
      {entry:'m:pendulum',goal:'打开「一条线的旅行」，点「截取实验台摆迹」。切换截取时长，比较首尾之间的金色闭合线。'},
      {entry:'c:pendulum-split',variant:'closer',goal:'把初角差缩到 0.01°，预测末端间距第一次超过 0.5 米的步数，再锁定核对。'}
    ]);
    if(id==='order')return task(meta.name,[
      lab('eca','观察规则 90 的三角形，拖动时间轴找出小三角形第一次重现的位置。',64,{b:90}),
      {entry:'m:garden',goal:'在元胞花园播下一小片种子，找一种能重复出现的局部形状。'},
      {entry:'c:life-split',variant:'six',goal:'保持初态相同，预测两套出生规则最早会在哪一代产生不同的格子。'}
    ]);
    return task(meta.name,[
      {entry:'m:loop',goal:'设 1 次半扭转，点击「再走一圈」，记下地平线的变化。'},
      {entry:'c:mobius-cut',variant:'default',goal:'先猜沿中线剪开后有几条纸带，锁定后观察接缝两侧。'},
      lab('mobius','从偏心剪的第一圈末尾继续，展开查看剪线如何跨过接缝。比较 A、B 的新边界。',60,{cut:'third'}),
      {entry:'c:mobius-cut',variant:'counter',goal:'改为整扭转，预测剪后的条数。互锁会改变连通分量吗？'}
    ]);
  }
  function fromRoute(keys){
    const halls=window.MV.halls;
    check(keys.length>0&&keys.length<=halls.length&&new Set(keys).size===keys.length,'原展馆路线无效。');
    return task('我的展馆路线',keys.map(key=>{
      const h=halls.find(h=>h.key===key);
      check(h,'路线中有未知展馆。');
      return {entry:'m:'+key,goal:h.question};
    }));
  }

  // 仅允许按连续前缀前进。迟到的回调不能越过当前站。
  function advance(value,index){
    if(index!==value.progress.completed||index>=value.stations.length)return value;
    return {...value,progress:{completed:index+1}};
  }
  function pause(value,study,step=study?.t){
    const i=value.progress.completed,entry=value.stations[i]?.entry;
    if(!study||study.id!==entry)return value;
    const checkpoint=recipe({...JSON.parse(study.export()),step},entry);
    return {...value,progress:{completed:i,checkpoint}};
  }

  // 每份本地任务独立存放。存储被禁用或写入失败时，仍可在本页继续并导出。
  function shelf(storage=()=>localStorage){
    const memory=new Map();
    let last=null;
    const valid=id=>typeof id==='string'&&/^[a-z0-9-]{1,64}$/.test(id);
    function current(){
      if(last)return last;
      try{const id=storage().getItem(latest);return valid(id)?id:null;}catch{return null;}
    }
    function raw(id){
      check(valid(id),'任务编号无效。');
      if(memory.has(id))return memory.get(id);
      try{return storage().getItem(prefix+id);}catch{throw Error('无法读取本机任务，可改用 JSON 导入。');}
    }
    function list(){
      const ids=new Set(memory.keys());
      try{
        const db=storage();
        for(let i=0;i<db.length;i++){
          const key=db.key(i);
          if(key?.startsWith(prefix)&&valid(key.slice(prefix.length)))ids.add(key.slice(prefix.length));
        }
      }catch{ /* 仅显示本页任务。 */ }
      return [...ids].sort().reverse().map(id=>{
        try{
          const text=raw(id);size(text);
          const t=JSON.parse(text);
          if(line(t.title,80))return {id,title:t.title+' · '+t.progress.completed+'/'+t.stations.length};
        }catch{ /* 选择时再用完整校验给出原因。 */ }
        return {id,title:'无法读取的任务'};
      });
    }
    function save(id,value){
      check(valid(id),'任务编号无效。');
      const text=serialize(value);
      last=id;
      try{
        const db=storage();
        db.setItem(prefix+id,text);
        check(db.getItem(prefix+id)===text,'写入未完成。');
        db.setItem(latest,id);
        memory.delete(id);return true;
      }catch{memory.set(id,text);return false;}
    }
    return {list,save,current,load:id=>read(raw(id)),temporary:id=>memory.has(id)};
  }
  CA.curation={maxBytes,maxStations,tooLarge,directory,task,station,recipe,read,serialize,example,fromRoute,advance,pause,shelf};
})(window.CA=window.CA||{});
