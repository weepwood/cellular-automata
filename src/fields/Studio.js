(function(CA){
  'use strict';
  const $=id=>document.getElementById(id);
  const order=['eca','map','snow','dla','rd','sand','fish','birds','fire','traffic','particles','lorenz','pendulum','flow','magnet'];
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
    const paths=$('lab-paths');
    paths.replaceChildren();
    for(const [name,ids] of [
      ['全部',['grid',...order]],
      ['群体协作',['fish','birds','fire','traffic','particles']],
      ['晶体与生长',['snow','dla','sand']],
      ['图案形成',['grid','eca','rd','particles']],
      ['秩序与突变',['eca','map','sand','traffic']],
      ['混沌动力学',['lorenz','pendulum','flow','magnet']]
    ]){
      const button=document.createElement('button');
      button.textContent=name;
      button.onclick=()=>{
        for(const b of paths.children)b.setAttribute('aria-pressed',String(b===button));
        cards(lab,ids);
      };
      paths.append(button);
    }
    paths.firstElementChild.click();
  }
  function cards(lab,ids){
    const list=$('lab-catalog');
    list.replaceChildren();
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const id of ids){
      const spec=CA.models.get(id);
      const b=document.createElement('button'),canvas=document.createElement('canvas'),label=document.createElement('span');
      b.append(canvas,label);list.append(b);
      b.dataset.model=id;
      b.onclick=()=>{lab.close();if(spec)lab.open(id);else if(lab.active)lab.leave();};
      const title=document.createElement('strong');
      title.textContent=spec?spec.name:'元胞棋盘';
      label.append(title,spec?spec.title:'二维生命、三维元胞与规则对照');
      canvas.setAttribute('aria-hidden','true');
      if(!spec){
        const box=CA.plots.surface(canvas);
        if(!box)continue;
        const {g,w,h}=box,grid=lab.app.automaton.grid;
        const d=Math.min(w/grid.width,h/grid.height);
        g.fillStyle='#7ce7c2';
        // 缩略图按屏幕像素合并，避免大盘为同一点重复提交数百万个绘制命令。
        const seen=d<1?new Uint8Array(w*h):null;
        for(let y=0;y<grid.height;y++)for(let x=0;x<grid.width;x++)if(grid.get(x,y)){
          const u=(w-grid.width*d)/2+x*d,v=(h-grid.height*d)/2+y*d;
          if(!seen){g.fillRect(u,v,d,d);continue;}
          const i=Math.floor(v)*w+Math.floor(u);
          if(!seen[i])g.fillRect(Math.floor(u),Math.floor(v),1,1);
          seen[i]=1;
        }
        continue;
      }
      const study=new CA.Study(id);
      const draw=()=>spec.field?CA.fieldSurface.draw(canvas,study,1,{zoom:1,x:0,y:0,layer:0}):
        spec.group?CA.flockScene.draw(canvas,study,0):CA.plots.draw(canvas,study,1);
      let frame;
      const finish=()=>{
        cancelAnimationFrame(frame);
        if(lab.modal!=='catalog'||!b.isConnected)return;
        if(!study.seek(spec.demo??120,5))frame=requestAnimationFrame(finish);
        draw();
      };
      frame=requestAnimationFrame(finish);
      const preview=()=>{
        if(reduced)return;
        cancelAnimationFrame(frame);
        let t=0,last=0;
        const move=ts=>{
          if(lab.modal!=='catalog'||!b.isConnected||!b.matches(':hover,:focus'))return;
          if(ts-last>=45){last=ts;study.seek(t++);draw();}
          if(t<=(spec.demo??120))frame=requestAnimationFrame(move);
        };
        frame=requestAnimationFrame(move);
      };
      b.onfocus=b.onpointerenter=preview;
      b.onblur=b.onpointerleave=()=>{if(!reduced)finish();};
    }
  }
  CA.studio={order,mount,catalog,dock};
})(window.CA=window.CA||{});
