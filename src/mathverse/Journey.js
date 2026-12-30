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
    let art,phase,returnTo;
    const input=$('open-work');
    function enter(key,scene,overrides,step,next,back,forward,reset){
      dialog.close();
      const i=index(key);
      visit(i,false,{scene,hall:{...M.halls[i],...overrides},label:'独立作品  ·  '+step,step,next,back,forward,reset});
    }
    function leave(){
      dialog.close();
      go(returnTo??index('pendulum'));
    }
    function review(){
      showArt('一条线的旅行');
      const row=add('div','','chapters');
      const sample=art||new Artwork(M.create(M.halls[index('pendulum')]).capture());
      const film=M.triptych(sample);
      row.append(film);
      add('p',art?'已保留当前作品。返回展馆后，可以从这里继续。导出 JSON 后可以在另一次参观时恢复。':
        '从混沌摆截一段轨迹，在傅里叶画室用旋转的圆重新画出轮廓，最后把它种进元胞花园。');
      add('p','创作使用独立副本。原来的画稿、花园和实验台棋盘都会保留。刷新页面前请导出作品。','hint');
      const actions=add('div','','buttons');
      if(art)button('继续创作','resume-work',()=>phase==='drawing'?draw():grow(),actions,true);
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
      const scale=add('label','','seed-scale');
      scale.append('留边');
      const input=add('input','','',scale);
      input.id='margin';input.type='range';input.min=3;input.max=26;input.value=art.margin;
      const value=add('span','','',scale),info=add('p','');
      input.oninput=()=>{
        const margin=Number(input.value),seed=art.preview(margin),c=canvas.getContext('2d');
        M.skyForArt(c,720,318,2);M.mosaic(c,seed.data,720,318);
        value.textContent=margin+' 格';
        info.textContent='121 × 91  ·  '+seed.count+' 个活格  ·  '+seed.overlap+' 个重复采样点';
      };
      input.oninput();
      add('p','按比例缩放，四舍五入到最近格点，用连续格线填补空隙。重叠格只种一次。','hint');
      const actions=add('div','','buttons');
      button('播种到新花园','to-garden',()=>{art.sow(Number(input.value));grow();},actions,true);
      button('返回画室','cancel-sow',()=>dialog.close(),actions);
    }
    function grow(){
      phase='garden';setPlaying(false);
      const reset=()=>{art.sow();grow();};
      enter('garden',art.garden,{
        question:'这条线还能保留多少代？',action:'回到种子',
        hint:'播放或单步观察 · 最多保留 600 代 · 可导出三联画',
        try:'从第 0 代开始，比较轮廓的断裂和重组。回到种子可重复观察，不会修改原花园。'
      },'03 / 03','完成作品',draw,finish,reset);
    }
    function finish(){
      setPlaying(false);showArt('一条线的旅行 · 作品');
      const film=M.triptych(art);film.className='sample';$('content').append(film);
      add('p','三联画记录原始摆迹、重建曲线和花园当前一代。JSON 可恢复并继续演化。');
      const actions=add('div','','buttons');
      button('保存三联画 PNG','art-png',()=>film.toBlob(blob=>download('png',blob)),actions,true);
      button('导出 JSON','art-json',()=>download('json',new Blob([art.encode()],{type:'application/json'})),actions);
      button('返回展馆','art-leave',leave,actions);
    }
    $('journey').onclick=review;
    $('leave-work').onclick=leave;
    $('capture').onclick=()=>capture();
  };
})(window.MV);
