(function(CA){
  'use strict';
  CA.mountMuseum=app=>{
    const button=document.getElementById('museum-open');
    const panel=document.getElementById('museum-window');
    const frame=document.getElementById('museum-frame');
    const cancel=document.getElementById('museum-cancel');
    let ready=false,loaded=false,atlas=false,pending='',searching=false;
    let taskTrace;
    function send(){
      const target=location.protocol==='file:'?'*':location.origin;
      const post=data=>frame.contentWindow.postMessage(data,target);
      post(panel.open?'mv:resume':searching?'mv:suspend':'mv:pause');
      if(!panel.open)return;
      // Only the completed part of the visible simulation. Never read a future checkpoint.
      const s=taskTrace?.study??(app.lab.active&&app.lab.study);
      const side=taskTrace?.side??app.lab.readout?.side??(app.lab.visible==='b'?1:0);
      const trace=CA.chaos.pendulumTrace(s,side);
      post({type:'mv:lab',trace});
      if(pending){post(pending);pending='';}
      if(atlas){post('mv:atlas');atlas=false;}
    }
    const destination=location.hash.match(/^#mathverse(?:\/([a-z]+))?$/);
    function enter(key,variant,guided=false,trace){
      if(key)taskTrace=trace;
      pending=typeof key==='string'?{type:'mv:open',key,variant}:'';
      if(guided)pending.guided=true;
      if(panel.open)return;
      app.lab.sound?.player.close();
      app.pause();
      panel.showModal();
      if(!loaded){
        loaded=true;
        if(window.embeddedMuseum)frame.srcdoc=window.embeddedMuseum;
        else frame.src='mathverse.html';
      }
      if(ready){send();frame.focus();}
    }
    app.openArrow=variant=>enter('arrow',variant);
    window.addEventListener('message',e=>{
      if(e.source!==frame.contentWindow||location.protocol!=='file:'&&e.origin!==location.origin)return;
      if(e.data==='mv:ready'){
        ready=true;cancel.hidden=true;
        send();
        if(panel.open)frame.focus();
      }
      if(panel.open&&e.data==='mv:city-map')app.routes.signal('map');
      if(panel.open&&e.data==='mv:closed-loop')app.routes.signal('loop');
      if(panel.open&&e.data==='mv:leave-city')app.routes.stop('museum-window');
      if((e.data==='mv:home'||e.data==='mv:search')&&panel.open){
        // 搜索只是暂时离开展馆。保留原站点，返回时沿用当前视角。
        searching=e.data==='mv:search';
        panel.close();home.show(true,e.data==='mv:search');
      }
      if(e.data==='mv:exit'&&panel.open)panel.close();
      if(e.data?.type==='mv:pendulum'&&panel.open){
        const {a,b,step}=e.data,spec=CA.models.get('pendulum');
        if(!CA.labRange(a,spec)||!CA.labRange(b,spec)||!CA.labInteger(step,0,spec.limit))return;
        const study=new CA.Study('pendulum',{a,b,start:'fold',events:[]});
        panel.close();
        if(!app.lab.active)app.lab.open('pendulum',0);
        app.lab.install(study,step);
        app.lab.layout(app.lab.narrow.matches?'a':'both');
        app.lab.readout.close(0);
        app.focusWorkspace();
      }
      if(e.data?.type==='mv:mobius'&&panel.open&&CA.labInteger(e.data.n,0,4)){
        panel.close();app.lab.openPaper(e.data.n);app.focusWorkspace();
      }
      if(e.data==='mv:network'&&panel.open){
        panel.close();app.lab.openPost();app.focusWorkspace();
      }
      if(e.data==='mv:l-system'&&panel.open){
        panel.close();app.lab.open('l-system');app.focusWorkspace();
      }
      if(e.data==='mv:arrow-challenge'&&panel.open){
        panel.close();app.challenges.open('arrow-turn');
      }
    });
    button.onclick=enter;
    document.getElementById('lab-museum').onclick=()=>{
      app.lab.close();atlas=true;enter();
    };
    cancel.onclick=()=>panel.close();
    panel.onclose=()=>{
      if(!panel.open&&!searching){taskTrace=null;app.routes.stop('museum-window');}
      if(ready)send();
      else loaded=false;
      searching=false;
      if(panel.open||document.getElementById('challenge-window').open||document.getElementById('explore').open||document.getElementById('task-window').open)return;
      app.restoreWorkspace();
    };
    const home=CA.mountExplore(app,enter,(id,variant)=>app.challenges.open(id,variant));
    // 已经打开 index.html 时，粘贴另一条路线链接只会触发 hashchange。
    window.addEventListener('hashchange',()=>{
      if(app.tasks.fromHash(location.hash))return;
      const id=CA.firstRoutes.fromHash(location.hash);
      if(id===null)return;
      if(document.getElementById('task-window').open)app.tasks.close();
      if(panel.open)panel.close();
      if(app.lab.modal)app.lab.close();
      app.closeSheet();
      home.show(false,false,false,id);
    });
    const route=CA.firstRoutes.fromHash(location.hash);
    if(app.tasks.fromHash(location.hash))return;
    if(destination)enter(destination[1]);
    else if(route!==null)home.show(false,false,true,route);
    else if(location.hash==='#journey')enter('journey');
    else if(location.hash==='#search')home.show(false,true,true);
    else if(!location.hash||location.hash==='#explore')home.show(false,false,true);
  };
})(window.CA);
