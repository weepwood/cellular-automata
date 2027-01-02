(function(CA,M){
  'use strict';
  const $=id=>document.getElementById(id);
  const slides=[
    [1,'混沌实验','洛伦兹吸引子','让两条起点几乎相同的轨迹同时出发，看它们何时分开。','开始实验','lorenz','试试双摆','pendulum'],
    [0,'数学宇宙','无限双曲空间','沿星门走入迷宫，或在不断展开的城市里追逐落日。','进入迷宫','m:maze','漫游城市','m:city'],
    [2,'创作','一条线的旅行','收集足迹与手绘线条，交织成图案，种进一座会生长的花园。','开始创作','m:journey','画一条线','m:fourier']
  ];
  const topics=CA.catalog.exploreTopics;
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
  function thumbnail(canvas,item,schedule,done){
    const {h,id}=item;
    if(h){
      // 同批脚本就绪后仍按帧分配绘制，避免在一个微任务队列中画完所有展馆。
      const failed=()=>{canvas.hidden=true;done();};
      loadCovers().then(()=>schedule(()=>{
        try{M.cover(canvas,h);done();}catch{failed();}
      }),()=>schedule(failed));
      return;
    }
    if(id==='grid'){
      const c=canvas.getContext('2d');
      for(let i=0;i<30;i++)for(let j=0;j<16;j++){
        const x=Math.abs(i-14.5),y=Math.abs(j-7.5);
        if(((x*31+y*5)%7<3)===((x+y)%5<2))continue;
        c.fillStyle=y<4?'#7beacc':'#77b9fa';c.fillRect(i*16+1,j*16+5,13,13);
      }
      done();return;
    }
    const s=new CA.Study(id),spec=s.spec;
    function build(){
      if(!s.seek(spec.demo??120,5)){schedule(build);return;}
      if(spec.field)CA.fieldSurface.draw(canvas,s,1,{zoom:1,x:0,y:0,layer:0});
      else if(spec.group)CA.flockScene.draw(canvas,s,0);
      else CA.plots.draw(canvas,s,id==='prime-spiral'?0:1);
      done();
    }
    build();
  }
  CA.mountExplore=(app,enter,openChallenges)=>{
    const dialog=$('explore'),library=$('exhibits');
    const closeMore=CA.mountMore('explore');
    const {gallery:catalog,all}=CA.catalog.entries(CA.models,M,CA.Challenge.cards);
    const bar=$('lab-nav');
    CA.mountMore('lab',()=>{
      // 用 Tab 离开原生实验切换菜单时，浏览器可能仍将它留在顶层。
      if(bar.hidePopover&&bar.matches(':popover-open'))bar.hidePopover();
    });
    for(const id of ['grid',...CA.studio.order]){
      const b=$(id==='grid'?'lab-home':'lab-go-'+id);
      b.prepend(CA.mark(id));
    }
    bar.append($('lab-list'));
    bar.addEventListener('toggle',e=>{
      if(e.newState==='open'&&bar.matches(':popover-open'))
        (bar.querySelector('[aria-pressed="true"]')||$('lab-home')).focus();
    });
    bar.addEventListener('click',e=>{
      if(e.target.closest('button')){
        bar.hidePopover();
        $('pick-study').focus({preventScroll:true});
      }
    },true);
    bar.onbeforetoggle=e=>{
      if(e.newState==='open'){
        const box=$('pick-study').getBoundingClientRect();
        bar.style.setProperty('--menu-left',box.left+'px');
        bar.style.setProperty('--menu-top',(box.bottom+6)+'px');
      }
    };
    let slide=0,filter='all',back=false,topic='all',beforeRoutes=0;
    const feature=CA.feature($('ribbon')),scroll=dialog.querySelector('.portal-scroll');
    function close(){
      closeMore();
      app.routes.dismiss(false);
      finder.close(false);feature.stop();dialog.close();observer.disconnect();pending.clear();
      library.replaceChildren();
    }
    function open(id,station){
      if(id.startsWith('q:')){app.tasks.open(id.slice(2));return;}
      close();
      // 只浏览搜索或重新选中当前题时，保留未提交的输入、变体与回看位置。
      if($('challenge-window').open){
        if(!station&&(id==='c:'+app.challenges.session.id||id==='c:'))return;
        app.challenges.close();
      }
      app.routes.stop();
      if(station&&!$('exit-focus').hidden)$('exit-focus').click();
      if(id.startsWith('c:'))openChallenges(id.slice(2)||undefined,station?.variant);
      else if(id==='t:atlas'||id==='t:witness'){
        if(!app.lab.active||app.lab.study?.id!=='eca')app.lab.open('eca');
        app.lab.focusCanvas();
        app.lab.dialog(id.slice(2),station?{rule:station.rule}:undefined);
      }
      else if(id.startsWith('m:')||id.startsWith('t:'))enter(id.slice(2),undefined,!!station&&!station.task,station?.trace);
      else if(id==='grid'){if(app.lab.active)app.lab.leave();app.focusWorkspace();}
      else {
        // 新实验从短时间片开始。已有实验只切换到提示中的一侧，保留配方和游标。
        if(station?.experiment){
          const {study,step}=station.experiment;
          if(!app.lab.active)app.lab.open(id,0);
          app.lab.install(study,step);
        }else if(!app.lab.active||app.lab.study?.id!==id)app.lab.open(id,station&&!station.task?8:undefined);
        if(station?.side&&app.lab.visible!=='both'&&app.lab.visible!==station.side)app.lab.layout(station.side);
        if(station?.action==='ledger')app.lab.fields.ledger.expand(false);
        app.lab.focusCanvas();
      }
    }
    function renderSlide(n){
      slide=(n+slides.length)%slides.length;
      const [art,tag,name,text,first,a,second,b]=slides[slide];
      $('feature-tag').textContent=tag+'  /  本期推荐';
      $('feature-title').textContent=name;$('feature-text').textContent=text;
      $('launch').textContent=first+'  ↗';$('alternate').textContent=second;
      $('launch').onclick=()=>open(a);$('alternate').onclick=()=>open(b);
      $('page-num').textContent='0'+(slide+1)+'   /   03';feature.show(art);
    }
    // 每张可见卡至多保留一个待执行步骤。移出观察区后令排队和加载中的旧回调同时失效。
    const pending=new Map();
    let queued=false;
    function requestPaint(){
      if(queued||finder.active||!dialog.open)return;
      queued=true;
      requestAnimationFrame(()=>{
        queued=false;
        if(finder.active||!dialog.open)return;
        const end=performance.now()+6;
        for(const [canvas,job] of pending){
          if(!canvas.isConnected){pending.delete(canvas);continue;}
          if(!job.run)continue;
          const run=job.run;job.run=null;
          run();
          if(performance.now()>=end)break;
        }
        if([...pending.values()].some(job=>job.run))requestPaint();
      });
    }
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        const c=entry.target;
        if(!entry.isIntersecting||!c.isConnected){pending.delete(c);continue;}
        if(pending.has(c))continue;
        const job={};
        const schedule=run=>{
          if(pending.get(c)!==job)return;
          job.run=run;requestPaint();
        };
        const done=()=>{pending.delete(c);observer.unobserve(c);};
        pending.set(c,job);
        schedule(()=>thumbnail(c,c.item,schedule,done));
      }
    },{root:scroll,rootMargin:'120px'});
    function topicsOpen(on){
      $('categories').hidden=!on;
      $('topic-toggle').setAttribute('aria-expanded',String(on));
    }
    // 路线在图册上方展开。单纯查看路线不更换分区、重绘封面或丢掉原先的阅读位置。
    function routePanel(route){
      const visible=filter==='all'&&topic==='all'&&route===null;
      app.routes.dismiss(false);
      $('first-routes').hidden=route===null;
      $('open-routes').setAttribute('aria-expanded',String(route!==null));
      dialog.querySelector('.feature').hidden=!visible;
      if(visible)renderSlide(slide);else feature.stop();
      if(route!==null){
        scroll.scrollTop=0;
        app.routes.show(route);
      }
    }
    function render(route=null){
      finder.close(false);
      observer.disconnect();pending.clear();library.replaceChildren();
      $('section-title').textContent=({all:'探索目录',lab:'实验台',museum:'数学宇宙'})[filter];
      $('find-any').placeholder=({all:'搜索全部入口',lab:'搜索实验和棋盘',museum:'搜索展馆'})[filter];
      topicsOpen(false);
      $('topic-toggle').textContent=topic==='all'?'筛选主题':topics[topic][0];
      const subset=catalog.filter(e=>(filter==='all'||filter===e.type)&&topics[topic][1](e));
      for(const b of dialog.querySelectorAll('[data-section]'))b.setAttribute('aria-pressed',b.dataset.section===filter);
      for(const b of $('categories').children){
        b.setAttribute('aria-pressed',b.dataset.topic===topic);
        b.hidden=!catalog.some(e=>(filter==='all'||filter===e.type)&&topics[b.dataset.topic][1](e));
      }
      $('results').textContent=subset.length+' 项';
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
      beforeRoutes=scroll.scrollTop=0;
      routePanel(route);
    }
    const finder=CA.mountFinder({items:all,scroll,section:()=>filter,open,
      visibility:hidden=>{
        if(hidden)feature.stop();
        else if(!library.children.length)render();
        else{
          if(pending.size)requestPaint();
          if(!dialog.querySelector('.feature').hidden)feature.show(slides[slide][0]);
        }
      }
    });
    app.routes=CA.mountRoutes(app,{
      launch:station=>open(station.entry,station),
      home:id=>show(false,false,false,id),
      search:query=>{$('find-any').value=query;finder.focus();},
      scroll
    });
    app.tasks=CA.mountTasks(app);
    function show(returnMuseum=false,focus=false,initial=false,route=null){
      // 临时搜索保留当前站，真正选择其他入口时再离开。
      const previous=focus?null:app.routes.stop();
      if(!focus&&previous&&route===null)route=previous;
      app.lab.sound?.player.close();
      if($('challenge-window').open)app.challenges.pause();
      back=returnMuseum;app.pause();filter=topic='all';
      $('return-scene').hidden=initial;
      $('last-art').hidden=!M.shelf().rows().length;
      dialog.showModal();
      // 直达时先只显示文字结果。需要回到目录时才创建推荐图和卡片。
      if(focus){$('find-any').placeholder='搜索全部入口';scroll.scrollTop=0;finder.focus();}
      else {
        render(route);
        if(route===null)dialog.focus();
      }
    }
    function resume(){
      close();
      if(back)enter();
      else if(!$('challenge-window').open)app.restoreWorkspace();
    }
    for(const [key,[label]] of Object.entries(topics)){
      const b=document.createElement('button');b.textContent=label;b.dataset.topic=key;
      b.onclick=()=>{topic=key;render();$('topic-toggle').focus();};
      $('categories').append(b);
    }
    $('topic-toggle').onclick=()=>topicsOpen($('categories').hidden);
    dialog.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{
      filter=b.dataset.section;topic='all';render();
    });
    $('explore-challenges').onclick=()=>open('c:');
    $('challenge-search').onclick=$('lab-quick-search').onclick=()=>show(false,true);
    $('board-search').onclick=()=>{app.closeSheet();show(false,true);};
    $('lab-search').onclick=()=>{app.lab.close();show(false,true);};
    $('show-home').onclick=()=>show();
    $('lab-routes').onclick=()=>show(false,false,false,'');
    $('lab-tasks').onclick=()=>app.tasks.open();
    $('open-routes').onclick=()=>{
      if(!$('first-routes').hidden){$('close-routes').click();return;}
      beforeRoutes=scroll.scrollTop;
      routePanel('');
    };
    $('close-routes').onclick=()=>{
      routePanel(null);
      scroll.scrollTop=beforeRoutes;
      $('explore-more').focus({preventScroll:true});
    };
    $('last-art').onclick=()=>open('m:resume');
    $('return-scene').onclick=resume;
    $('compose').onclick=()=>enter('journey');$('open-art').onclick=()=>open('m:journey');
    $('prev-feature').onclick=()=>renderSlide(slide-1);$('next-feature').onclick=()=>renderSlide(slide+1);
    $('clear-filters').onclick=()=>{
      finder.close();
      if(filter!=='all'||topic!=='all'){filter=topic='all';render();}
      scroll.scrollTop=0;
    };
    dialog.oncancel=e=>{
      e.preventDefault();
      if(!$('explore-menu').hidden)closeMore(true);
      else if(finder.active)finder.close();
      else if(!$('categories').hidden){topicsOpen(false);$('topic-toggle').focus();}
      else if(app.routes.selected)app.routes.dismiss();
      else if(!$('first-routes').hidden)$('close-routes').click();
      else resume();
    };
    document.addEventListener('keydown',e=>{
      if($('task-window').open||app.routes.key(e))return;
      if(e.key!=='/'||e.repeat||window.OCKeys.blocked(e)||window.OCKeys.editing(e.target)||
          $('museum-window').open||bar.matches?.(':popover-open')||app.lab.modal||app.activeTab)return;
      e.preventDefault();if(dialog.open)finder.focus();else show(false,true);
    });
    return {show};
  };
})(window.CA,window.MV);
