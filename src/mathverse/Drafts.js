(function(M){
  'use strict';
  const key='mathverse.works.1',stages={drawing:'画室',seed:'播种预览',garden:'花园',park:'线迹森林',finish:'三联画'};
  const name=kind=>M.sources[kind]||'混沌摆';
  const id=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  function shelf(storage=()=>window.localStorage){
    let current,stamp,signature,error='';
    function list(){
      const raw=storage().getItem(key);
      if(!raw)return [];
      const rows=JSON.parse(raw);
      if(!Array.isArray(rows)||rows.length>6||rows.some(r=>!r||typeof r.id!=='string'||!Number.isSafeInteger(r.time)||
         !Object.hasOwn(stages,r.stage)||typeof r.art!=='string'||r.art.length>65536))throw Error('作品目录受损');
      return rows;
    }
    function begin(row){
      current=row?.id||id();stamp=row?.time;signature=null;
    }
    function save(art,stage,extra){
      if(!art||!current)return;
      const now=Date.now();
      const drawing=art.drawing;
      const meta={stage,terms:drawing.v,original:drawing.original,generation:art.garden.generation,rate:art.garden.v,
        copies:art.copies,rule:art.rule,margin:art.margin,...extra};
      const token=JSON.stringify(meta);
      if(token===signature)return;
      try{
        const rows=list(),old=rows.find(r=>r.id===current);
        if(stamp&&(!old||old.time!==stamp))begin(); // another tab edited this draft
        const time=Math.max(now,(stamp||0)+1);
        const row={...meta,id:current,time,kind:art.source.kind,art:art.encode(true)};
        storage().setItem(key,JSON.stringify([row,...rows.filter(r=>r.id!==current)].slice(0,6)));
        stamp=time;signature=token;error='';
      }catch{error='本地保存失败，请导出 JSON';}
      return error||'已自动保存';
    }
    function restore(row){
      const art=M.Artwork.read(row.art);
      const check=ok=>{if(!ok)throw Error('本地草稿参数异常，请选择其他版本。');};
      check(Number.isInteger(row.terms)&&row.terms>=1&&row.terms<=96&&typeof row.original==='boolean');
      if(row.stage==='seed'){
        const p=row.preview;
        check(p&&M.rules.includes(p.rule)&&M.symmetries.includes(p.copies)&&Number.isInteger(p.margin)&&p.margin>=3&&p.margin<=26);
      }
      if(['drawing','seed'].includes(row.stage)){
        art.drawing.v=row.terms;art.drawing.adjust();art.drawing.original=row.original;
      }
      const park=row.stage==='park'?M.artForest(art):null;
      park?.restore(row.pose);
      return {art,park};
    }
    function rows(){
      try{return list();}catch{error='无法读取本地草稿，请用 JSON 保存和恢复';return [];}
    }
    return {save,begin,rows,restore,get error(){return error;},get current(){return current;}};
  }
  function mixing(a,b,accept,cancel,params={}){
    M.open('双线交织');document.querySelector('dialog').classList.add('art');
    const canvas=M.add('canvas','','sample');canvas.width=720;canvas.height=300;
    const caption=M.add('p',''),path=M.add('div','','path choices');
    const reverse=M.add('button','反向走线','',path);
    let flip=params.reverse||false,result;
    reverse.id='reverse';reverse.onclick=()=>{flip=!flip;render();};
    M.add('span','沿第二条线反向取样','',path);
    function slider(id,label,min,max,value){
      const row=M.add('label',label,'seed-scale'),el=M.add('input','','',row);
      Object.assign(el,{id,type:'range',min,max,value});el.oninput=render;
      M.add('span','','',row);return el;
    }
    const weight=slider('weight','第二条线',5,95,params.weight??50);
    const offset=slider('offset','起点偏移',0,191,params.offset??0);
    const actions=M.add('div','','buttons'),ok=M.add('button','交织并送入画室','primary',actions);
    ok.id='mix-accept';ok.onclick=()=>accept(result);
    M.add('button','取消','',actions).onclick=cancel;
    function render(){
      const w=+weight.value,k=+offset.value;
      reverse.setAttribute('aria-pressed',flip);
      weight.nextSibling.textContent=w+'%';offset.nextSibling.textContent=k+'/192';
      const c=canvas.getContext('2d');
      M.skyForArt(c,720,300,1);
      const project=pts=>pts.map(([x,y])=>[360+155*x,150+155*y]);
      M.line(c,project(a.points),'#73beff80',1.5);M.line(c,project(b.points),'#ffbf7980',1.5);
      try{
        result=M.weave(a,b,w,k,flip);
        const pts=project(result.points);
        M.line(c,pts,'#86ecd030',9);M.line(c,pts,M.mint,2.6);M.point(c,...pts[0],5);
        caption.textContent='蓝色 · '+name(a.kind)+'　琥珀 · '+name(b.kind)+'　薄荷色 · 交织后的轮廓';
        ok.disabled=false;
      }catch{caption.textContent='两条线相互抵消，请调整占比或起点。';ok.disabled=true;}
    }
    render();
  }
  Object.assign(M,{shelf,stages,mixing,sourceName:name});
})(window.MV);
