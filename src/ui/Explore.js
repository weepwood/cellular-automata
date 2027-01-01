(function(CA,M){
  'use strict';
  const $=id=>document.getElementById(id);
  const slides=[
    ['MATHVERSE','无限双曲空间','沿星门走入迷宫，或在不断展开的城市里追逐落日。','进入迷宫','m:maze','漫游城市','m:city'],
    ['实验台','洛伦兹吸引子','让两条起点几乎相同的轨迹同时出发，看它们何时分开。','对照轨迹','lorenz','试试双摆','pendulum'],
    ['创作','一条线的旅行','收集足迹与手绘线条，交织成图案，种进一座会生长的花园。','开始创作','m:journey','画一条线','m:fourier']
  ];
  const {explorePriority:priority,exploreTags:tags,exploreTopics:topics}=CA.catalog;
  const walks=M.worlds;
  function entries(){
    const lab=['grid',...CA.studio.order].map(id=>{
      const spec=CA.models.get(id);
      return {id,name:spec?.name||'元胞棋盘',text:spec?.title||'二维生命、无界平面与三维元胞',group:'实验台',tags:tags[id]||''};
    });
    const halls=M.halls.map(h=>({id:'m:'+h.key,name:h.name,text:h.question,h,group:'数学宇宙',walk:walks.includes(h.key),
      tags:M.themes[h.theme]+' '+(walks.includes(h.key)?'3D 漫游 ':'')+(['maze','city'].includes(h.key)?'双曲 无限 ':'')+(tags['m:'+h.key]||'')}));
    return lab.concat(halls).sort((a,b)=>(priority.indexOf(a.id)+1||100)-(priority.indexOf(b.id)+1||100));
  }
  // 封面只在展馆卡片进入视区时需要。并发卡片共用一次加载，按原依赖顺序执行。
  let coverLoad;
  function loadCovers(){
    if(coverLoad)return coverLoad;
    if(window.embeddedCovers){
      const script=document.createElement('script');
      script.textContent=window.embeddedCovers;
      document.head.append(script);
      script.remove();
      return coverLoad=Promise.resolve();
    }
    const sources=$('museum-covers').content.querySelectorAll('script');
    coverLoad=Promise.all(Array.from(sources,source=>new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.async=false;
      script.onload=resolve;
      script.onerror=()=>reject(Error('无法读取展馆封面'));
      script.src=source.getAttribute('src');
      document.head.append(script);
    })));
    return coverLoad;
  }
  function thumbnail(canvas,item,live){
    const {h,id}=item;
    if(h){
      loadCovers().then(()=>{if(live())M.cover(canvas,h);}).catch(()=>{
        // 文件不完整时仍允许通过展馆入口直接参观。
        if(live())canvas.hidden=true;
      });
      return;
    }
    if(id==='grid'){
      const c=canvas.getContext('2d');
      for(let i=0;i<30;i++)for(let j=0;j<16;j++){
        const x=Math.abs(i-14.5),y=Math.abs(j-7.5);
        if(((x*31+y*5)%7<3)===((x+y)%5<2))continue;
        c.fillStyle=y<4?'#7beacc':'#77b9fa';c.fillRect(i*16+1,j*16+5,13,13);
      }
      return;
    }
    const s=new CA.Study(id),spec=s.spec;
    function build(){
      if(!live())return;
      if(!s.seek(spec.demo??120,5)){requestAnimationFrame(build);return;}
      if(spec.field)CA.fieldSurface.draw(canvas,s,1,{zoom:1,x:0,y:0,layer:0});
      else if(spec.group)CA.flockScene.draw(canvas,s,0);
      else CA.plots.draw(canvas,s,1);
    }
    build();
  }
  CA.mountExplore=(app,enter,openChallenges)=>{
    const dialog=$('explore'),library=$('exhibits'),search=$('find-any'),catalog=entries();
    const bar=$('lab-nav'),desktop=matchMedia('(min-width:980px) and (min-height:560px)');
    for(const id of ['grid',...CA.studio.order]){
      const b=$(id==='grid'?'lab-home':'lab-go-'+id);
      b.prepend(CA.mark(id));
    }
    function switcher(){
      if(desktop.matches){
        bar.setAttribute('popover','auto');
        bar.prepend($('lab-home'));bar.append($('lab-list'));
      }else{
        bar.removeAttribute('popover');
        bar.before($('lab-home'));document.querySelector('.lab-tools').prepend($('lab-list'));
      }
    }
    switcher();desktop.addEventListener('change',switcher);
    bar.addEventListener('click',e=>{
      if(bar.hasAttribute('popover')&&e.target.closest('button'))bar.hidePopover();
    },true);
    bar.onbeforetoggle=e=>{
      if(e.newState==='open'){
        const box=$('pick-study').getBoundingClientRect();
        bar.style.left=box.left+'px';
        bar.style.top=(box.bottom+8)+'px';
      }
    };
    let slide=0,filter='all',back=false,topic='all';
    const feature=CA.feature($('ribbon')),scroll=dialog.querySelector('.portal-scroll');
    function close(){
      feature.stop();dialog.close();observer.disconnect();
      library.replaceChildren();
    }
    function open(id){
      close();
      if(id.startsWith('m:'))enter(id.slice(2));
      else if(id==='grid'){if(app.lab.active)app.lab.leave();$('ca-canvas').focus();}
      else if(!app.lab.active||app.lab.study?.id!==id)app.lab.open(id);
    }
    function renderSlide(n){
      slide=(n+slides.length)%slides.length;
      const [tag,name,text,first,a,second,b]=slides[slide];
      $('feature-tag').textContent=tag+'  /  本期推荐';
      $('feature-title').textContent=name;$('feature-text').textContent=text;
      $('launch').textContent=first+'  ↗';$('alternate').textContent=second;
      $('launch').onclick=()=>open(a);$('alternate').onclick=()=>open(b);
      $('page-num').textContent='0'+(slide+1)+'   /   03';feature.show(slide);
    }
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const c=entry.target;
        if(!entry.isIntersecting||!c.isConnected)continue;
        observer.unobserve(c);
        requestAnimationFrame(()=>{if(c.isConnected)thumbnail(c,c.item,()=>c.isConnected);});
      }
    },{root:scroll,rootMargin:'120px'});
    function render(){
      const q=search.value.trim();
      observer.disconnect();library.replaceChildren();
      const visible=filter==='all'&&topic==='all'&&!q;
      $('section-title').textContent=q?'搜索结果':({all:'探索目录',lab:'实验台',museum:'数学宇宙'})[filter];
      dialog.querySelector('.feature').hidden=!visible;
      if(visible)renderSlide(slide);else feature.stop();
      const subset=catalog.filter(e=>(filter==='all'||(filter==='lab'?!e.h:e.h))&&topics[topic][1](e)&&
        CA.catalog.matches(e,q));
      for(const b of dialog.querySelectorAll('[data-section]'))b.setAttribute('aria-pressed',b.dataset.section===filter);
      for(const b of $('categories').children){
        b.setAttribute('aria-pressed',b.dataset.topic===topic);
        b.hidden=!catalog.some(e=>(filter==='all'||(filter==='lab'?!e.h:e.h))&&topics[b.dataset.topic][1](e));
      }
      $('results').textContent=subset.length+' 项';$('no-results').hidden=!!subset.length;
      for(const item of subset){
        const b=document.createElement('button'),c=document.createElement('canvas');
        b.dataset.entry=item.id;c.item=item;c.width=480;c.height=264;c.setAttribute('aria-hidden','true');
        b.append(c);library.append(b);observer.observe(c);
        const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;b.append(el);};
        if(item.walk)b.classList.add('walk');
        if(filter==='all'||item.walk){
          add('small',item.walk?'3D 漫游':item.group);
          b.lastChild.prepend(CA.mark(item.walk?'walk':item.h?'museum':'lab'));
        }
        add('strong',item.name);add('span',item.text);
        b.onclick=()=>open(item.id);
      }
      scroll.scrollTop=0;
    }
    function show(returnMuseum=false,focus=false,initial=false){
      app.lab.sound?.player.close();
      back=returnMuseum;app.pause();filter=topic='all';search.value='';
      $('return-scene').hidden=initial;
      $('last-art').hidden=!M.shelf().rows().length;
      dialog.showModal();render();
      if(focus)search.focus();else dialog.focus();
    }
    function resume(){close();if(back)enter();}
    for(const [key,[label]] of Object.entries(topics)){
      const b=document.createElement('button');b.textContent=label;b.dataset.topic=key;
      b.onclick=()=>{topic=key;render();};$('categories').append(b);
    }
    dialog.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{
      filter=b.dataset.section;topic='all';search.value='';render();
    });
    $('explore-challenges').onclick=()=>{close();openChallenges?.();};
    $('show-home').onclick=$('low-home').onclick=()=>show();
    $('last-art').onclick=()=>open('m:resume');
    $('return-scene').onclick=resume;
    $('compose').onclick=()=>enter('journey');$('open-art').onclick=()=>open('m:journey');
    $('prev-feature').onclick=()=>renderSlide(slide-1);$('next-feature').onclick=()=>renderSlide(slide+1);
    $('clear-filters').onclick=()=>{
      filter=topic='all';search.value='';render();search.focus();
    };
    search.oninput=render;
    search.onkeydown=e=>{
      if(e.key!=='Enter'||e.isComposing)return;
      // 切换焦点前消费回车，防止重新打开的展馆收到同一次按键。
      e.preventDefault();
      if(!e.repeat)library.querySelector('button')?.click();
    };
    dialog.oncancel=e=>{e.preventDefault();if(search.value){search.value='';render();}else resume();};
    document.addEventListener('keydown',e=>{
      if(e.key!=='/'||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select,textarea')||
          $('museum-window').open||$('challenge-window').open||app.lab.modal||app.activeTab)return;
      e.preventDefault();if(dialog.open)search.focus();else show(false,true);
    });
    return {show};
  };
})(window.CA,window.MV);
