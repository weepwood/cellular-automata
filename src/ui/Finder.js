/** 搜索只切换目录视图。保留原有筛选、滚动位置和已画好的封面。 */
(function(CA){
  'use strict';
  const $=id=>document.getElementById(id);
  const scopes={all:'全部',lab:'实验台',museum:'展馆',challenge:'挑战',tool:'工具',task:'任务'};
  CA.mountFinder=({items,scroll,section,open,visibility})=>{
    const input=$('find-any'),panel=$('find-panel'),list=$('find-list'),buttons=$('find-scopes');
    let active=false,scope='all',savedTop=0,selected=-1,rows=[];
    function select(index,scrollTo=false){
      if(selected>=0)list.children[selected].setAttribute('aria-selected','false');
      selected=index;
      if(index<0){input.removeAttribute('aria-activedescendant');return;}
      const option=list.children[index];
      option.setAttribute('aria-selected','true');
      input.setAttribute('aria-activedescendant',option.id);
      if(scrollTo)option.scrollIntoView({block:'nearest'});
    }
    function option(item){
      const row=document.createElement('div');
      row.id='hit-'+item.id.replace(':','-');
      row.dataset.hit=item.id;row.dataset.type=item.type;
      row.setAttribute('role','option');
      row.setAttribute('aria-selected','false');
      const kind=document.createElement('small'),title=document.createElement('strong'),detail=document.createElement('span');
      kind.textContent=item.group;title.textContent=item.name;detail.textContent=item.text;
      row.append(kind,title,detail);
      row.onclick=()=>open(item.id);
      return row;
    }
    function render(){
      const matches=CA.catalog.search(items,input.value);
      rows=scope==='all'?matches:matches.filter(item=>item.type===scope);
      for(const b of buttons.children){
        const key=b.dataset.scope;
        const count=key==='all'?matches.length:matches.filter(item=>item.type===key).length;
        b.textContent=scopes[key]+' '+count;
        b.setAttribute('aria-pressed',String(scope===key));
      }
      $('find-count').textContent=scopes[scope]+' · '+rows.length+' 项';
      $('no-results').hidden=!!rows.length;
      $('find-all').hidden=!matches.length||!!rows.length;
      $('find-all').textContent='跨范围查看 '+matches.length+' 项';
      $('find-hint').textContent=matches.length?'其他范围有匹配项，可保留关键词继续查找。':'减少一个关键词，或试试「同步」「双曲」「规则」。';
      list.replaceChildren(...rows.map(option));
      selected=-1;
      select(rows.length?0:-1);
      scroll.scrollTop=0;
    }
    function start(){
      if(active)return;
      active=true;scope=section();savedTop=scroll.scrollTop;
      $('explore-browse').hidden=true;panel.hidden=false;
      input.setAttribute('aria-expanded','true');
      visibility(true);
      render();
    }
    function focus(){
      start();
      input.focus({preventScroll:true});
    }
    function close(restore=true){
      if(!active)return;
      if(restore)input.focus({preventScroll:true});
      active=false;
      select(-1);rows=[];list.replaceChildren();
      input.value='';input.setAttribute('aria-expanded','false');
      panel.hidden=true;$('explore-browse').hidden=false;
      if(restore){visibility(false);scroll.scrollTop=savedTop;}
    }
    function choose(key){
      scope=key;render();
      input.focus({preventScroll:true});
    }
    for(const key of Object.keys(scopes)){
      const b=document.createElement('button');
      b.dataset.scope=key;b.onclick=()=>choose(key);
      buttons.append(b);
    }
    $('find-all').onclick=()=>choose('all');
    $('find-back').onclick=()=>close();
    // Tab 经过搜索框时保留目录，只有点击、输入或显式快捷键才打开列表。
    input.onclick=start;
    input.oninput=()=>active?render():start();
    input.onkeydown=e=>{
      if(window.OCKeys.blocked(e))return;
      if(e.key==='Escape'&&active){e.preventDefault();close();return;}
      // 回到目录时焦点仍在输入框。再次按 / 或回车只展开，不误开首条结果。
      if(!active&&(e.key==='/'||e.key==='Enter')){e.preventDefault();start();return;}
      if(!['Enter','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const collapsed=!active;
      start();
      if(!rows.length)return;
      if(e.key==='Enter'){
        if(!e.repeat)open(rows[selected].id);
      }else if(collapsed)select(e.key==='ArrowDown'?0:rows.length-1,true);
      else select((selected+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length,true);
    };
    return {focus,close,get active(){return active;}};
  };
})(window.CA);
