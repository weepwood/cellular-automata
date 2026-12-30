(function(M){
  'use strict';
  const $=id=>document.getElementById(id),modal=document.querySelector('dialog'),content=$('content');
  const icons={
    tree:'M12 21V6m0 6L6 7m6 9 6-6M12 2 3 12h4l-4 5h18l-4-5h4z',
    gate:'M3 21V11a9 9 0 1 1 18 0v10h-4V11a5 5 0 1 0-10 0v10zM9 21l3-4 3 4',
    city:'M2 21V10l6-3v14m0 0V5l7-3v19m0-12 7 3v9M1 21h22M11 7v6',
    map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
    path:'M4 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 6h9a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h9M16 18a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
    walk:'M12 12C6-1-2 12 5 16c7 4 8-12 14-8s-2 17-7 4z',
    lab:'M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
    camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    focus:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',exit:'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6',
    reset:'M3 5v6h6M3 11a9 9 0 1 1 2 7',step:'M6 5v14l10-7zM19 5v14',
    play:'M6 4v16l13-8z',pause:'M7 5v14m9-14v14',left:'M15 5l-7 7 7 7',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    close:'M6 6l12 12M6 18 18 6'
  };
  function icon(el,key){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const p=document.createElementNS(svg.namespaceURI,'path');
    p.setAttribute('d',icons[key]);if(key==='pause')p.setAttribute('stroke-width',3);
    svg.append(p);el.prepend(svg);
  }
  function add(tag,text,cls,parent=content){
    const el=document.createElement(tag);
    el.className=cls||'';el.textContent=text;parent.append(el);return el;
  }
  function open(heading,wide=false){
    $('heading').textContent=heading;content.replaceChildren();
    modal.classList.toggle('wide',wide);modal.classList.remove('art');if(!modal.open)modal.showModal();modal.scrollTop=0;
  }
  function bindPanels({state,go,stored,route}){
    let timeout;
    document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon));
    $('close').onclick=()=>modal.close();
    modal.onclick=e=>{
      const b=modal.getBoundingClientRect();
      if(e.target===modal&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))modal.close();
    };
    $('atlas').onclick=()=>{
      open('展馆导览',true);
      const nav=add('div','','path'),rooms=add('div','','rooms'),thumbs=new Map();
      function select(group){
        [...nav.children].forEach((el,i)=>el.setAttribute('aria-pressed',group===i-1));
        rooms.replaceChildren();
        M.halls.forEach((spec,i)=>{
          if(group===4?!M.worlds.includes(spec.key):group!==-1&&group!==spec.theme)return;
          const b=add('button','','',rooms);
          b.onclick=()=>go(i);
          if(i===state().index)b.setAttribute('aria-current','true');
          const tag=group===4?'walk'+i:i;
          if(!thumbs.has(tag)){
            const canvas=document.createElement('canvas');
            canvas.width=396;canvas.height=264;
            const sample=group===4?M.create(spec):stored.get(i)||M.create(spec);
            M.draw(sample,M.frame(canvas,396,264,group!==4));thumbs.set(tag,canvas);
          }
          b.append(thumbs.get(tag));
          if(group===4)b.onclick=()=>{modal.close();document.querySelector('[data-world='+spec.key+']').click();};
          const text=add('span','','',b);
          add('b',String(i+1).padStart(2,'0'),'num',text);
          text.append(spec.name);
          if(M.worlds.includes(spec.key))add('em','3D 漫游','',text);
        });
      }
      ['全部展馆',...M.themes,'3D 漫游'].forEach((name,i)=>{add('button',name,'',nav).onclick=()=>select(i-1);});
      if(route.length){
        const leave=add('a','另开自由参观 ↗','',nav);
        leave.href=location.pathname+'#'+state().hall.key;
        leave.title='重新打开自由参观版，当前页保留';leave.target='_blank';leave.rel='noopener';
      }
      select(-1);
      add('p','亮框标出所在展馆。换馆会保留这一页内的实验进度，刷新后重置。','hint');
    };
    $('guide').onclick=()=>{
      const {hall}=state();
      open(hall.name+' · 读懂公式');
      add('div',hall.formula,'math');add('p',hall.story);
      add('b','试试看');add('p',hall.try);
      add('p',state().scene.walk?'W / S 前后，A / D 横移，按住 Shift 加速。拖动或用方向键环视，V 切换俯瞰，F 沉浸，Esc 返回。'+(hall.key==='maze'?'点击相邻门或按 E 穿过正前方的门。':''):$('keys').textContent+' 按住 Shift 可微调光标。','hint');
      add('button','回到展品','primary').onclick=()=>modal.close();
    };
    $('save').onclick=()=>{
      const {hall,scene,view}=state();
      const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
      canvas.width=view.c.canvas.width;canvas.height=view.c.canvas.height;
      M.draw(scene,M.frame(canvas,view.w,view.h));
      c.scale(view.scale,view.scale);
      c.fillStyle='#04111ee6';c.fillRect(0,view.h-70,view.w,70);
      c.fillStyle=M.mint;c.font='600 17px system-ui';
      c.fillText('MATHVERSE    /    '+hall.name,26,view.h-26);
      c.fillStyle='#fff';c.font='15px system-ui';c.textAlign='right';
      c.fillText(hall.tune[0]+'  '+scene.v+hall.tune[5]+'     ·     '+$('measure').textContent,view.w-26,view.h-26);
      const a=document.createElement('a');a.download='Mathverse-'+hall.name+'.png';
      a.href=canvas.toDataURL();a.click();
      $('message').textContent='已生成纪念照';clearTimeout(timeout);
      timeout=setTimeout(()=>{$('message').textContent='';},1800);
    };
  }
  Object.assign(M,{icon,bindPanels,add,open});
})(window.MV);
