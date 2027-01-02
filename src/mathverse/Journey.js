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
  M.bindJourney=({state,go,visit,stored,setPlaying,handoff})=>{
    let art,phase,returnTo,park,previewOptions;
    const shelf=M.shelf();
    let timer;
    function save(force=true){
      if(!art)return;
      if(force){clearTimeout(timer);timer=null;}
      else{
        if(!timer)timer=setTimeout(()=>save(),750);
        return;
      }
      const status=shelf.save(art,phase,{returnTo,pose:phase==='park'?park.pose():undefined,
        preview:phase==='seed'?previewOptions:undefined});
      if(status)$('autosave').textContent=status;
    }
    M.flush=save;
    window.addEventListener('pagehide',()=>save());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
    dialog.addEventListener('close',()=>{
      if(!dialog.open&&(phase==='seed'||phase==='finish')&&state().work){
        phase=state().hall.key==='fourier'?'drawing':'garden';save();
      }
    });
    function start(source,i){
      save();shelf.begin();art=new Artwork(source);returnTo=i;draw();
    }
    function mix(source,i){
      M.mixing(M.voice(art.source),M.voice(source),s=>start(s,i),review);
    }
    function restore(row){
      try{
        const restored=shelf.restore(row);
        save();art=restored.art;park=restored.park;
        returnTo=M.halls[row.returnTo]?row.returnTo:index('fourier');
        shelf.begin(row);setPlaying(false);
        if(row.stage==='park')walkPark(park);
        else if(['drawing','seed'].includes(row.stage)){
          draw();if(row.stage==='seed')seedPreview(row.preview);
        }else{grow();if(row.stage==='finish')finish();}
      }catch(e){$('import-error').textContent=e.message;}
    }
    const input=$('open-work');
    function enter(key,scene,overrides,step,next,back,forward,reset){
      dialog.close();
      const i=index(key);
      visit(i,false,{scene,hall:{...M.halls[i],...overrides},label:step==='尾声'?'线迹森林':'独立作品  ·  '+step,step,next,back,forward,reset});
      save();
    }
    function leave(){
      save();dialog.close();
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
      add('p',usable?source.points.length+' 个采样点。金色虚线连接起点和终点。'+(art?'取线会新建一件作品。':''):
        '足迹还太短。换个方向再走一段，让路线勾勒出轮廓。');
      const actions=add('div','','buttons');
      if(usable)button('闭合并送入画室','to-drawing',()=>{
        start(source,index(key));
      },actions,true);
      if(usable&&art)button('与当前作品交织','mix-source',()=>mix(source,index(key)),actions);
      if(!s.ink)button('从脚下重新记录','clear-trail',()=>{s.clearTrail();go(index(key));},actions);
      button(s.ink?'返回展品':'继续漫游','cancel-capture',()=>go(index(key)),actions,!usable);
    }
    function review(){
      save();showArt('一条线的旅行');
      const row=add('div','','chapters');
      const rows=shelf.rows();
      let newest;
      if(!art&&rows.length){
        try{newest=shelf.restore(rows[0]).art;}catch{/* An older draft may still be readable. */}
      }
      const sample=art||newest||new Artwork(M.create(M.halls[index('pendulum')]).capture());
      const panels=add('div','','process',row);
      ['采集线条','旋转重建','元胞生长'].forEach((label,i)=>{
        const figure=add('figure','','',panels);
        const image=add('canvas','','',figure),c=image.getContext('2d');
        image.width=320;image.height=258;
        M.skyForArt(c,320,258,i);
        if(i===2)M.mosaic(c,sample.garden.grid.data,320,258);
        else M.sketch(c,i?sample.drawing.curve:sample.source.points,320,258,i?M.gold:M.mint,i===0);
        add('figcaption','0'+(i+1)+'　'+label,'',figure);
      });
      const notes=add('div','','notes',row);
      add('h3',art?'继续这件作品':newest?'上次的作品':'从一条线开始','',notes);
      add('p',art?'从下方选第二条线，点「与当前作品交织」，调整两条线的占比、起点和方向。':newest?'恢复上次进度，或把这条线带去其他展馆，和新的线条交织。':
        '记录足迹、手绘线条或截取摆迹。用旋转的圆重画它，再把它种进花园。','',notes);
      add('h3','从展馆取线','shelf-title');
      const traces=add('div','','traces');
      for(const key of [...M.worlds,'fourier','cube','post']){
        const s=stored.get(index(key));
        const source=s?.ink?s.ink().points:s?.trail;
        const ok=source?.length>1&&M.resample(source,192);
        const b=button('', 'source-'+key,()=>ok?take(key,s):go(index(key)),traces);
        const canvas=add('canvas','','',b);canvas.width=320;canvas.height=184;
        const c=canvas.getContext('2d');
        if(ok){
          M.skyForArt(c,320,184,0);M.sketch(c,source,320,184,M.mint,true);
        }else M.cover(canvas,M.halls[index(key)]);
        add('strong',M.sources[key],'',b);
        add('small',ok?'取用 '+source.length+' 点':key==='fourier'?'去画一笔 ↗':M.worlds.includes(key)?'去漫游 ↗':'去取线 ↗','',b);
      }
      const actions=add('div','','buttons',notes);
      if(art)button('继续创作','resume-work',()=>{
        if(phase==='park')walkPark(park);
        else if(phase==='drawing')draw();
        else if(phase==='seed'){draw();seedPreview(previewOptions);}
        else if(phase==='finish'){grow();finish();}
        else grow();
      },actions,true);
      else if(rows.length)button('恢复上次创作','resume-work',()=>restore(rows[0]),actions,true);
      if(art?.source.kind==='weave'){
        const s=art.source;
        button('重新交织','remix',()=>M.mixing(s.a,s.b,v=>start(v,returnTo),review,s),actions);
      }
      button(art?'重新取线':'从混沌摆开始','start-work',()=>go(index('pendulum')),actions,!art&&!rows.length);
      if(M.labTrace)button('截取实验台摆迹','from-lab',()=>capture(M.labTrace),actions);
      button('导入作品','import-work',()=>input.click(),actions);
      const shelfHead=add('div','','shelf-title');
      if(rows.length)add('h3','最近作品','',shelfHead);
      add('p',shelf.error||'本机自动保留最近 6 件作品。跨设备或长期收藏，请另存 JSON。','hint',shelfHead);
      const list=add('div','','drafts');
      for(const row of rows){
        const b=add('button','','',list);
        b.onclick=()=>restore(row);
        add('strong',M.sourceName(row.kind)+' · '+M.stages[row.stage],'',b);
        add('small',row.terms+' 项 · 第 '+row.generation+' 代　'+new Date(row.time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}),'',b);
      }
      const error=add('div','','warning');error.id='import-error';error.setAttribute('role','alert');
    }
    input.onchange=async()=>{
      const f=input.files[0],error=$('import-error');input.value='';
      if(!f||!error)return;
      try{
        if(f.size>65536)throw Error('请选择不超过 64 KiB 的作品。');
        const restored=Artwork.read(await f.text());
        if(!error.isConnected||!dialog.open)return;
        save();if(!state().work)returnTo=state().index;
        shelf.begin();art=restored;grow();
      }catch(e){error.textContent=e.message;}
    };
    M.receiveTrace=trace=>{
      M.labTrace=trace;
      // iframe 可在外层关闭后继续保有打开的对话框，重返时不能沿用旧预览。
      if(!dialog.open)return;
      const sample=dialog.querySelector('#trace-sample');
      if(sample?.dataset.source==='lab')trace?capture(trace):review();
      else if(sample)capture();
      else if(dialog.querySelector('#start-work'))review();
    };
    function capture(lab=null){
      const {scene,index:i}=state();
      showArt('01   截取轨迹');
      const canvas=preview('薄荷色为实测轨迹，金色虚线为闭合线');
      const track=add('div','','path');
      add('span','截取时长','',track);
      const options=[1,2,4,8],status=add('p','','trace-status');
      const slider=add('input','','trace-sample'),reading=add('p','','trace-reading');
      Object.assign(slider,{type:'range',id:'trace-sample',min:0,step:1});
      slider.dataset.source=lab?'lab':'exhibit';
      slider.setAttribute('aria-label','逐点核对摆迹，每点 0.01 秒，不改变截取终点');
      const details=add('details','','trace-settings');
      add('summary','核对参数与采样时刻','',details);
      const display=stored.get(index('pendulum'))?.settings;
      const angles=display?display.a+'° / '+Number(display.b.toFixed(2))+'°':'122° / 122.5°（默认）';
      const experiment=M.labTrace;
      add('p','展品首摆 '+angles+'，次摆 −10°，无推摆。取线只取薄荷色摆球。','',details);
      add('p',experiment?'实验台 '+(experiment.side?'B':'A')+' 侧首摆 '+experiment.angle+'°。'+
        (experiment.step===undefined?'旧摆迹只记录到 '+experiment.end.toFixed(2)+' 秒。':
          '次摆 '+experiment.second+'°，已推摆 '+experiment.pushes.length+' 次。只取该侧到第 '+experiment.step+' 步。'):
        '实验台默认首摆 120° / 120.1°，次摆 −10°，可推摆。先在双摆播放，再从「一条线的旅行」取线。','',details);
      add('p','两边都用等长 1 m、等质量 1 kg 的无阻尼双摆。每步 0.04 秒，RK4 积分 16 次，每 4 次记一点。原点在悬点，向右、向下为正。','',details);
      if(!lab&&experiment)button('改取实验台 '+(experiment.side?'B':'A')+' 侧','capture-lab',()=>capture(experiment),details);
      if(!lab&&display&&handoff){
        if(display.step<=1200&&Math.abs(display.b)<=180){
          button('替换双摆并复现第 '+display.step+' 步','trace-replay',()=>{
            save();dialog.close();handoff(display);
          },details);
        }else add('p','实验台上限为 1200 步，初角限于 ±180°。可在展品调整后重新释放。','',details);
      }
      const hint=add('p','金色虚线只补齐首尾。逐点查看不改变截取终点。','hint');
      const actions=add('div','','buttons');
      let source,usable;
      const accept=button('闭合并送入画室','to-drawing',()=>{
        start(source,i);
      },actions,true);
      const blend=art&&button('与当前作品交织','mix-source',()=>mix(source,i),actions);
      button('继续观察','cancel-capture',()=>dialog.close(),actions);
      function inspect(){
        const j=Number(slider.value),{points}=source,c=canvas.getContext('2d');
        const {time,step,quarter,point:[x,y]}=M.traceSample(source,j);
        M.skyForArt(c,720,318,0);
        if(usable){
          const path=M.sketch(c,points,720,318,M.mint,true);
          M.circle(c,...path[j],8,null,'#fff',3);
        }
        const clock='第 '+step+' 步'+(quarter?' + '+quarter+'/4':'');
        reading.textContent=clock+' · '+time.toFixed(2)+' 秒 · x '+x.toFixed(6)+'，y '+y.toFixed(6)+' m';
        slider.setAttribute('aria-valuetext',reading.textContent);
      }
      slider.oninput=inspect;
      function select(sec){
        source=lab?{...lab,points:lab.points.slice(-1-sec*100)}:scene.capture(sec);
        const {points,end}=source;
        usable=points.length>=5&&M.resample(points,192);
        accept.disabled=!usable;if(blend)blend.disabled=!usable;
        slider.max=points.length-1;slider.value=slider.max;
        slider.disabled=points.length<2;
        inspect();
        status.textContent=(lab?'实验台 '+(lab.side?'B':'A'):'薄荷色摆球')+'  ·  实取 '+((points.length-1)/100).toFixed(2)+' 秒  ·  '+points.length+' 点'+
          '  ·  '+M.traceSample(source,0).time.toFixed(2)+'–'+end.toFixed(2)+' 秒'+
          (usable?'':'。轨迹太短或末端静止，请先让摆球移动。');
        if(art)hint.textContent='取线会新建作品。金色虚线为补齐首尾的线段。';
        choices.forEach((b,i)=>b.setAttribute('aria-pressed',options[i]===sec));
      }
      const choices=options.map(sec=>button(sec+' 秒','seconds-'+sec,()=>select(sec),track));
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
    function seedPreview(options=art){
      phase='seed';
      showArt('03   预览播种');
      const canvas=preview('轮廓映射为离散活格');
      let copies=options.copies,rule=options.rule;
      const shapes=add('div','','path choices'),rules=add('div','','path choices');
      add('span','旋转排布','',shapes);add('span','演化规则','',rules);
      M.symmetries.forEach(n=>button(n===1?'原形':n+' 重','copies-'+n,()=>{copies=n;input.oninput();},shapes));
      M.rules.forEach((v,i)=>button(['生命','高生命','种子'][i],'rule-'+i,()=>{rule=v;input.oninput();},rules));
      const scale=add('label','','seed-scale');
      scale.append('留边');
      const input=add('input','','',scale);
      input.id='margin';input.type='range';input.min=3;input.max=26;input.value=options.margin;
      const value=add('span','','',scale),info=add('p','');
      input.oninput=()=>{
        const margin=Number(input.value),seed=art.preview(margin,copies),c=canvas.getContext('2d');
        for(const b of shapes.querySelectorAll('button'))b.setAttribute('aria-pressed',b.id==='copies-'+copies);
        for(const b of rules.querySelectorAll('button'))b.setAttribute('aria-pressed',b.id==='rule-'+M.rules.indexOf(rule));
        M.skyForArt(c,720,318,2);M.mosaic(c,seed.data,720,318);
        value.textContent=margin+' 格';previewOptions={margin,copies,rule};save();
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
      setPlaying(false);phase='finish';save();showArt('一条线的旅行 · 作品');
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
