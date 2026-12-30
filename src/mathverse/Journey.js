(function(M){
  'use strict';
  const $=id=>document.getElementById(id),dialog=document.querySelector('dialog');
  const {add,open,Artwork}=M;
  const index=key=>M.halls.findIndex(h=>h.key===key);
  const button=(text,id,fn,parent,primary=false)=>{
    const b=add('button',text,primary?'primary':'',parent);b.id=id;b.onclick=fn;return b;
  };
  function preview(type){
    const canvas=add('canvas','','sample');
    canvas.width=720;canvas.height=318;canvas.setAttribute('aria-label',type);
    return canvas;
  }
  function showArt(title){
    open(title);dialog.classList.add('art');
  }
  function download(name,blob){
    if(!blob)return;
    const a=document.createElement('a');
    a.download='一条线的旅行.'+name;a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),20000);
  }
  M.bindJourney=({state,go,visit,stored,setPlaying})=>{
    let art,phase,returnTo,park;
    const input=$('open-work');
    function enter(key,scene,overrides,step,next,back,forward,reset){
      dialog.close();
      const i=index(key);
      visit(i,false,{scene,hall:{...M.halls[i],...overrides},label:step==='尾声'?'线迹森林':'独立作品  ·  '+step,step,next,back,forward,reset});
    }
    function leave(){
      dialog.close();
      go(returnTo??index('pendulum'));
    }
    function take(key,s){
      const source=s.ink?s.ink():{kind:key,points:s.trail.map(p=>p.slice())};
      showArt('01　'+M.sources[key]+' · '+(s.ink?'画稿':'漫游足迹'));
      const canvas=preview('实线为原始路径，虚线将补齐首尾');
      const usable=source.points.length>=2&&M.resample(source.points,192);
      const c=canvas.getContext('2d');
      M.skyForArt(c,720,318,0);
      if(usable)M.sketch(c,source.points,720,318,M.mint,true);
      else{
        c.fillStyle=M.mint;c.font='22px system-ui';c.textAlign='center';
        c.fillText('按住 W 前进，再拖动鼠标转个弯',360,161);
      }
      add('p',usable?source.points.length+' 个采样点。金色虚线连接起点和终点。'+(art?'确认后会替换当前作品。':''):
        '足迹还太短。换个方向再走一段，让路线勾勒出轮廓。');
      const actions=add('div','','buttons');
      if(usable)button('闭合并送入画室','to-drawing',()=>{
        art=new Artwork(source);returnTo=index(key);draw();
      },actions,true);
      if(!s.ink)button('从脚下重新记录','clear-trail',()=>{s.clearTrail();go(index(key));},actions);
      button(s.ink?'返回画室':'继续漫游','cancel-capture',()=>go(index(key)),actions,!usable);
    }
    function review(){
      showArt('一条线的旅行');
      const row=add('div','','chapters');
      const sample=art||new Artwork(M.create(M.halls[index('pendulum')]).capture());
      const film=M.triptych(sample);
      row.append(film);
      add('p',art?(phase==='drawing'?'画室草稿已保留，播种后更新第三幅。':'作品已保留，可继续演化或走进这条线生成的森林。'):
        '选一段足迹、一笔画稿或双摆轨迹。用旋转的圆重画它，种进花园，再进入沿线生长的森林。');
      const shelf=add('div','','traces');
      for(const key of [...M.worlds,'fourier']){
        const s=stored.get(index(key));
        const source=s?.ink?s.ink().points:s?.trail;
        const ok=source?.length>1&&M.resample(source,192);
        const b=button('', 'source-'+key,()=>ok?take(key,s):go(index(key)),shelf);
        const canvas=add('canvas','','',b);canvas.width=220;canvas.height=100;
        const c=canvas.getContext('2d');
        if(ok){
          M.skyForArt(c,220,100,0);M.sketch(c,source,220,100,M.mint,true);
        }else M.draw(M.create(M.halls[index(key)]),M.frame(canvas,220,100,true));
        add('strong',M.sources[key],'',b);
        add('small',ok?'取用 '+source.length+' 点':key==='fourier'?'去画一笔 ↗':'去漫游 ↗','',b);
      }
      add('p','每个页面保留一件作品。原展品不变，刷新页面前请导出 JSON。','hint');
      const actions=add('div','','buttons');
      if(art)button('继续创作','resume-work',()=>phase==='drawing'?draw():phase==='park'?walkPark(park):grow(),actions,true);
      button(art?'重新取线':'从混沌摆开始','start-work',()=>go(index('pendulum')),actions,!art);
      if(M.labTrace)button('截取实验台摆迹','from-lab',()=>capture(M.labTrace),actions);
      button('导入作品','import-work',()=>input.click(),actions);
      const error=add('div','','warning');error.id='import-error';error.setAttribute('role','alert');
    }
    input.onchange=async()=>{
      const f=input.files[0],error=$('import-error');input.value='';
      if(!f||!error)return;
      try{
        if(f.size>65536)throw Error('请选择不超过 64 KiB 的作品。');
        const restored=Artwork.read(await f.text());
        if(!error.isConnected||!dialog.open)return;
        if(!state().work)returnTo=state().index;
        art=restored;grow();
      }catch(e){error.textContent=e.message;}
    };
    function capture(lab=null){
      const {scene,index:i}=state();
      showArt('01   截取轨迹');
      const canvas=preview('薄荷色为实测轨迹，金色虚线为闭合线');
      const track=add('div','','path');
      add('span','截取时长','',track);
      const options=[1,2,4,8],status=add('p',''),hint=add('p','金色虚线将用直线补齐首尾。原始轨迹单独保存。','hint');
      const actions=add('div','','buttons');
      let source;
      const accept=button('闭合并送入画室','to-drawing',()=>{
        art=new Artwork(source);returnTo=i;draw();
      },actions,true);
      button('继续观察','cancel-capture',()=>dialog.close(),actions);
      function select(sec){
        source=lab?{...lab,points:lab.points.slice(-1-sec*100)}:scene.capture(sec);
        const {points}=source,c=canvas.getContext('2d');
        M.skyForArt(c,720,318,0);
        const ok=points.length>=5&&M.resample(points,192);
        accept.disabled=!ok;
        if(ok)M.sketch(c,points,720,318,M.mint,true);
        status.textContent=ok?(lab?'实验台 '+(lab.side?'B':'A'):'薄荷色摆球')+'  ·  实取 '+((points.length-1)/100).toFixed(2)+' 秒  ·  '+points.length+' 点':
          '轨迹还不够长。请先播放双摆，等摆球移动后再截取。';
        if(art)hint.textContent='确认后将替换上次的创作副本。金色虚线为补齐首尾的线段。';
        [...track.querySelectorAll('button')].forEach((b,i)=>b.setAttribute('aria-pressed',options[i]===sec));
      }
      for(const sec of options)button(sec+' 秒','seconds-'+sec,()=>select(sec),track);
      select(4);
    }
    function draw(){
      phase='drawing';
      const s=art.drawing;
      const reset=()=>{s.v=18;s.adjust();s.t=0;s.original=true;draw();};
      enter('fourier',s,{
        question:'轮廓里的尖角，需要几个圆才能重现？',
        action:'对照原迹',hint:'拖动滑杆改变精度 · 切换虚线查看原始轮廓',
        try:'金色虚线是闭合后的摆迹。把频率项数从 3 调到 30，观察轮廓和误差的变化。'
      },'02 / 03','预览播种',leave,seedPreview,reset);
    }
    function seedPreview(){
      showArt('03   预览播种');
      const canvas=preview('轮廓映射为离散活格');
      let copies=art.copies,rule=art.rule;
      const shapes=add('div','','path choices'),rules=add('div','','path choices');
      add('span','旋转排布','',shapes);add('span','演化规则','',rules);
      M.symmetries.forEach(n=>button(n===1?'原形':n+' 重','copies-'+n,()=>{copies=n;input.oninput();},shapes));
      M.rules.forEach((v,i)=>button(['生命','高生命','种子'][i],'rule-'+i,()=>{rule=v;input.oninput();},rules));
      const scale=add('label','','seed-scale');
      scale.append('留边');
      const input=add('input','','',scale);
      input.id='margin';input.type='range';input.min=3;input.max=26;input.value=art.margin;
      const value=add('span','','',scale),info=add('p','');
      input.oninput=()=>{
        const margin=Number(input.value),seed=art.preview(margin,copies),c=canvas.getContext('2d');
        for(const b of shapes.querySelectorAll('button'))b.setAttribute('aria-pressed',b.id==='copies-'+copies);
        for(const b of rules.querySelectorAll('button'))b.setAttribute('aria-pressed',b.id==='rule-'+M.rules.indexOf(rule));
        M.skyForArt(c,720,318,2);M.mosaic(c,seed.data,720,318);
        value.textContent=margin+' 格';
        info.textContent=rule+'  ·  121 × 91  ·  '+seed.count+' 个活格  ·  '+seed.overlap+' 个重复采样点';
      };
      input.oninput();
      info.className='hint';
      const actions=add('div','','buttons');
      button('播种到新花园','to-garden',()=>{art.sow(Number(input.value),0,copies,rule);grow();},actions,true);
      button('返回画室','cancel-sow',()=>dialog.close(),actions);
    }
    function grow(){
      phase='garden';setPlaying(false);
      const reset=()=>{art.sow();grow();};
      enter('garden',art.garden,{
        formula:art.rule+'   ·   '+art.copies+' 重',story:'在环形边界上数八个邻居。B 列出空格出生所需的活邻居数，S 列出活格存活所需的邻居数。当前规则为 '+art.rule+'。',
        question:'这条线还能保留多少代？',action:'回到种子',
        hint:'播放或单步观察 · 最多保留 600 代 · 可导出三联画',
        try:'从第 0 代开始，比较轮廓的断裂和重组。回到种子可重复观察，不会修改原花园。'
      },'03 / 03','完成作品',draw,finish,reset);
    }
    function walkPark(scene){
      phase='park';park=scene;setPlaying(false);
      const back=()=>{grow();finish();};
      enter('forest',scene,{
        name:'线迹森林',question:'按播放沿线行走，或用 WASD 离开小径。',
        formula:'ℓₙ = ℓ₀ × 0.74ⁿ',action:'回到线头',
        story:'傅里叶重建的单条轮廓形成金色小径，花园中的活格位置决定树形。切换俯瞰，比较你走过的路和原来的线。',
        try:'调整分枝角改变树冠，按 V 俯瞰路线。自由行走会暂停导览，播放时从上一次的线路进度继续。'
      },'尾声','回到作品',back,back,()=>walkPark(M.artForest(art)));
    }
    function finish(){
      setPlaying(false);showArt('一条线的旅行 · 作品');
      const film=M.triptych(art);film.className='sample';$('content').append(film);
      add('p','沿重建曲线走进森林，树形由这一代的活格决定。导出 JSON 后可以重新进入这座森林。');
      const actions=add('div','','buttons');
      button('走进线迹森林','art-park',()=>walkPark(M.artForest(art)),actions,true);
      button('保存三联画 PNG','art-png',()=>film.toBlob(blob=>download('png',blob)),actions);
      button('导出 JSON','art-json',()=>download('json',new Blob([art.encode()],{type:'application/json'})),actions);
      button('返回展馆','art-leave',leave,actions);
    }
    $('journey').onclick=review;
    $('leave-work').onclick=leave;
    $('capture').onclick=()=>capture();
    $('trace').onclick=()=>take(state().hall.key,state().scene);
  };
})(window.MV);
