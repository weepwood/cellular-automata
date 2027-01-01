/** 带箭走一圈。使用展馆的动画时钟，关闭后保留原来的城市和漫游位置。 */
(function(M){
  'use strict';
  const T=M.transport,$=key=>document.getElementById('arrow-'+key);
  const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,Math.round(v*10)/10));
  M.arrowPanel=function(reduced,embedded){
    const dialog=$('window'),canvas=$('map');
    let guided=false;
    let config=T.preset(),path=T.make(config),t=0,running=false,scale=1,drag=null;
    const letter=i=>String.fromCharCode(65+(config.reverse&&i?path.points.length-i:i));
    function draw(){
      if(!dialog.open)return;
      const pose=path.at(t),n=path.points.length,done=t===1;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w&&h){
        const d=Math.min(window.devicePixelRatio||1,2),pw=Math.round(w*d),ph=Math.round(h*d);
        if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
        const g=canvas.getContext('2d');
        g.setTransform(pw/w,0,0,ph/h,0,0);
        scale=M.drawTransport(g,w,h,path,pose,config);
      }
      const route=path.points.map((_,i)=>letter(i)).concat('A').join(' → ');
      const next=letter((pose.index+1)%n);
      const leg=done?'回到 A':pose.f===1?'到达 '+next:letter(pose.index)+' → '+next;
      const value=T.angleText(pose.angle,true);
      const percent=(done?100:Math.floor(t*100))+'%';
      text('route',route);text('leg',leg);text('progress',percent);
      text('angle',value);text('state',done?'闭路转角':'当前偏转');
      const side=path.turn>0?'逆时针':'顺时针';
      text('result',!done?'逆时针为正，顺时针为负。':Math.abs(path.turn)<1e-10?
        '回到 A，箭头方向与出发时相同。':'回到 A，'+side+'转 '+T.angleText(Math.abs(path.turn))+'。');
      text('run',running?'暂停':reduced.matches?'到终点':done?'重走一圈':t?'继续':'播放');
      const focused=document.activeElement;
      $('run').disabled=reduced.matches&&done;
      $('step').disabled=$('finish').disabled=done;
      $('time').value=Math.round(t*1000);
      $('time').setAttribute('aria-valuetext',leg+'，'+percent+'，偏转 '+value);
      if(focused?.disabled&&[$('step'),$('finish'),$('run')].includes(focused))$('time').focus();
      canvas.setAttribute('aria-label',(config.flat?'欧氏':'双曲')+'路径 '+route+'，'+leg+'，偏转 '+value);
      if(guided&&done){
        guided=false;
        window.parent.postMessage('mv:closed-loop','*');
      }
    }
    function change(patch,position=t){
      running=false;t=position;
      config={...config,...patch};path=T.make(config);
      const back=config.shape==='back';
      text('sum',back?'—':T.angleText(path.sum));
      text('defect',back?'—':T.angleText(path.defect));
      text('area',path.area.toFixed(4));
      const rule=back?'原路折返不围成多边形，两段的转角相消。':
        '角亏 = '+(path.points.length-2)*180+'° − 内角和。'+(config.flat?'欧氏平面的曲率为 0，闭路转角为 0。':
          '曲率为 −1，角亏换成弧度等于面积，也等于闭路转角的绝对值。');
      text('formula',rule);
      for(const id of ['size','height']){
        $(id).value=config[id];
        text(id+'-value',config[id].toFixed(1));
      }
      for(const id of ['triangle','square','back'])$(id).setAttribute('aria-pressed',String(config.shape===id));
      $('flat').setAttribute('aria-pressed',String(config.flat));
      $('hyperbolic').setAttribute('aria-pressed',String(!config.flat));
      $('reverse').setAttribute('aria-pressed',String(config.reverse));
      $('reverse').disabled=back;
      draw();
    }
    function seek(position){
      running=false;t=position;draw();
    }
    function pause(){
      drag=null;
      if(running)seek(t);
    }
    function close(){
      pause();
      if(!dialog.open)return;
      dialog.close();
      if(document.activeElement===document.body)$('launch').focus();
    }
    function open(key,fromRoute=guided){
      if(!dialog.open)dialog.showModal();
      dialog.scrollTop=0;
      guided=embedded&&fromRoute;
      // 挑战复现固定停在闭路终点；普通重进保留上次调整。
      if(guided)change(T.preset(),0);
      else if(key)change(T.preset(key),1);
      else change({});
      canvas.focus({preventScroll:true});
    }
    function tick(dt){
      if(!running||!dialog.open)return;
      t=Math.min(1,t+dt/6);
      if(t===1)running=false;
      draw();
    }
    $('launch').onclick=()=>open();
    $('close').onclick=close;
    dialog.oncancel=e=>{e.preventDefault();close();};
    dialog.onclose=()=>{
      pause();
      if(!embedded&&location.hash==='#arrow')location.hash='city';
    };
    $('run').onclick=()=>{
      if(reduced.matches){seek(1);return;}
      if(t===1)t=0;
      running=!running;draw();
    };
    $('step').onclick=()=>seek(path.edges.find(e=>e.stop>t+1e-10)?.stop??1);
    $('time').oninput=()=>seek(Number($('time').value)/1000);
    $('finish').onclick=()=>seek(1);
    $('reset').onclick=()=>seek(0);
    $('default').onclick=()=>change(T.preset(),0);
    for(const key of ['size','height'])$(key).oninput=()=>change({[key]:Number($(key).value)});
    for(const shape of ['triangle','square','back'])$(shape).onclick=()=>change({shape,reverse:false});
    $('flat').onclick=()=>change({flat:true});
    $('hyperbolic').onclick=()=>change({flat:false});
    $('reverse').onclick=()=>change({reverse:!config.reverse});
    const {maxX,minHeight,maxHeight}=T.bounds;
    const move=(x,height)=>change({x:clamp(x,-maxX,maxX),height:clamp(height,minHeight,maxHeight)});
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      pause();canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,u:e.clientX,v:e.clientY,scale,x:config.x,h:config.height};
    };
    canvas.onpointermove=e=>{
      if(drag&&drag.id===e.pointerId)move(drag.x+(e.clientX-drag.u)/drag.scale,drag.h-(e.clientY-drag.v)/drag.scale);
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
      if(drag?.id===e.pointerId)drag=null;
    };
    dialog.onkeydown=e=>{
      if(window.OCKeys.blocked(e))return;
      const k=e.key;
      if(k==='Escape'){e.preventDefault();close();return;}
      if(window.OCKeys.editing(e.target))return;
      if(e.target===canvas&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k)){
        e.preventDefault();
        move(config.x+.1*((k==='ArrowRight')-(k==='ArrowLeft')),config.height+.1*((k==='ArrowUp')-(k==='ArrowDown')));
      }else if(k==='.'||k===' '&&!e.target.closest('button,a')){
        e.preventDefault();
        if(!e.repeat)$(k==='.'?'step':'run').click();
      }
    };
    if(embedded)$('challenge').onclick=e=>{
      e.preventDefault();close();window.parent.postMessage('mv:arrow-challenge','*');
    };
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
    window.addEventListener('pagehide',pause);
    new ResizeObserver(draw).observe(canvas);
    return {open,close,draw,pause,tick,leaveRoute(){guided=false;},get active(){return dialog.open;}};
  };
})(window.MV);
