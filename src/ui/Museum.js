(function(CA){
  'use strict';
  CA.mountMuseum=app=>{
    const button=document.getElementById('museum-open');
    const panel=document.getElementById('museum-window');
    const frame=document.getElementById('museum-frame');
    const cancel=document.getElementById('museum-cancel');
    const compact=document.getElementById('museum-compact');
    let ready=false,loaded=false,atlas=false;
    function send(){
      const target=location.protocol==='file:'?'*':location.origin;
      const post=data=>frame.contentWindow.postMessage(data,target);
      post(panel.open?'mv:resume':'mv:pause');
      if(!panel.open)return;
      // Only the completed part of the visible simulation. Never read a future checkpoint.
      const s=app.lab.active&&app.lab.study;
      let trace=null;
      if(s?.id==='pendulum'&&s.t>0){
        const side=app.lab.visible==='b'?1:0,points=[];
        for(let f=s.history.current[side];f&&points.length<801;f=f.prev){
          for(let j=f.path.length-1;j>=0&&points.length<801;j--)points.push(f.path[j].slice(2));
        }
        trace={points:points.reverse(),angle:s.params[side],end:s.t*.04,side};
      }
      post({type:'mv:lab',trace});
      if(atlas){post('mv:atlas');atlas=false;}
    }
    const destination=location.hash.match(/^#mathverse(?:\/(loop|forest|maze|city))?$/);
    const world=destination?.[1];
    function enter(){
      if(panel.open)return;
      app.pause();
      panel.showModal();
      if(!loaded){
        loaded=true;
        if(window.embeddedMuseum)frame.srcdoc=window.embeddedMuseum;
        else frame.src='mathverse.html'+(world?'#'+world:'');
      }
      if(ready){send();frame.focus();}
    }
    window.addEventListener('message',e=>{
      if(e.source!==frame.contentWindow||location.protocol!=='file:'&&e.origin!==location.origin)return;
      if(e.data==='mv:ready'){
        ready=true;cancel.hidden=true;
        if(window.embeddedMuseum&&world)frame.contentWindow.postMessage({type:'mv:world',key:world},'*');
        send();
        if(panel.open)frame.focus();
      }
      if(e.data==='mv:exit'&&panel.open)panel.close();
    });
    compact.onclick=button.onclick=enter;
    document.getElementById('lab-museum').onclick=()=>{
      app.lab.close();atlas=true;enter();
    };
    cancel.onclick=()=>panel.close();
    panel.onclose=()=>{
      if(ready)send();
      else loaded=false;
      if(!panel.open)(compact.clientWidth?compact:button).focus();
    };
    if(destination)enter();
  };
})(window.CA);
