(function(M){
  'use strict';
  const $=id=>document.getElementById(id),canvas=$('stage'),slider=$('range');
  const embedded=window.parent!==window&&window.name==='mathverse';
  let guidedEntry='';
  const {halls,themes}=M,modal=document.querySelector('dialog'),title=document.querySelector('h1');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const arrows=M.arrowPanel(reduced,embedded);
  const stored=new Map(),number=i=>String(i+1).padStart(2,'0');
  let view,index=-1,hall,scene,playing=!reduced.matches,dirty=true,work=null,suspended=false;
  const route=M.route(new URLSearchParams(location.search).get('route'));
  function relative(step){
    const n=route.indexOf(index);
    if(n>=0)return route[(n+step+route.length)%route.length];
    return (index+step+halls.length)%halls.length;
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,1.75);
    if(!w||!h)return;
    canvas.width=w*d;canvas.height=h*d;view=M.frame(canvas,w,h);dirty=true;
  }
  function setPlaying(value){
    playing=value;dirty=true;
    $('run').textContent=playing?'暂停':'播放';
    M.icon($('run'),playing?'pause':'play');
  }
  const keys=new Set();
  modal.addEventListener('close',()=>keys.clear());
  const moving=()=>!!scene?.walk;
  const controls=()=>moving()&&scene.roam?scene.roam:scene;
  const maze=()=>moving()&&hall.key==='maze';
  const classic=new Map(),modes=new Set();
  const dual=key=>key==='city'||key==='maze';
  function endless(h){
    const city=h.key==='city';
    return {...h,tune:['可见范围',2,6,1,city?5:3,' 级'],
      question:city?'朝一个方向走，能到达圆盘边缘吗？':'穿过金色星门，向下一层探索。',
      hint:city?'点塔基跃迁 · V 返回街面':'点相邻站移动 · 金色门指向更深一层',
      formula:'ds² = (dx² + dy²) / y²',
      story:'双曲上半平面分成一排排街区。高度每翻倍，街区的宽度也翻倍。移动时把脚下搬到圆盘中心，逐步生成周围的街道。读数是高度层和该层街区的编号。街面按双曲距离和方向展开，塔高和桥宽是装饰。',
      try:city?'沿街前进，观察小地图边缘展开成新的塔楼。可见范围只改变远景。回到原点会重新记录足迹。':'沿金色门深入。每站的 01 通往上一层，02 和 03 通往下层，04 横跨两侧。退回一站能沿原路返回。'};
  }
  let directionKey='';
  function directions(){
    const bar=$('directions');
    bar.hidden=!maze();
    if(!maze()){directionKey='';return;}
    const r=scene.roam;
    const id=[scene.label,scene.at,scene.v,r.facing,r.edge?.id].join();
    if(id===directionKey)return;
    directionKey=id;
    bar.replaceChildren();
    if(scene.infinite)M.add('span',r.edge?'通道中':'星门','',bar);
    else if(scene.at===12+scene.v)M.add('span','已抵达出口 '+scene.v,'',bar);
    else M.add('span',r.edge?'通道中':'相邻门','',bar);
    for(const j of r.choices){
      const button=M.add('button',(j===(scene.goal??12+scene.v)?'◆ ':j===(scene.back??-1)||j<scene.at?'↩ ':'')+String(j).padStart(2,'0'),'',bar);
      button.disabled=!!r.edge&&r.edge.id!==j;
      button.setAttribute('aria-pressed',j===r.facing);
      button.title='穿过 '+j+' 号门';
      button.onclick=()=>through(j);
    }
  }
  function through(id){
    if(!maze())return;
    scene.roam.through(id,reduced.matches);dirty=true;
  }
  function perspective(){
    document.body.classList.toggle('walking',moving());
    $('walkbar').hidden=!M.worlds.includes(hall.key);
    $('through').hidden=!maze();
    $('face').hidden=!moving();
    $('perspective').textContent=moving()?(scene.course?'路线全图':'俯瞰全景'):hall.key==='loop'?'进入回廊':'第一人称';
    for(const b of document.querySelectorAll('[data-world]'))b.setAttribute('aria-pressed',b.dataset.world===hall.key);
    const hint=moving()?
      (maze()?'W / S 沿桥 · 点击门或按 E · 拖动环视':'WASD 行走 · 拖动环视 · V 俯瞰 · F 沉浸'):
      scene.course?'金线为原路线 · 薄荷色为足迹 · V 回到森林':hall.key==='loop'?'左右拖动绕行 · V 切回第一人称':hall.hint;
    const gesture=$('gesture');
    gesture.replaceChildren();
    for(const fragment of hint.split(/(WASD|W \/ S|\b[EFV]\b)/g)){
      if(/^(WASD|W \/ S|[EFV])$/.test(fragment))M.add('kbd',fragment,'',gesture);
      else gesture.append(fragment);
    }
    directions();
    keys.clear();cursor=null;dirty=true;
  }
  function update(){
    slider.value=scene.v;
    if(hall.key==='loop')$('mb-launch').hash='mobius/'+scene.v;
    slider.style.setProperty('--fill',100*(slider.valueAsNumber-slider.min)/(slider.max-slider.min)+'%');
    document.querySelector('output').value=Number(scene.v).toFixed(hall.tune[3]<1?1:0)+hall.tune[5];
    dirty=true;
  }
  function set(v){
    slider.value=v;
    scene.v=Number(slider.value);scene.adjust?.();scene.roam?.constrain();update();
  }
  function visit(i,reset=false,draft=null){
    endGesture();
    if(guidedEntry&&(draft||halls[i].key!=='city')){
      guidedEntry='';arrows.leaveRoute();
      window.parent.postMessage('mv:leave-city','*');
    }
    if(work&&!draft)M.flush?.();
    work=draft;index=i;hall=work?.hall||halls[i];
    if(!work){
      if(dual(hall.key)&&!modes.has(i))hall=endless(hall);
      if(reset||!stored.has(i))stored.set(i,dual(hall.key)&&!modes.has(i)?M.infinite(hall.key==='city'):M.create(hall));
    }
    scene=work?.scene||stored.get(i);
    $('arrow-launch').hidden=!!work||hall.key!=='city';
    $('mb-launch').hidden=!!work||hall.key!=='loop';
    $('net-launch').hidden=!!work||hall.key!=='post';
    $('ls-launch').hidden=!!work||hall.key!=='forest';
    $('space').hidden=!dual(hall.key);
    $('space').textContent=scene.infinite?'切至经典版':'进入无限版';
    directionKey='';
    document.title=hall.name+' · Mathverse 数学宇宙博物馆';
    title.textContent=hall.name;
    const stop=route.indexOf(i);
    $('number').textContent=stop>=0?'路线 '+number(stop)+' / '+route.length:number(i)+' / '+halls.length;
    const single=!work&&stop>=0&&route.length===1;
    $('previous').disabled=$('next').disabled=single;
    const nextLabel=single?'单馆路线':stop>=0&&stop===route.length-1?'回到首馆':'下一馆';
    $('next').querySelector('span').textContent=nextLabel;
    $('theme').textContent=themes[hall.theme];
    $('formula').textContent=hall.formula;$('gesture').textContent=hall.hint;
    $('question').textContent=hall.question;$('action').textContent=hall.action;
    if(!embedded)$('lab').hash=hall.lab;
    $('next').querySelector('strong').textContent=halls[relative(1)].name;
    const [name,min,max,step]=hall.tune;
    Object.assign(slider,{min,max,step});
    document.querySelector('label').textContent=name;
    $('lab').title=embedded?'回到暂停的实验台':'打开秩序与混沌 · '+({mobius:'拓扑纸带',snow:'雪晶生长',grid:'元胞棋盘',fire:'萤火同步',traffic:'环路堵车',flow:'流场粒子',pendulum:'双摆',lorenz:'洛伦兹吸引子'})[hall.lab];
    canvas.setAttribute('aria-label',hall.name+'互动区。'+hall.question);
    document.body.classList.toggle('creating',!!work);
    $('workbar').hidden=!work;$('capture').hidden=hall.key!=='pendulum';
    $('journey').setAttribute('aria-pressed',!!work);
    $('trace').hidden=!!work||!(scene.trail||scene.ink);
    $('trace').lastChild.textContent=scene.ink?({cube:'连起 16 个顶点',post:'取用邮路'}[hall.key]||'取用画稿'):'沿途取线';
    if(work){
      $('workstage').textContent=work.label;
      $('next').querySelector('span').textContent=work.step;
      $('next').querySelector('strong').textContent=work.next;
      $('number').textContent=work.step==='尾声'?'创作尾声':'创作 '+work.step;$('theme').textContent='一条线的旅行';
    }
    $('previous').title=work?'返回上一步':'上一馆 (←)';
    $('next').setAttribute('aria-label',work?work.next:single?nextLabel:nextLabel+' · '+halls[relative(1)].name);
    $('previous').setAttribute('aria-label',$('previous').title);
    $('restart').title=work?'重置当前创作步骤':'重置本馆 (R)';
    perspective();update();
  }
  function go(i){
    if(modal.open)modal.close();
    if(!embedded&&location.hash!=='#'+halls[i].key)location.hash=halls[i].key;
    if(work||i!==index)visit(i);
  }
  function fromURL(){
    const arrow=location.hash==='#arrow';
    const match=halls.findIndex(s=>arrow?s.key==='city':'#'+s.key===location.hash);
    const i=match<0?(route[0]??0):match;
    if(!arrow&&arrows.active)arrows.close();
    if(i!==index||arrow&&work){modal.close();visit(i);}
    if(arrow){modal.close();keys.clear();arrows.open();}
  }
  function advance(dt){
    if(work&&scene.generation>=M.Artwork.limit){setPlaying(false);return;}
    scene.t+=dt;scene.advance?.(dt);dirty=true;
    if(work&&(scene.generation>=M.Artwork.limit||scene.finished))setPlaying(false);
  }
  function tick(time){
    const active=!modal.open&&!arrows.active&&!document.hidden&&!suspended;
    const running=playing&&active;
    // An iframe can resume after the browser has already timestamped this frame.
    const dt=Math.max(0,Math.min(.08,(time-last)/1000));
    last=Math.max(last,time);
    if(arrows.active&&!suspended&&!document.hidden)arrows.tick(dt);
    if(active&&moving()&&keys.size){controls().travel(dt,keys);dirty=true;}
    if(active&&moving()&&scene.roam?.flying){scene.roam.tick(dt);dirty=true;}
    if(running)advance(dt);
    paint(running);
    requestAnimationFrame(tick);
  }
  function paint(running){
    if(dirty&&view){
      scene.motion=running&&!reduced.matches;
      if(moving())scene.record?.();
      directions();
      const reading=M.draw(scene,view);
      if($('measure').textContent!==reading)$('measure').textContent=reading;
      if(cursor&&document.activeElement===canvas){
        const {x,y}=cursor,c=view.c;
        M.circle(c,x,y,9,null,drag?M.gold:M.mint,2);
        M.line(c,[[x-5,y],[x+5,y]],'white');M.line(c,[[x,y-5],[x,y+5]],'white');
      }
      if(work)M.flush?.(false);
      dirty=false;
    }
  }
  function focusMode(active){
    document.body.classList.toggle('immersive',active);
    $('focus').setAttribute('aria-pressed',active);
    (active?canvas:$('focus')).focus();
  }
  let drag=null,cursor=null,last=performance.now();
  function pointer(kind,{x,y}){
    if(kind==='down'){drag={x,y};if(scene.course&&moving())setPlaying(false);}
    if(!drag)return;
    const r=view.r;
    controls().pointer?.(kind,{x:(x-view.x)/r,y:(y-view.y)/r,dx:(x-drag.x)/r,dy:(y-drag.y)/r});
    if(kind==='up')drag=null;
    update();
  }
  function endGesture(){
    if(!drag)return;
    if(moving())drag=null;
    else pointer('up',cursor||drag);
  }
  function locate(e){return {x:e.offsetX,y:e.offsetY};}
  canvas.onpointerdown=e=>{
    if(e.isPrimary&&e.button===0){
      cursor=null;canvas.setPointerCapture(e.pointerId);pointer('down',locate(e));
    }
  };
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))pointer('move',locate(e));};
  canvas.onpointerup=e=>{if(e.isPrimary)pointer('up',locate(e));};
  canvas.onpointercancel=()=>{if(moving())drag=null;else endGesture();};
  canvas.onblur=()=>{endGesture();cursor=null;dirty=true;};
  canvas.onwheel=e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    if(moving()&&(!scene.roam||scene.course))setPlaying(false);
    if(controls().wheel){controls().wheel(Math.sign(e.deltaY)*Math.min(120,Math.abs(e.deltaY)*(e.deltaMode?30:1)));update();}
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
    if(modal.open||arrows.active||window.OCKeys.blocked(e))return;
    const k=e.key.toLowerCase();
    if(k!=='escape'&&window.OCKeys.editing(e.target))return;
    if(k==='e'&&maze()){if(!e.repeat)through();return;}
    if(k==='v'&&M.worlds.includes(hall.key)){if(!e.repeat)$('perspective').click();return;}
    if(moving()&&['w','s','a','d','shift','arrowleft','arrowright','arrowup','arrowdown'].includes(k)){
      if(k!=='shift')e.preventDefault();
      if((!scene.roam&&(k==='w'||k==='s'))||scene.course)setPlaying(false);
      if(maze()&&!e.repeat&&['w','s','a','d'].includes(k))scene.roam.stopped=false;
      if(!keys.has(k)&&k!=='shift')controls().travel(.035,new Set([k]));
      keys.add(k);dirty=true;return;
    }
    if(e.target===canvas&&(k.startsWith('arrow')||k==='enter'||k==='d')){
      e.preventDefault();if(!e.repeat||k.startsWith('arrow'))aim(k,e.shiftKey);return;
    }
    if(k===' '&&e.target.closest('button,a'))return;
    if(k==='escape'){
      e.preventDefault();
      if(document.body.classList.contains('immersive'))focusMode(false);
      else if(embedded)$('lab').click();
      return;
    }
    const id=({' ':'run','.':'step',r:'restart',f:'focus',m:'atlas',arrowleft:'previous',arrowright:'next'})[k];
    if(id){e.preventDefault();if(!e.repeat||k==='.')$(id).click();}

  });
  $('focus').onclick=()=>focusMode(!document.body.classList.contains('immersive'));
  $('exit').onclick=()=>focusMode(false);
  document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur',()=>keys.clear());
  document.addEventListener('visibilitychange',()=>keys.clear());
  for(const b of document.querySelectorAll('[data-world]'))b.onclick=()=>{
    go(halls.findIndex(h=>h.key===b.dataset.world));scene.walk=true;if(scene.graph)scene.locate(scene.roam.p);perspective();
  };
  $('face').onclick=()=>{controls().face();update();};
  $('through').onclick=()=>through();
  $('perspective').onclick=()=>{
    endGesture();scene.roam?.cancel();scene.walk=!scene.walk;if(scene.walk&&scene.graph)scene.locate(scene.roam.p);perspective();
    if(guidedEntry==='city'&&!scene.walk){
      window.parent.postMessage('mv:city-map','*');
    }
  };
  $('space').onclick=()=>{
    const other=classic.get(index);
    classic.set(index,scene);stored.delete(index);
    if(other)stored.set(index,other);
    if(scene.infinite)modes.add(index);else modes.delete(index);
    visit(index);
  };
  $('restart').onclick=()=>work?work.reset():visit(index,true);
  $('previous').onclick=()=>work?work.back():go(relative(-1));$('next').onclick=()=>work?work.forward():go(relative(1));
  $('run').onclick=()=>{if(!playing&&scene.finished)scene.action();setPlaying(!playing);};
  $('step').onclick=()=>{setPlaying(false);advance(scene.step||.1);};
  $('action').onclick=()=>{
    if(hall.key==='loop'||(work&&hall.key==='garden')||scene.course)setPlaying(false);
    scene.action();update();
  };
  slider.oninput=()=>{set(slider.value);if(work)M.flush();};
  const state=()=>({hall,index,scene,view,work,playing});
  M.bindPanels({go,route,state});
  M.bindJourney({go,visit,state,stored,setPlaying,
    handoff:embedded?settings=>window.parent.postMessage({type:'mv:pendulum',...settings},'*'):null});
  if(embedded){
    const parent=window.parent;
    document.body.classList.add('embedded');
    $('home').hidden=false;
    $('home').onclick=()=>{M.flush();parent.postMessage('mv:home','*');};
    $('mb-launch').onclick=e=>{e.preventDefault();M.flush();parent.postMessage({type:'mv:mobius',n:scene.v},'*');};
    $('net-launch').onclick=e=>{e.preventDefault();M.flush();parent.postMessage('mv:network','*');};
    $('ls-launch').onclick=e=>{e.preventDefault();M.flush();parent.postMessage('mv:l-system','*');};
    $('atlas').textContent='数学宇宙';$('atlas').title='展馆导览 (M)';
    document.querySelector('.brand div').innerHTML='秩序与混沌<small>ORDER &amp; CHAOS</small>';
    document.addEventListener('keydown',e=>{
      if(e.key==='/'&&!modal.open&&!arrows.active&&!e.repeat&&!window.OCKeys.blocked(e)&&!window.OCKeys.editing(e.target)){
        e.preventDefault();M.flush();parent.postMessage('mv:search','*');
      }
    });
    $('lab').textContent='返回实验台';$('lab').removeAttribute('target');$('lab').href='#';
    $('lab').onclick=e=>{e.preventDefault();parent.postMessage('mv:exit','*');};
    window.addEventListener('message',e=>{
      if(e.source!==parent)return;
      if(e.data==='mv:pause'||e.data==='mv:suspend'){
        if(e.data==='mv:pause'){guidedEntry='';arrows.leaveRoute();}
        arrows.pause();M.flush?.();suspended=true;keys.clear();endGesture();
      }
      if(e.data?.type==='mv:lab')M.receiveTrace(e.data.trace);
      if(e.data==='mv:atlas'){arrows.close();$('atlas').click();}
      if(e.data?.type==='mv:open'){
        const key=e.data.key,i=halls.findIndex(h=>h.key===key);
        guidedEntry=e.data.guided===true?key:'';
        if(key!=='arrow'){arrows.leaveRoute();if(arrows.active)arrows.close();}
        if(key==='arrow'){
          if(document.body.classList.contains('immersive'))focusMode(false);
          go(halls.findIndex(h=>h.key==='city'));
          keys.clear();arrows.open(e.data.variant,e.data.guided===true);
        }else if(key==='journey'||key==='resume'){
          if(document.body.classList.contains('immersive'))focusMode(false);
          $('journey').click();
          if(key==='resume')$('resume-work')?.click();
        }
        else if(i>=0){
          if(document.body.classList.contains('immersive'))focusMode(false);
          go(i);
          if(M.worlds.includes(key)&&!scene.walk)$('perspective').click();
          // 重进已隐藏的 iframe 后，先交接焦点并同步首帧，不等下一次动画调度。
          canvas.focus({preventScroll:true});
          paint(false);
        }
      }
      if(e.data==='mv:resume'){
        suspended=false;last=performance.now();resize();
        if(!modal.open&&!arrows.active)canvas.focus({preventScroll:true});
      }
    });
    parent.postMessage('mv:ready','*');
  }
  reduced.onchange=()=>{if(reduced.matches){setPlaying(false);arrows.pause();}arrows.draw();};
  window.addEventListener('hashchange',fromURL);
  new ResizeObserver(resize).observe(canvas);
  resize();fromURL();setPlaying(playing);requestAnimationFrame(tick);
})(window.MV);
