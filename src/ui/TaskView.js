/** 策展工作台同时用于探索页、策展页和单文件。预览区与当前编排各自持有数据。 */
(function(CA){
  'use strict';
  const C=CA.curation,el=id=>document.getElementById(id),$=id=>el('task-'+id);
  const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
  const kinds={lab:'实验',board:'棋盘',museum:'展馆',challenge:'挑战'};
  const blank=()=>C.task('我的探索任务',[]);
  const slotName=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);

  CA.mountTasks=app=>{
    const dialog=$('window'),shelf=C.shelf();
    const files=CA.fileIO.reader(C.maxBytes,C.tooLarge);
    const recipes=CA.fileIO.reader(65536,'配方超过 64 KiB，请选择实验台导出的配方。');
    let entries,value=blank(),slot=null,pending=null,edit=-1,attached=null;
    function status(message,error=false){
      $('status').textContent=message;
      $('status').dataset.error=String(error);
      if(message)$('scroll').scrollTop=0;
    }
    const fail=e=>status((e?.message||'无法读取文件。')+' 已保留当前任务。',true);
    const attempt=fn=>{try{return fn();}catch(e){fail(e);}};
    const focus=id=>{$(id).focus();$(id).scrollIntoView?.({block:'nearest'});};
    function options(select,items){
      select.replaceChildren();
      for(const [key,name] of items)select.add(new Option(name,key));
      select.value=items[0]?.[0]??'';
    }
    function localList(){
      const items=shelf.list();
      options($('saved'),items.length?items.map(row=>[row.id,row.title+(shelf.temporary(row.id)?' · 仅本页':'')]):[['','尚无本机任务']]);
      if(items.some(row=>row.id===slot))$('saved').value=slot;
      $('load').disabled=!items.length;
    }
    function describe(r){
      const {model,step,config}=r,spec=CA.models.get(model);
      return spec.name+' · 第 '+step+' 步 · '+spec.label+' A / B '+(config.a??spec.a)+' / '+config.b;
    }
    function recipeInfo(parent,r,title){
      const details=node('details','');
      details.append(node('summary',title+' · '+describe(r)),node('pre',JSON.stringify(r.config,null,2)));
      parent.append(details);
    }
    function rows(list,data,editable){
      list.replaceChildren();
      const {stations,progress:p}=data;
      for(const [i,s] of stations.entries()){
        const item=entries.get(s.entry),row=node('li',''),pos='第 '+(i+1)+' 站';
        row.dataset.state=i<p.completed?'done':i===p.completed?'current':'later';
        if(i===p.completed)row.setAttribute('aria-current','step');
        const variant=item.variants?.find(v=>v.key===s.variant);
        row.append(node('strong',(i<p.completed?'✓ ':i===p.completed?'当前 · ':'')+pos+' · '+kinds[item.type]+
          ' / '+item.name+(variant?' · '+variant.label:'')),node('p',s.goal));
        if(s.recipe)recipeInfo(row,s.recipe,'起点');
        if(i===p.completed&&p.checkpoint)recipeInfo(row,p.checkpoint,'续走');
        if(editable){
          const actions=node('div','');actions.className='task-actions';
          for(const [label,action,disabled] of [
            ['编辑',()=>editStation(i)],['上移',()=>move(i,-1),i===0],
            ['下移',()=>move(i,1),i===stations.length-1],['移除',()=>move(i,0)]
          ]){
            const b=node('button',label);b.disabled=!!disabled;
            b.setAttribute('aria-label',label+pos+' '+item.name);
            b.onclick=action;actions.append(b);
          }
          row.append(actions);
        }
        list.append(row);
      }
    }
    function render(){
      const n=value.stations.length,{completed,checkpoint}=value.progress;
      $('title').value=value.title;
      $('progress').textContent=n?'已完成 '+completed+' / '+n:'请先添加站点';
      $('start').disabled=!n||completed===n;
      $('start').textContent=!n?'开始任务':completed===n?'已完成':(completed||checkpoint?'继续':'开始')+'第 '+(completed+1)+' 站';
      $('restart').hidden=!completed&&!checkpoint;
      $('export').disabled=$('save').disabled=!n;
      rows($('stations'),value,true);
      localList();
    }
    function setRecipe(r){
      attached=r;
      $('recipe').textContent=r?describe(r):'可附加实验台配方，带上参数与回看步数。';
      $('detach').hidden=!r;
      $('capture').disabled=!app.lab.study;
    }
    function selectEntry(s){
      recipes.cancel();
      const item=entries.get($('entry').value);
      $('variant-row').hidden=item.type!=='challenge';
      if(item.variants){
        options($('variant'),item.variants.map(v=>[v.key,v.label]));
        if(s)$('variant').value=s.variant;
      }
      $('recipes').hidden=item.type!=='lab';
      setRecipe(s?.recipe??null);
    }
    function selectKind(s){
      const available=[...entries.values()].filter(e=>(e.type==='board'?'lab':e.type)===$('kind').value);
      options($('entry'),available.map(e=>[e.id,e.name]));
      if(s)$('entry').value=s.entry;
      selectEntry(s);
    }
    function form(s,index=-1){
      edit=index;
      const type=entries.get(s?.entry)?.type;
      $('kind').value=!type||type==='board'?'lab':type;
      $('goal').value=s?.goal??'';
      $('form-title').textContent=edit<0?'添加一站':'编辑第 '+(edit+1)+' 站';
      $('abort').hidden=edit<0;
      $('add').textContent=edit<0?'添加到末尾':'更新本站';
      selectKind(s);
    }
    function editStation(i){
      form(value.stations[i],i);focus('goal');
    }
    function leaveTask(){
      if(app.routes.task)app.routes.stop();
    }
    function fork(){
      if(slot?.startsWith('demo-'))slot=null;
    }
    function change(stations,first){
      // 从正在进行的实验添加后续站点时，也保留当前实验的游标。
      const before=(app.routes.task?snapshot():value).progress;
      const reset=first<before.completed||first===before.completed&&before.checkpoint;
      const progress=reset?{completed:first}:before;
      const candidate={...value,stations,progress};
      // 编排时标题可以暂时为空，站点和配方仍需完整校验。
      if(stations.length)C.serialize({...candidate,title:candidate.title.trim()?candidate.title:'未命名'});
      leaveTask();
      fork();value=candidate;
      form();render();
      status(reset?'已保留前 '+first+' 站的完成记录。':'站点已更新，保存到本机或导出 JSON 可留存。');
    }
    function move(i,d){
      attempt(()=>{
        const stations=value.stations.slice(),[s]=stations.splice(i,1);
        if(d)stations.splice(i+d,0,s);
        const at=Math.min(i,i+d);
        change(stations,at);
        const row=$('stations').children[Math.min(i+d,stations.length-1)];
        if(row)row.lastChild.firstElementChild.focus();else focus('entry');
      });
    }
    function add(){
      const entry=$('entry').value,item=entries.get(entry);
      const s={entry,goal:$('goal').value.trim()};
      if(item.type==='challenge')s.variant=$('variant').value;
      if(attached)s.recipe=attached;
      const stations=value.stations.slice(),at=edit<0?stations.length:edit;
      stations[at]=C.station(s,entries);
      change(stations,at);
      $('stations').children[at].lastChild.firstElementChild.focus();
    }
    function capture(){
      const s=app.lab.study;
      if(!s)throw Error('请先打开一个实验。');
      const r=C.recipe(JSON.parse(s.export()),s.id);
      form({entry:s.id,goal:$('goal').value,recipe:r},edit);
      status('已取当前实验，填写目标后点「'+$('add').textContent+'」。');
      focus('goal');
    }
    function preview(data,id=null){
      files.cancel();recipes.cancel();
      pending={data,id,scroll:$('scroll').scrollTop,origin:document.activeElement};
      $('editor').hidden=true;$('preview').hidden=false;
      $('preview-title').textContent='预览 · '+data.title;
      $('changes').textContent='当前「'+value.title+'」共 '+value.stations.length+' 站。确认后换为 '+data.stations.length+
        ' 站，已完成 '+data.progress.completed+' 站，含 '+data.stations.filter(s=>s.recipe).length+
        ' 份起点配方。未保存的编排会被替换。实验和作品保持原状。';
      rows($('preview-list'),data,false);
      status('核对站点、目标和进度后再载入。');
      focus('preview-title');
    }
    function cancel(){
      files.cancel();recipes.cancel();
      const {scroll,origin}=pending;
      pending=null;
      $('preview').hidden=true;$('editor').hidden=false;
      $('preview-list').replaceChildren();
      status('已取消载入，保留原来的编排和进度。');
      $('scroll').scrollTop=scroll;
      (origin||$('import')).focus({preventScroll:true});
    }
    function apply(data,id){
      leaveTask();
      files.cancel();recipes.cancel();
      value=data;slot=id;pending=null;
      $('editor').hidden=false;$('preview').hidden=true;
      $('preview-list').replaceChildren();
      render();form();
      status(!data.stations.length?'已新建任务，请添加第一站。':
        data.progress.completed===data.stations.length?'这份任务已完成，可以从头重走。':'已载入编排。点开始或继续进入站点。');
      focus('heading');
    }
    function example(id,initial=false){
      const key='demo-'+id;
      let data=C.example(id),damaged=false;
      if(shelf.list().some(row=>row.id===key)){
        try{data=shelf.load(key);}catch{damaged=true;}
      }
      if(initial)apply(data,key);else preview(data,key);
      if(damaged)status('本机示范进度已损坏，已显示原始示范。开始后将重新记录。',true);
    }
    function persist(data=value){
      slot??=slotName();
      return shelf.save(slot,data);
    }
    function showEditor(message){
      app.pause();app.lab.sound?.player.close();
      if(el('challenge-window').open)app.challenges.pause();
      if(!dialog.open)dialog.showModal();
      render();status(message);
      focus('heading');
    }
    function snapshot(){
      // 大实验可能仍在分帧追赶拖动后的目标，续走时应回到用户选择的那一步。
      const lab=app.lab;
      return lab.active?C.pause(value,lab.study,lab.target??lab.study.t):value;
    }
    function play(restart=false){
      if(pending)return;
      leaveTask();
      const data=C.read(JSON.stringify(value));
      if(restart)data.progress={completed:0};
      const index=data.progress.completed,station=data.stations[index];
      if(!station)return;
      const step={...station,task:true};
      const r=data.progress.checkpoint??station.recipe;
      if(r)step.experiment=CA.Study.read(JSON.stringify(r));
      const prior=data.stations[index-1]?.recipe;
      // 直接续到取线站时，从前一站的双摆配方恢复轨迹，不依赖上次的 iframe。
      if(['m:pendulum','t:journey'].includes(station.entry)&&prior?.model==='pendulum'){
        const {study,step:t}=CA.Study.read(JSON.stringify(prior));
        study.seek(t);step.trace={study,side:1};
      }
      value=data;
      const saved=persist(),last=index===data.stations.length-1;
      const ready=()=>value===data&&value.progress.completed===index;
      function save(){
        if(!ready())return;
        try{
          const next=snapshot(),ok=persist(next);
          value=next;
          return ok;
        }catch(e){
          // 大配方可能让新增的暂停记录超过任务上限，仍允许退出并导出原编排。
          return e;
        }
      }
      files.cancel();recipes.cancel();
      dialog.close();
      if(app.lab.modal)app.lab.close();
      if(el('museum-window').open)el('museum-window').close();
      if(app.activeTab)app.closeSheet();
      app.routes.visit(step,{
        stage:value.title+' · '+(index+1)+' / '+data.stations.length+' · '+entries.get(step.entry).name,
        note:saved?'完成目标后继续':'进度仅本页有效',last,save,
        exit(){
          const ok=save();
          if(ok instanceof Error){showEditor('');fail(Error(ok.message+' 未保存新的暂停位置。'));return;}
          showEditor(ok?'已保存，可从第 '+(index+1)+' 站继续。':'存储不可用，进度仅在本页有效，请导出 JSON。');
        },
        next(){
          if(!ready())return;
          value=C.advance(value,index);
          if(last)showEditor('任务完成！'+(persist()?'记录已保存，可从头重走。':'进度仅在本页有效，请导出 JSON。'));
          else play();
        }
      });
    }

    // 仅在首次打开时读取本机任务。浏览搜索结果不会创建实验或读写进度。
    function open(id='editor',route){
      const initial=!entries;
      if(initial){
        entries=C.directory();
        form();
      }
      if(pending)cancel();
      $('capture').disabled=!app.lab.study;
      showEditor('选择示范任务，或在「添加一站」里编排第一站。');
      attempt(()=>{
        if(route){
          const data=C.fromRoute(route);
          if(initial)apply(data,null);else preview(data);
        }else if(id!=='editor')example(id,initial);
        else if(initial){
          const last=shelf.current();
          if(last)apply(shelf.load(last),last);
        }else if(value.stations.length)status('可继续编排、导出或按顺序重走。');
      });
    }
    function fromHash(hash){
      if(hash==='#tasks'){open();return true;}
      if(!hash.startsWith('#tasks/'))return false;
      const key=hash.slice(7);
      if(key.startsWith('route/'))open('editor',key.slice(6).split(','));
      else open(key);
      return true;
    }
    function close(){
      files.cancel();recipes.cancel();
      if(pending)cancel();
      dialog.close();
      if(!el('explore').open&&!el('challenge-window').open&&!el('museum-window').open&&!app.lab.modal)
        app.restoreWorkspace();
    }
    el('open-tasks').onclick=()=>open();
    el('lab-task').onclick=()=>{open();attempt(capture);};
    for(const {id,name} of CA.catalog.taskEntries){
      if(id==='q:editor')continue;
      const button=node('button',name);
      button.onclick=()=>attempt(()=>example(id.slice(2)));
      $('examples').append(button);
    }
    $('close').onclick=close;
    dialog.oncancel=e=>{e.preventDefault();if(pending)cancel();else close();};
    $('new').onclick=()=>preview(blank());
    $('load').onclick=()=>attempt(()=>preview(shelf.load($('saved').value),$('saved').value));
    $('accept').onclick=()=>{if(pending)apply(pending.data,pending.id);};
    $('cancel').onclick=()=>{if(pending)cancel();};
    $('title').oninput=()=>{
      leaveTask();fork();
      value={...value,title:$('title').value};
    };
    $('kind').onchange=()=>selectKind();
    $('entry').onchange=()=>selectEntry();
    $('capture').onclick=()=>attempt(capture);
    $('detach').onclick=()=>{recipes.cancel();setRecipe(null);};
    $('add').onclick=()=>attempt(add);
    $('abort').onclick=()=>{form();focus('entry');};
    $('start').onclick=()=>attempt(()=>play());
    $('restart').onclick=()=>attempt(()=>play(true));
    $('save').onclick=()=>attempt(()=>{
      leaveTask();
      const saved=persist();
      localList();
      status(saved?'已保存到本机。':'存储不可用，任务仅在本页有效，请导出 JSON。',!saved);
    });
    $('export').onclick=()=>attempt(()=>{
      const text=C.serialize(app.routes.task?snapshot():value);
      CA.download('oc-task.json',text,'application/json');
      status('已导出任务。可在另一台设备上导入并继续。');
    });
    $('import').onclick=()=>$('file').click();
    $('file').onchange=()=>{
      const file=CA.fileIO.takeFile($('file'));
      if(file)return files.read(file,text=>preview(C.read(text)),fail);
    };
    $('attach').onclick=()=>$('recipe-file').click();
    $('recipe-file').onchange=()=>{
      const file=CA.fileIO.takeFile($('recipe-file'));
      if(file)return recipes.read(file,text=>{
        let raw;
        try{raw=JSON.parse(text);}catch{throw Error('无法解析这份配方 JSON。');}
        setRecipe(C.recipe(raw,$('entry').value));
        status('配方已附加。点「'+$('add').textContent+'」保存到本站。');
      },fail);
    };
    window.addEventListener('pagehide',()=>{
      if(app.routes.task)attempt(()=>persist(snapshot()));
    });
    return {open,close,fromHash};
  };
})(window.CA);
