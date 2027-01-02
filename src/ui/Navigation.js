/** 两处「更多」都是普通按钮组。Tab 可离开，方向键只移动焦点，不操作背后的实验。 */
(function(CA){
  'use strict';
  const $=id=>document.getElementById(id);
  CA.mountMore=(prefix,beforeOpen)=>{
    const trigger=$(prefix+'-more'),panel=$(prefix+'-menu');
    panel.hidden=true;
    function close(restore=false){
      if(panel.hidden)return;
      panel.hidden=true;
      trigger.setAttribute('aria-expanded','false');
      if(restore)trigger.focus({preventScroll:true});
    }
    const options=()=>Array.from(panel.querySelectorAll('button:enabled')).filter(b=>b.getClientRects().length);
    function open(last=false){
      beforeOpen?.();
      const {bottom,right}=trigger.getBoundingClientRect();
      panel.style.setProperty('--more-top',bottom+5+'px');
      panel.style.setProperty('--more-right',Math.max(8,window.innerWidth-right)+'px');
      panel.hidden=false;panel.scrollTop=0;
      trigger.setAttribute('aria-expanded','true');
      options().at(last?-1:0).focus();
    }
    trigger.onclick=()=>panel.hidden?open():close();
    trigger.onkeydown=e=>{
      if(window.OCKeys.blocked(e))return;
      if(!panel.hidden&&e.key!=='/')e.stopPropagation();
      if(!panel.hidden&&e.key==='Escape'){e.preventDefault();close(true);return;}
      if(!['ArrowDown','ArrowUp'].includes(e.key))return;
      e.preventDefault();open(e.key==='ArrowUp');
    };
    panel.onkeydown=e=>{
      if(window.OCKeys.blocked(e))return;
      if(e.key==='/'){close(true);return;}
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();close(true);return;}
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
      e.preventDefault();
      const buttons=options(),i=buttons.indexOf(e.target);
      const next={Home:0,End:-1,ArrowDown:(i+1)%buttons.length,ArrowUp:i-1};
      buttons.at(next[e.key]).focus();
    };
    // 先回到触发器，再让具体操作接管焦点，原生对话框关闭时就有可见的返回位置。
    panel.addEventListener('click',e=>{
      if(e.target.closest('button'))close(true);
    },true);
    function outside(e){
      if(!panel.hidden&&!trigger.contains(e.target)&&!panel.contains(e.target))close();
    }
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('focusin',outside);
    window.addEventListener('resize',()=>close(true));
    return close;
  };
})(window.CA=window.CA||{});
