(function(CA){
  'use strict';
  const $=id=>document.getElementById(id);
  const order=['snow','dla','rd','fish','birds','eca','map'];
  function dock(){
    const bar=$('lab-name').parentElement;
    const desktop=window.matchMedia('(min-width: 980px) and (min-height: 615px)');
    function place(){
      if(desktop.matches)document.body.prepend(bar);
      else $('lab').prepend(bar);
      bar.classList.toggle('studio',desktop.matches);
    }
    const wide=window.matchMedia('(min-width: 1320px) and (min-height: 615px)');
    function hint(){
      const label=$('lab-hint');
      if(wide.matches)$('lab-question').after(label);
      else $('lab-context').prepend(label);
    }
    hint();wide.addEventListener('change',hint);
    place();
    desktop.addEventListener('change',place);
  }
  function mount(lab){
    $('lab-home').setAttribute('aria-pressed','true');
    $('lab-list').onclick=()=>lab.dialog('catalog');
  }
  function catalog(lab){
    const list=$('lab-catalog');
    list.replaceChildren();
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const id of ['grid',...order]){
      const spec=CA.models.get(id);
      const b=document.createElement('button'),canvas=document.createElement('canvas'),label=document.createElement('span');
      b.append(canvas,label);list.append(b);
      b.dataset.model=id;
      b.onclick=()=>{lab.close();if(spec)lab.open(id);else if(lab.active)lab.leave();};
      label.textContent=spec?spec.name+'　'+spec.title:'元胞棋盘　二维生命、三维元胞与规则对照';
      canvas.setAttribute('aria-hidden','true');
      if(!spec){
        const box=CA.plots.surface(canvas);
        if(!box)continue;
        const {g,w,h}=box,grid=lab.app.automaton.grid;
        const d=Math.min(w/grid.width,h/grid.height);
        g.fillStyle='#7ce7c2';
        for(let y=0;y<grid.height;y++)for(let x=0;x<grid.width;x++)if(grid.get(x,y))
          g.fillRect((w-grid.width*d)/2+x*d,(h-grid.height*d)/2+y*d,d,d);
        continue;
      }
      let study=null;
      const draw=()=>spec.field?CA.fieldSurface.draw(canvas,study,1,{zoom:1,x:0,y:0,layer:0}):
        spec.group?CA.flockScene.draw(canvas,study,0):CA.plots.draw(canvas,study,1);
      const initial=()=>{
        if(lab.modal!=='catalog'||!b.isConnected||study)return;
        study=new CA.Study(id);
        const init=()=>{
          if(lab.modal!=='catalog'||!b.isConnected||b.matches(':hover,:focus')&&!reduced)return;
          if(!study.seek(spec.demo??120,5))requestAnimationFrame(init);
          draw();
        };
        init();
      };
      requestAnimationFrame(initial);
      const preview=()=>{
        if(reduced)return;
        initial();
        cancelAnimationFrame(lab.previewFrame);
        let t=0,last=0;
        const move=ts=>{
          if(lab.modal!=='catalog'||!b.isConnected||!b.matches(':hover,:focus'))return;
          if(ts-last>=45){last=ts;study.seek(t++);draw();}
          if(t<=(spec.demo??120))lab.previewFrame=requestAnimationFrame(move);
        };
        lab.previewFrame=requestAnimationFrame(move);
      };
      b.onfocus=b.onpointerenter=preview;
    }
  }
  CA.studio={order,mount,catalog,dock};
})(window.CA=window.CA||{});
