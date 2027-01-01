/** 图鉴内的选择只影响预览，点对照才把 B 写回当前一维实验。 */
(function(CA){
  'use strict';
  const $=id=>document.getElementById('atlas-'+id);
  const atlas=CA.ruleAtlas,pageSize=16;
  const [mint,amber]=CA.plots.inks,shared='#b6cce2';

  function paint(canvas,rows,overlay=false){
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#08131f';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    rows.forEach(({a,b},t)=>{
      for(let x=0;x<b.length;x++){
        if(!b[x]&&!(overlay&&a[x]))continue;
        ctx.fillStyle=overlay&&a[x]?(b[x]?shared:mint):amber;
        ctx.fillRect(x,t,1,1);
      }
    });
  }

  CA.mountRuleAtlas=lab=>{
    const filter=$('filter'),grid=$('grid'),number=$('number');
    const filters={all:'全部规则',one:'与 90 差一位',same:'与 90 同图异规',symmetric:'左右对称'};
    let results,selected,start,preview,overlay;
    for(const [key,label] of Object.entries(filters))filter.add(new Option(label,key));

    const bits=[];
    for(let i=7;i>=0;i--){
      const button=document.createElement('button');
      button.type='button';
      button.onclick=()=>select(selected^(1<<i));
      $('bits').append(button);
      bits[i]=button;
    }

    function tiles(){
      grid.replaceChildren();
      for(const rule of results.slice(start,start+pageSize)){
        const button=document.createElement('button'),canvas=document.createElement('canvas');
        button.type='button';
        button.textContent=String(rule);
        button.setAttribute('aria-label','预览规则 '+rule);
        canvas.width=65;canvas.height=33;
        canvas.setAttribute('aria-hidden','true');
        paint(canvas,atlas.thumbnail(rule).map(b=>({b})));
        button.append(canvas);
        button.onclick=()=>select(rule);
        grid.append(button);
      }
      $('page').textContent=(start/pageSize+1)+' / '+Math.ceil(results.length/pageSize)+' 页 · '+results.length+' 条';
      $('prev').disabled=start===0;
      $('next').disabled=start+pageSize>=results.length;
    }
    // Tab 只停在当页选项，方向键按实际列数移动预览，始终不改实验。
    grid.onkeydown=e=>{
      if(window.OCKeys.blocked(e))return;
      const i=Array.from(grid.children).indexOf(e.target);
      if(i<0)return;
      const columns=Number(window.getComputedStyle?.(grid).getPropertyValue('--tile-cols'))||4;
      const last=grid.children.length-1;
      const moves={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-columns,ArrowDown:i+columns,Home:0,End:last};
      if(!Object.hasOwn(moves,e.key))return;
      e.preventDefault();
      const next=Math.min(last,Math.max(0,moves[e.key]));
      select(results[start+next]);
      grid.children[next].focus();
    };

    function draw(){
      paint($('preview'),preview.rows,overlay);
      $('overlay').setAttribute('aria-pressed',String(overlay));
      $('legend').hidden=!overlay;
      $('preview').setAttribute('aria-label','规则 '+selected+' 的 128 步时空图'+(overlay?'，叠合规则 90':''));
    }

    function reading(){
      const {rows,first}=preview;
      if(selected===atlas.base)return 'A、B 都是规则 90。试着翻转 101，然后还原。再翻转 111，比较哪一次会改变图案。';
      if(!first){
        const changed=bits.flatMap((_,i)=>((selected^atlas.base)>>i)&1?[atlas.bits(i)]:[]);
        return '128 步内逐格相同。规则 90 从单点出发，亮格每步交替落在奇数列和偶数列，不会相邻。改动的邻域 '+changed.join('、')+' 从未出现。';
      }
      const {t,x,neighborhood}=first;
      return '第 '+t+' 步首次不同。从左数第 '+(x+1)+' 列的上方是 '+neighborhood+
        '，A 输出 '+rows[t].a[x]+'，B 输出 '+rows[t].b[x]+'。第 128 步有 '+rows[128].diff+' 格不同。';
    }

    function select(rule){
      // 按编号、镜像或翻位跳出当前分组时，恢复完整目录并定位到对应页。
      if(!results.includes(rule)){
        filter.value='all';
        results=atlas.list();
        start=null;
      }
      const offset=Math.floor(results.indexOf(rule)/pageSize)*pageSize;
      if(start!==offset){start=offset;tiles();}
      selected=rule;
      number.value=rule;
      $('error').hidden=true;
      number.removeAttribute('aria-invalid');
      for(let i=0;i<grid.children.length;i++){
        grid.children[i].tabIndex=rule===results[start+i]?0:-1;
        grid.children[i].setAttribute('aria-pressed',String(rule===results[start+i]));
      }
      $('title').textContent='B · 规则 '+rule;
      $('witness').textContent='找证人 · 90 与 '+rule;
      const mirror=atlas.mirror(rule);
      $('mirror').textContent=mirror===rule?'左右对称':'镜像 '+mirror+' ↗';
      $('mirror').disabled=mirror===rule;
      bits.forEach((button,i)=>{
        const pattern=atlas.bits(i),v=(rule>>i)&1,changed=v!==((atlas.base>>i)&1);
        button.textContent=pattern+'\n'+v;
        button.setAttribute('aria-pressed',String(!!v));
        button.setAttribute('data-changed',String(changed));
        button.setAttribute('aria-label','邻域 '+pattern+' 输出 '+v+(changed?'，与 A 不同':'，与 A 相同')+'，点击翻转');
      });
      preview=atlas.compare(rule);
      $('reading').textContent=reading();
      $('apply').textContent='将 '+rule+' 与 90 并排对照';
      draw();
    }

    function filterRules(){
      results=atlas.list(filter.value);
      start=null;
      select(results.includes(selected)?selected:results[0]);
    }
    filter.onchange=filterRules;
    $('jump').onsubmit=e=>{
      e.preventDefault();
      const n=Number(number.value);
      if(String(number.value).trim()===''||!Number.isInteger(n)||n<0||n>255){
        $('error').textContent='请输入 0 到 255 之间的整数。';
        $('error').hidden=false;
        number.setAttribute('aria-invalid','true');
        return;
      }
      select(n);
    };
    $('prev').onclick=()=>select(results[start-pageSize]);
    $('next').onclick=()=>select(results[start+pageSize]);
    $('mirror').onclick=()=>select(atlas.mirror(selected));
    $('overlay').onclick=()=>{
      overlay=!overlay;draw();
      if(overlay)lab.app.routes?.signal('overlay');
    };
    $('apply').onclick=()=>{
      lab.close();
      lab.update({b:selected});
      lab.layout('both');
    };
    $('witness').onclick=()=>lab.dialog('witness',{a:atlas.base,b:selected});
    $('challenge').onclick=()=>{
      lab.close();
      lab.app.challenges.open('eca-difference');
    };

    return {open({rule=lab.study.config.b}={}){
      selected=rule;
      filter.value='all';
      overlay=false;
      filterRules();
    }};
  };
})(window.CA=window.CA||{});
