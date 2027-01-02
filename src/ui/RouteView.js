/** 路线详情留在探索页。进入站点后，把同一条引导移入当前可交互的窗口。 */
(function(CA){
  'use strict';
  const $=id=>document.getElementById(id);
  const el=id=>$('route-'+id);
  const hosts={'t:atlas':'lab-dialog','m:city':'museum-window','t:arrow':'museum-window'};
  const controls={time:'lab-clock',ledger:'sand-toggle',overlay:'atlas-overlay'};
  CA.mountRoutes=(app,{launch,home,search,scroll})=>{
    const {list,progress}=CA.firstRoutes,store=progress();
    const guide=el('guide'),detail=el('detail');
    let selected='',active=null;

    function counts(){
      for(const {id,steps} of list){
        const {count,started,complete}=store.read(id);
        el(id+'-count').textContent=complete?'✓ 完成':started?'续走 '+count+'/'+steps.length:steps.length+' 站';
        el(id).setAttribute('aria-expanded',String(selected===id));
      }
    }
    function dismiss(focus=true){
      const id=selected;
      selected='';
      detail.hidden=true;
      if(id){
        el(id).setAttribute('aria-expanded','false');
        if(focus)el(id).focus();
      }
    }
    function show(id,reset=false){
      dismiss(false);
      if(!id){
        counts();
        el(list[0].id).focus();
        return;
      }
      // 临时搜索可在原站点上方打开目录。重置本路线时一并撤下底层的旧引导。
      if(reset&&active?.id===id)stop();
      selected=id;
      const {route,started,count,complete,temporary}=reset?store.reset(id):store.read(id);
      const {steps,name}=route;
      counts();
      detail.hidden=false;
      detail.dataset.route=id;
      el('title').textContent=name+' · '+(complete?'路线完成':route.intro);
      el('intro').textContent=complete?route.summary:'每站做一件事，完成后自动记下进度，可以随时退出。';
      const stations=el('stations');
      stations.replaceChildren();
      steps.forEach((s,i)=>{
        const row=document.createElement('li'),title=document.createElement('strong'),hint=document.createElement('span');
        row.dataset.state=i<count?'done':i===count?'current':'later';
        if(i===count)row.setAttribute('aria-current','step');
        title.textContent=(i<count?'✓ 已完成':i===count?'第 '+(i+1)+' 站 · 当前':'第 '+(i+1)+' 站')+' · '+s.name;
        hint.textContent=s.hint;
        row.append(title,hint);stations.append(row);
      });
      el('start').hidden=complete;
      el('start').textContent=complete?'':(started?'继续':'开始')+'第 '+(count+1)+' 站 · '+steps[count].name;
      el('suggestion').hidden=el('search').hidden=!complete;
      el('suggestion').textContent=complete?'接下来，可以'+route.suggestion:'';
      el('search').textContent='搜索「'+route.search+'」';
      el('reset').hidden=!started;
      el('status').textContent=(reset?'已重置「'+name+'」。':'')+'已完成 '+count+' / '+steps.length+
        (temporary?' · 存储不可用，进度只在本页有效':' · 进度只保存在本机');
      scroll.scrollTop=0;
      el('title').focus({preventScroll:true});
    }

    // 普通导航只收起引导。路线自己的前进、退出才负责关闭它打开的窗口。
    function stop(host,leaving=false){
      if(!active||host&&host!==active.host)return;
      const {id,step,custom}=active;
      if(custom&&!leaving)custom.save();
      const target=controls[step.action];
      if(target)$(target).removeAttribute('aria-describedby');
      el('locate').hidden=true;
      el('locate').removeAttribute('aria-controls');
      active=null;
      guide.setAttribute('aria-label','新手路线引导');
      el('exit').textContent='退出路线';
      guide.hidden=true;
      el('next').disabled=true;
      return id;
    }
    function leave(){
      const {host}=active;
      const id=stop(undefined,true);
      if(host==='challenge-window')app.challenges.close();
      else if(host==='lab-dialog')app.lab.close();
      else if(host==='museum-window')$(host).close();
      return id;
    }
    function start(id){
      const {route,count,complete,temporary}=store.start(id);
      if(complete){home(id);return;}
      const step=route.steps[count],{entry,action}=step;
      const host=entry.startsWith('c:')?'challenge-window':hosts[entry]||'lab';
      // 先打开真实场景，避免初始化时的定位、默认选项或恢复旧进度被当成用户操作。
      launch(step);
      active={id,index:count,host,step,done:false};
      $(host).prepend(guide);
      guide.hidden=false;
      guide.dataset.route=id;
      el('stage').textContent=route.name+' · '+(count+1)+' / '+route.steps.length+' · '+step.name;
      el('task').textContent=step.hint;
      el('mark').textContent=temporary?'进度仅本页有效':'';
      el('next').disabled=true;
      el('next').textContent=count+1===route.steps.length?'查看总结':'下一站 · '+route.steps[count+1].name;
      $(host).scrollTop=0;
      const target=controls[action];
      // 小屏挑战先展示舞台。按需定位到预测框，保留它原有的取值说明和初始焦点。
      const locate=host==='challenge-window'?'challenge-guess-number':target;
      el('locate').hidden=!locate;
      if(locate)el('locate').setAttribute('aria-controls',locate);
      if(target){
        $(target).setAttribute('aria-describedby','route-task');
        const bounds=$(target).getBoundingClientRect();
        // 时间轴在独立的播放栏里，账本和图鉴还可能被各自的滚动容器裁掉。
        const frame=action==='time'?null:$(host).getBoundingClientRect();
        const outside=bounds.top<(frame?.top??0)||bounds.bottom>(frame?.bottom??window.innerHeight);
        (outside?el('locate'):$(target)).focus({preventScroll:true});
      }
    }
    // 自编观察目标由参观者确认。挑战站要先完成原卡的预测或构造。
    function visit(step,custom){
      const {entry}=step;
      const host=entry.startsWith('c:')?'challenge-window':entry.startsWith('m:')||entry==='t:journey'?'museum-window':
        entry==='grid'?'board':'lab';
      launch(step);
      active={host,step,custom,done:host!=='challenge-window'};
      const parent=host==='board'?document.body:$(host);
      parent.prepend(guide);
      guide.hidden=false;guide.dataset.route='custom';
      guide.setAttribute('aria-label','策展任务引导');
      el('stage').textContent=custom.stage;
      el('task').textContent=step.goal;
      el('mark').textContent=active.done?custom.note:'先锁定本题并揭晓';
      el('next').disabled=!active.done;
      el('next').textContent=custom.last?'完成任务':'完成并下一站';
      el('exit').textContent='保存退出';
      const locate=host==='challenge-window'?'challenge-guess-number':host==='lab'?'lab-clock':null;
      el('locate').hidden=!locate;
      if(locate)el('locate').setAttribute('aria-controls',locate);
      parent.scrollTop=0;
      if(host!=='challenge-window')el('stage').focus({preventScroll:true});
    }
    function signal(action){
      if(!active||active.done||$('explore').open)return;
      const {id,index,step,host}=active;
      if(active.custom&&step.entry==='c:eca-witness'&&action==='construct'){
        el('mark').textContent='请构造最小证人';
        el('locate').hidden=true;
        el('locate').removeAttribute('aria-controls');
        return;
      }
      if(action!==(step.action||step.entry))return;
      if(active.custom){
        if(host!=='challenge-window'||app.challenges.session.variant.key!==step.variant)return;
        active.done=true;
        el('next').disabled=false;
        el('locate').hidden=true;
        el('locate').removeAttribute('aria-controls');
        el('mark').textContent='✓ 已揭晓';
        return;
      }
      const {count,temporary}=store.finish(id,index);
      if(count<=index){home(leave());return;}
      active.done=true;
      el('mark').textContent='✓ 本站已完成'+(temporary?' · 仅本页':'');
      el('next').disabled=false;
      if(host==='challenge-window'){
        el('locate').hidden=true;
        el('locate').removeAttribute('aria-controls');
      }
      // 展馆里的模态工具会圈住 Tab。完成后把焦点交回外层的下一站按钮。
      if(host==='museum-window')el('next').focus();
    }
    function key(e){
      if(!active?.done||$('explore').open||e.repeat||e.shiftKey||window.OCKeys.blocked(e)||
        e.key.toLowerCase()!=='n'||window.OCKeys.editing(e.target)&&e.target.type!=='range')return false;
      if((active.host==='lab'||active.host==='board')&&(app.activeTab||app.lab.modal||$('challenge-window').open||$('museum-window').open||
        $('lab-nav').matches?.(':popover-open')))return false;
      e.preventDefault();
      el('next').click();
      return true;
    }
    for(const {id} of list){
      el(id).onclick=e=>{
        if(e&&(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey))return;
        e?.preventDefault();
        if(selected===id)dismiss();else show(id);
      };
    }
    el('start').onclick=()=>{if(selected)start(selected);};
    el('locate').onclick=()=>{
      const target=el('locate').getAttribute('aria-controls');
      if(!target)return;
      $(target).focus({preventScroll:true});
      $(target).scrollIntoView({block:'center'});
    };
    el('next').onclick=()=>{
      if(!active?.done)return;
      const {custom}=active;
      const id=leave();
      if(custom)return custom.next();
      if(store.read(id).complete)home(id);else start(id);
    };
    el('exit').onclick=()=>{
      if(!active)return;
      const {custom}=active;
      const id=leave();
      if(custom)custom.exit();else home(id);
    };
    el('free').onclick=()=>dismiss();
    el('search').onclick=()=>search(store.read(selected).route.search);
    el('reset').onclick=()=>show(selected,true);
    return {show,counts,dismiss,signal,stop,key,visit,get task(){return active?.custom?active.step:null;},get selected(){return selected;},get side(){return active?.step.side;}};
  };
})(window.CA);
