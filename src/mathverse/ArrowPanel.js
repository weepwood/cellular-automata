/** 带箭走一圈。使用展馆的动画时钟，关闭后保留原来的城市和漫游位置。 */
(function(M){
  'use strict';
  const T=M.transport,$=key=>document.getElementById('arrow-'+key);
  const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,Math.round(v*10)/10));
  const coords=p=>'('+p.map(x=>Number(x.toFixed(4))).join(', ')+')';
  function breakdown(path,pose,letter){
    const audit=T.contributions(path,pose),{rows,total,error,closed}=audit;
    const angle=a=>T.angleText(a,true);
    const terms=rows.map((r,i)=>i?(r.delta<0?' − ':' + ')+T.angleText(Math.abs(r.delta)):angle(r.delta));
    let formula=(terms.length>1?terms.join('')+' ≈ '+angle(total):terms.length?'首段贡献 '+terms[0]:'尚未出发，累计转角为 0°')+
      '\n与箭头读数相差 '+error.toExponential(2)+' 弧度';
    let note='切线从正 x 轴开始量，逆时针为正。只累计沿边的方向变化，过顶点不加角。';
    if(closed){
      if(audit.defect===null)formula+='\n原路折返，两段相消，不定义角亏。';
      else {
        const angles=audit.angles.map(a=>T.angleText(a)).join(' + ');
        formula+='\n角亏 = '+(audit.angles.length-2)*180+'° − ('+angles+') ≈ '+T.angleText(audit.defect);
        note+='闭路转角的绝对值与角亏相差 '+audit.closureError.toExponential(2)+' 弧度。';
      }
    }else note+='闭合后再核对终点。';
    const ok=error<1e-10&&(!closed||audit.closureError<1e-10);
    return {
      ok,status:(closed?'闭路':'已走部分')+' · '+angle(total)+(ok?'':' · 转角有差异'),formula,
      note:note+'按未舍入弧度核算，显示到 0.01°。',
      columns:['路段','起始切线','到达切线','贡献'],length:rows.length,
      empty:'还在 A 点。拖动时间轴或点「下一顶点」查看沿边的贡献。',
      item(i){
        const r=rows[i],from=letter(i),to=r.partial?'当前':letter((i+1)%path.points.length);
        return {cells:[from+' → '+to,angle(r.start),angle(r.end),angle(r.delta)],
          explain:from+' '+coords(r.a)+' → '+to+' '+coords(r.b)+'。切线从 '+angle(r.start)+' 转至 '+angle(r.end)+
            '，沿边贡献 '+angle(r.delta)+'，累计 '+angle(r.total)+'。'};
      }
    };
  }
  M.arrowPanel=function(reduced,embedded){
    const dialog=$('window'),canvas=$('map');
    const readout=window.CA.mountReadout('arrow',pause);
    let lastPath,lastTime;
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
      const side=pose.angle>0?'逆时针':'顺时针';
      text('result',!done?'逆时针为正，顺时针为负。':Math.abs(pose.angle)<1e-10?
        '回到 A，箭头方向与出发时相同。':'回到 A，'+side+'转 '+T.angleText(Math.abs(pose.angle))+'。');
      if(path!==lastPath||t!==lastTime){
        lastPath=path;lastTime=t;
        readout.update('arrow','逐段转角 · '+percent,pose,()=>breakdown(path,pose,letter));
      }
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
      if(window.OCKeys.blocked(e)||readout.escape(e))return;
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
