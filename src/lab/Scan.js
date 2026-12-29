/** 一个样本只保留配方、数值与进度。正在计算的样本独占一份轨迹。 */
(function(CA){
  'use strict';
  const axes={
    lorenz:[12,22,24.5,28,36],pendulum:[25,90,120,120.1,175],flow:[0,.08,.18,.25,.42],magnet:[-.25,-.01,0,.01,.25],
    traffic:[12,24,36,60,90],particles:[-.9,-.45,0,.45,.9],
    sand:[-42,-24,0,24,42],fire:[0,.18,.45,.85,1.6],
    snow:[.56,.60,.64,.72,.74],dla:[.05,.15,.25,.6,1],rd:[.055,.058,.062,.0649,.068],
    fish:[22,55,80,95,115],birds:[.08,.4,.8,1.2,1.55],eca:[30,90,94,110,184],map:[2.85,3.5,3.83,3.91,4]
  };
  function rows(id,seed,t){
    const spec=CA.models.get(id);
    if(spec.chaos)return spec.starts.map(start=>({label:spec.labels[start],patch:{start},t}));
    if(id==='traffic')return ['calm','city','rain'].map(start=>({label:CA.models.get(id).labels[start],patch:{start},t}));
    if(id==='sand')return ['empty','flat','rough'].map((start,i)=>({label:['空底','平底','随机底'][i],patch:{start},t}));
    if(id==='snow')return ['','rich','poor'].map((stage,i)=>({label:['恒定','后增供','后减供'][i],patch:{stage},t}));
    if(id==='rd')return [.0367,.045,.0545].map(feed=>({label:'F '+feed.toFixed(4),patch:{feed},t}));
    if(seed!=null)return [0,1,2].map(i=>{
      const n=(seed+i)>>>0;return {label:'种子 '+n,patch:{seed:n},t};
    });
    return [1,2,3].map(i=>{
      const n=Math.ceil(t*i/3);return {label:'第 '+n+' 步',patch:{},t:n};
    });
  }
  const metric={eca:['活格','count'],map:['轨道距离','distance'],fish:['环游 M','M'],birds:['同向 P','P']};
  class Scan{
    constructor(source){
      const {id,spec,t,config}=source;
      this.id=id;this.spec=spec;this.config=config;this.target=t||120;
      this.rows=rows(id,config.seed,this.target);
      this.axis=axes[id];
      [this.metric,this.key]=metric[id]||[spec.metric,'value'];
      this.records=[];this.batch=[];this.seen=new Map();this.running=false;
    }
    start(){
      if(this.running)return;
      this.batch=[];
      for(const {t,label,patch} of this.rows)for(const b of this.axis){
        const config={...this.config,...patch,b};
        const recipe=JSON.stringify({format:'oc-experiment',version:1,kernel:1,model:this.id,step:t,config});
        const index=this.records.length+1;
        const record={index,model:this.id,row:label,b,seed:config.seed??'',target:t,step:0,
          repeatOf:this.seen.get(recipe)??'',status:'pending',metric:this.metric,value:'',error:'',recipe};
        if(!record.repeatOf)this.seen.set(recipe,index);
        this.records.push(record);this.batch.push(record);
      }
      this.running=true;this.cursor=0;
    }
    step(budget=9,preview=()=>{}){
      if(!this.running)return;
      const record=this.batch[this.cursor];
      try{
        this.study??=CA.Study.read(record.recipe).study;
        const s=this.study;
        record.status='running';
        const done=s.seek(record.target,budget);
        record.step=s.t;
        if(!done)return;
        const value=s.frames[1][s.t][this.key];
        CA.checkLab(Number.isFinite(value));
        preview(s,this.cursor);
        record.value=value;record.status='done';
      }catch(e){
        record.error=String(e.message||e);
        record.status='failed';
      }
      this.study=null;
      if(++this.cursor===this.batch.length)this.running=false;
    }
    stop(){
      if(!this.running)return;
      for(const record of this.batch.slice(this.cursor))record.status='cancelled';
      this.running=false;this.study=null;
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
      return '\ufeff'+[keys,...this.records.map(r=>keys.map(k=>r[k]))].map(a=>a.map(quote).join(',')).join('\r\n');
    }
  }
  CA.Scan=Scan;
})(window.CA=window.CA||{});
