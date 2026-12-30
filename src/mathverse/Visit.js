(function(M){
  'use strict';
  const $=id=>document.getElementById(id),canvas=$('stage'),slider=$('range');
  const {halls,themes}=M,modal=document.querySelector('dialog'),title=document.querySelector('h1');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const stored=new Map(),number=i=>String(i+1).padStart(2,'0');
  let view,index=-1,hall,scene,playing=!reduced.matches,dirty=true,paired=false,swapped=false;
  const route=M.route(new URLSearchParams(location.search).get('route'));
  function relative(step){
    const n=route.indexOf(index);
    if(n>=0&&route.length>1)return route[(n+step+route.length)%route.length];
    return (index+step+halls.length)%halls.length;
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,1.75);
    if(!w||!h)return;
    canvas.width=w*d;canvas.height=h*d;view=M.frame(canvas,w,h);dirty=true;
  }
  function setPlaying(value){
    playing=value;
    $('run').textContent=playing?'暂停':'播放';
    M.icon($('run'),playing?'pause':'play');
  }
  function pair(){
    const el=document.querySelector('.paired');
    el.hidden=!paired;
    $('duo').setAttribute('aria-pressed',paired);
    el.querySelector('b').textContent=swapped?'乙先手':'甲先手';
    el.querySelector('span').textContent=swapped?hall.pair.replace(/[甲乙]/g,k=>k==='甲'?'乙':'甲'):hall.pair;
  }
  function update(){
    slider.value=scene.v;
    document.querySelector('output').value=Number(scene.v).toFixed(hall.tune[3]<1?1:0)+hall.tune[5];
    dirty=true;
  }
  function set(v){
    slider.value=v;
    scene.v=Number(slider.value);scene.adjust?.();update();
  }
  function visit(i,reset=false){
    endGesture();
    index=i;hall=halls[i];
    if(reset||!stored.has(i))stored.set(i,M.create(hall));
    scene=stored.get(i);
    document.title=hall.name+' · Mathverse 数学宇宙博物馆';
    title.textContent=hall.name;
    const stop=route.indexOf(i);
    $('number').textContent=stop>=0?'路线 '+number(stop)+' / '+route.length:number(i)+' / '+halls.length;
    $('next').querySelector('span').textContent=stop>=0&&stop===route.length-1?'回到首馆':'下一馆';
    $('theme').textContent=themes[hall.theme];
    $('formula').textContent=hall.formula;$('gesture').textContent=hall.hint;
    $('question').textContent=hall.question;$('action').textContent=hall.action;
    $('lab').hash=hall.lab;
    $('next').querySelector('strong').textContent=halls[relative(1)].name;
    const [name,min,max,step]=hall.tune;
    Object.assign(slider,{min,max,step});
    document.querySelector('label').textContent=name;
    $('lab').title='打开秩序与混沌 · '+({snow:'雪晶生长',grid:'元胞棋盘',fire:'萤火同步',traffic:'环路堵车',flow:'流场粒子',pendulum:'双摆',lorenz:'洛伦兹吸引子'})[hall.lab];
    canvas.setAttribute('aria-label',hall.name+'互动区。'+hall.question);
    cursor=null;swapped=false;pair();update();
  }
  function go(i){
    if(modal.open)modal.close();
    if(location.hash!=='#'+halls[i].key)location.hash=halls[i].key;
    if(i!==index)visit(i);
  }
  function fromURL(){
    const match=halls.findIndex(s=>'#'+s.key===location.hash);
    const i=match<0?(route[0]??0):match;
    if(i!==index){modal.close();visit(i);}
  }
  function advance(dt){scene.t+=dt;scene.advance?.(dt);dirty=true;}
  function tick(time){
    const running=playing&&!modal.open&&!document.hidden;
    const dt=Math.min(.08,(time-last)/1000);last=time;
    if(running)advance(dt);
    if(dirty&&view){
      $('measure').textContent=M.draw(scene,view);
      if(cursor&&document.activeElement===canvas){
        const {x,y}=cursor,c=view.c;
        M.circle(c,x,y,9,null,drag?M.gold:M.mint,2);
        M.line(c,[[x-5,y],[x+5,y]],'white');M.line(c,[[x,y-5],[x,y+5]],'white');
      }
      dirty=false;
    }
    requestAnimationFrame(tick);
  }
  function focusMode(active){
    document.body.classList.toggle('immersive',active);
    $('focus').setAttribute('aria-pressed',active);
    (active?$('exit'):$('focus')).focus();
  }
  let drag=null,cursor=null,last=performance.now();
  function pointer(kind,{x,y}){
    if(kind==='down')drag={x,y};
    if(!drag)return;
    const r=view.r;
    scene.pointer?.(kind,{x:(x-view.x)/r,y:(y-view.y)/r,dx:(x-drag.x)/r,dy:(y-drag.y)/r});
    if(kind==='up')drag=null;
    update();
  }
  function endGesture(){if(drag)pointer('up',cursor||drag);}
  function locate(e){return {x:e.offsetX,y:e.offsetY};}
  canvas.onpointerdown=e=>{
    if(e.isPrimary&&e.button===0){
      cursor=null;canvas.setPointerCapture(e.pointerId);pointer('down',locate(e));
    }
  };
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))pointer('move',locate(e));};
  canvas.onpointerup=e=>{if(e.isPrimary)pointer('up',locate(e));};
  canvas.onpointercancel=endGesture;
  canvas.onblur=()=>{endGesture();cursor=null;dirty=true;};
  canvas.onwheel=e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    if(scene.wheel){scene.wheel(Math.sign(e.deltaY)*Math.min(120,Math.abs(e.deltaY)*(e.deltaMode?30:1)));update();}
    else set(scene.v-Math.sign(e.deltaY)*hall.tune[3]);
  };
  function aim(key,slow){
    if(!cursor)cursor={x:view.x,y:view.y};
    const step=slow?2:view.r/12;
    const {x,y}=cursor;
    cursor.x=Math.max(0,Math.min(view.w,x+step*((key==='arrowright')-(key==='arrowleft'))));
    cursor.y=Math.max(0,Math.min(view.h,y+step*((key==='arrowdown')-(key==='arrowup'))));
    if(key==='d')pointer(drag?'up':'down',cursor);
    else if(key==='enter'){if(!drag)pointer('down',cursor);pointer('up',cursor);}
    else if(drag)pointer('move',cursor);
    dirty=true;
  }
  document.addEventListener('keydown',e=>{
    if(modal.open||e.ctrlKey||e.metaKey||e.altKey)return;
    const k=e.key.toLowerCase();
    if(e.target===canvas&&(k.startsWith('arrow')||k==='enter'||k==='d')){
      e.preventDefault();if(!e.repeat||k.startsWith('arrow'))aim(k,e.shiftKey);return;
    }
    if(e.target===slider&&k.startsWith('arrow'))return;
    if(k===' '&&e.target.closest('button,a'))return;
    if(k==='escape'&&document.body.classList.contains('immersive'))focusMode(false);
    const id=({' ':'run','.':'step',r:'restart',f:'focus',m:'atlas',arrowleft:'previous',arrowright:'next'})[k];
    if(id){e.preventDefault();if(!e.repeat||k==='.')$(id).click();}
    if(k==='a'||k==='l'){scene.beat?.(k==='a'?0:1);update();}
  });
  $('focus').onclick=()=>focusMode(!document.body.classList.contains('immersive'));
  $('exit').onclick=()=>focusMode(false);
  $('restart').onclick=()=>visit(index,true);
  $('previous').onclick=()=>go(relative(-1));$('next').onclick=()=>go(relative(1));
  $('run').onclick=()=>setPlaying(!playing);
  $('step').onclick=()=>{setPlaying(false);advance(scene.step||.1);};
  $('action').onclick=()=>{scene.action();update();};
  $('swap').onclick=()=>{swapped=!swapped;pair();};
  $('finish').onclick=()=>{paired=false;pair();$('duo').focus();};
  slider.oninput=()=>set(slider.value);
  M.bindPanels({go,stored,route,pair:()=>{paired=!paired;swapped=false;pair();},
    state:()=>({hall,index,scene,view,paired})});
  reduced.onchange=()=>{if(reduced.matches)setPlaying(false);};
  window.addEventListener('hashchange',fromURL);
  new ResizeObserver(resize).observe(canvas);
  resize();fromURL();setPlaying(playing);requestAnimationFrame(tick);
})(window.MV);
