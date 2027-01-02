/** 挑战卡桌面与移动界面。只通过 textContent 写入外部文本，盲测期间不渲染 B 侧读数。 */
(function(CA){
  'use strict';
  const $=id=>document.getElementById(id);
  const INKS=CA.plots.inks;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const motionPreference=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)');

  function mount(app){
    const dialog=$('challenge-window'),canvas=$('challenge-canvas');
    const tabs=[],tabBox=$('challenge-tabs');
    let cardId=CA.Challenge.cards[0].id,session=null,locked=false,guess=null,paused=false;
    let senderGuess=null,senderNote='',raf=null,token=0,pendingImport=null;
    // 只在进入追问后保留第一问的已提交现场。接力和本机完成标记均不包含推演结果。
    let first=null,invitation=false,comparisonStep=null;
    const source=()=>first?.session||session;
    const revealed=()=>locked&&(!isWitness()||!!witnessResult);
    const finished=()=>!!first&&revealed();
    // 两张混沌卡沿用盲猜时的普通模型入口，只有揭晓后才把答案所在步交给实验台。
    const chaosCard=()=>cardId==='pendulum-split'||cardId==='lorenz-threshold';
    const canOpenModel=()=>revealed()||(!first&&!isWitness()&&cardId!=='arrow-turn'&&(!session.recipe||chaosCard()));
    const temporary=new Map();
    const progressKey=()=>'oc-follow-up:v1:'+cardId+'/'+source().variant.key;
    function completed(){
      const key=progressKey();
      if(temporary.has(key))return temporary.get(key);
      try{return localStorage.getItem(key)==='1';}catch{return false;}
    }
    function markComplete(done){
      const key=progressKey();
      try{
        if(done)localStorage.setItem(key,'1');
        else localStorage.removeItem(key);
        temporary.delete(key);
      }catch{temporary.set(key,done);}
    }
    const reader=CA.fileIO.reader(65536,'挑战文件超过 64 KiB，已拒绝读取。');
    const board=new CA.WitnessBoard($('challenge-witness'));
    const isWitness=()=>cardId==='eca-witness';
    const blindText=$('challenge-blind').textContent,transportNote=$('challenge-transport-note').textContent;
    let witnessResult=null;
    const listen=$('challenge-listen');
    const player=new CA.FirePlayer(()=>{
      listen.disabled=!player.supported;
      listen.textContent=!player.supported?'无音频 · 可看相位图':player.failed?'音频未开启 · 重试':
        player.ctx?'停止试听 · M':locked?'听当前一圈':'听初态';
    });
    listen.onclick=async e=>{
      if(!dialog.open||cardId!=='fire-sync')return;
      if(player.ctx){player.close();return;}
      if(raf!==null)setText('challenge-status','揭晓已暂停，可拖动时间游标试听，或点「重播揭晓过程」。');
      stop();
      if(await player.enable(e))player.preview(session.frame(session.t),true);
    };
    dialog.onkeydown=e=>{
      // 从搜索按住回车进题时，后续重复事件不能直接提交默认预测。
      if(e.key==='Enter'&&e.repeat&&!window.OCKeys.blocked(e)&&e.target===$('challenge-guess-number')){
        e.preventDefault();return;
      }
      if(player.ctx&&CA.FireSound.shortcut(e)){
        e.preventDefault();player.close();
      }
    };
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)pause();});
    window.addEventListener('pagehide',()=>player.close());

    const setHidden=(el,on)=>{el.hidden=on;};
    const setText=(id,text)=>{const el=$(id);el.textContent=text;return el;};
    const noteValue=()=>String($('challenge-note').value||'').trim();

    for(const card of CA.Challenge.cards){
      const b=document.createElement('button');
      b.type='button';b.id='challenge-tab-'+card.id;b.textContent=card.name;
      b.className='challenge-tab';b.setAttribute('aria-pressed','false');
      b.onclick=()=>selectCard(card.id,'default');
      tabBox.append(b);tabs.push([card.id,b]);
      $('challenge-picker').add(new Option(card.name,card.id));
    }
    $('challenge-picker').onchange=e=>selectCard(e.target.value,'default');

    function showSelectedTab(){
      const [,button]=tabs.find(([id])=>id===cardId);
      button.scrollIntoView?.({block:'nearest',inline:'nearest'});
    }

    const timeUnit=id=>id==='life-split'||id==='l-system-count'?'代':id==='prime-count'?'圈':'步';
    function rebuildVariants(){
      const select=$('challenge-variant');
      select.replaceChildren();
      for(const v of first?[session.variant]:session.card.variants)select.add(new Option(v.label,v.key));
      select.value=session.variant.key;
      select.disabled=!!first;
    }

    function defaultGuess(card){
      return Math.round((card.min+card.max)/2/card.step)*card.step;
    }

    function selectCard(id,variantKey,incoming=null){
      const card=CA.Challenge.cards.find(c=>c.id===id);
      if(!card)return;
      const station=app.routes?.task;
      if(id!==cardId||station?.entry.startsWith('c:')&&station.variant!==variantKey)app.routes?.stop('challenge-window');
      first=null;invitation=!!incoming?.followUp;
      senderGuess=incoming?incoming.senderGuess:null;
      senderNote=incoming?incoming.note:'';
      $('challenge-note').value='';
      startRound(CA.Challenge.create(id,variantKey));
    }

    function startRound(next){
      stop();
      if(session&&isWitness()&&board.task)board.start(board.task,null);
      cardId=next.id;session=next;
      locked=false;guess=null;witnessResult=null;comparisonStep=null;
      resetImport();
      const card=session.card;
      const g=defaultGuess(card);
      $('challenge-guess').min=card.min;$('challenge-guess').max=card.max;$('challenge-guess').step=card.step;
      $('challenge-guess').value=g;
      $('challenge-guess-number').min=card.min;$('challenge-guess-number').max=card.max;$('challenge-guess-number').step=card.step;
      $('challenge-guess-number').value=first||['prime-count','network-cut','mobius-cut'].includes(cardId)?'':g;
      $('challenge-guess-number').placeholder=first?'再猜一次':cardId==='prime-count'?'几个质数':
        ['network-cut','mobius-cut'].includes(cardId)?card.min+' 至 '+card.max:'';
      $('challenge-guess-number').setAttribute('aria-label',first?'追问预测数值':'预测数值');
      $('challenge-guess-number').setAttribute('aria-describedby',first?'challenge-question challenge-change challenge-zero-label':'challenge-zero-label');
      setText('challenge-status','');
      sync();
    }

    function beginFollowUp(){
      if(first||!revealed())return;
      const next=CA.Challenge.followUp(cardId,session.variant.key);
      first={session,guess,trial:witnessResult?.trial};
      startRound(next);
      focusPrediction();
    }

    function focusPrediction(){
      // 窄屏先读条件，避免直接唤起软键盘。桌面可在新数值框接着输入。
      const focus=window.innerWidth<=980||window.innerHeight<620?$('challenge-heading'):$('challenge-guess-number');
      focus.focus({preventScroll:true});
      $('challenge-phase').scrollIntoView?.({block:'start'});
      focus.scrollIntoView?.({block:'nearest'});
    }

    function syncJSON(){
      $('challenge-json').value=CA.Challenge.serialize({
        cardId,variantKey:source().variant.key,senderGuess:first?first.guess:locked?guess:null,
        note:noteValue(),followUp:first||invitation?true:undefined
      });
    }

    function markDirection(){
      if(cardId!=='arrow-turn')return;
      const raw=String($('challenge-guess-number').value).trim(),sign=Math.sign(Number(raw));
      for(const [id,n] of [['cw',-1],['still',0],['ccw',1]])
        $('challenge-'+id).setAttribute('aria-pressed',String(!!raw&&sign===n));
    }

    function sync(){
      const card=session.card,construct=isWitness(),arrow=cardId==='arrow-turn';
      $('challenge-picker').value=cardId;
      for(const [id,b] of tabs)b.setAttribute('aria-pressed',String(id===cardId));
      setText('challenge-heading',card.name);
      setText('challenge-tag',card.tag);
      setText('challenge-question',session.question??card.question);
      setText('challenge-prompt',card.prompt);
      setText('challenge-variant-summary',session.variant.summary);
      setText('challenge-unit',card.unit);
      setText('challenge-zero-label',card.zeroLabel);
      rebuildVariants();
      $('challenge-clock').max=card.horizon;
      $('challenge-clock').disabled=!locked||construct;
      setHidden(canvas,construct&&locked);
      canvas.classList.toggle('arrow-diagram',arrow);
      setHidden($('challenge-direction'),!arrow);
      markDirection();
      setHidden($('challenge-witness'),!construct||!locked);
      setHidden($('challenge-transport'),construct);
      setHidden(listen,cardId!=='fire-sync');
      if(cardId==='fire-sync')player.onChange();
      setHidden($('challenge-open-model'),!canOpenModel());
      setText('challenge-lock',first?(construct?'锁定追问并重新构造':'锁定追问并揭晓'):construct?'锁定预测并动手构造':'锁定预测并揭晓');
      setText('challenge-blind',construct?'答案已遮住。锁定后在九格棋盘上点选种子，找到最小证人或摆出演示解后再核对预测。':blindText);
      setText('challenge-transport-note',construct?'':transportNote);
      const reproduce=locked&&cardId==='eca-difference';
      const replay=locked&&session.recipe;
      setText('challenge-open-model',arrow?'在双曲城市复现这条路径 ↗':replay?`替换${CA.models.get(card.modelId).name}并复现第 ${session.revealStep()} ${timeUnit(cardId)} ↗`:construct?'带着种子自由实验 ↗':reproduce?`替换 B 并复现第 ${session.variant.at} 步 ↗`:'在实验台打开对应模型 ↗');
      const cv=session.card.variants,vi=cv.findIndex(v=>v.key===source().variant.key);
      $('challenge-counter').textContent=(first?'换一组，从第一问开始 · ':'换一组：')+cv[(vi+1)%cv.length].label;
      $('challenge-replay').disabled=!locked||construct;
      updateReplay();
      setHidden($('challenge-predict-form'),locked);
      setHidden($('challenge-blind'),locked);
      setHidden($('challenge-result'),!revealed());
      $('challenge-guess').disabled=locked;
      $('challenge-guess-number').disabled=locked;
      $('challenge-lock').disabled=locked;

      const sb=$('challenge-sender-box'),sn=$('challenge-sender-note');
      sb.textContent=!first&&senderGuess!==null?`对方猜了 ${senderGuess} ${card.unit}。那是他的判断，请写下你自己的预测。`:'';
      sn.textContent=!first&&senderNote?'对方留言：“'+senderNote+'”':'';
      sb.hidden=!sb.textContent;sn.hidden=!sn.textContent;

      if(revealed()){
        const r=session.score(guess),ev=session.evaluate();
        setText('challenge-verdict',r.verdict);
        setText('challenge-score',r.text);
        setText('challenge-summary',ev.summary);
        setText('challenge-explain',ev.explain);
        setText('challenge-boundary','边界提醒：'+ev.boundary);
      }else for(const id of ['verdict','score','summary','explain','boundary'])setText('challenge-'+id,'');
      syncPair();
      syncJSON();
      syncProgress();
    }

    function syncPair(){
      const ready=revealed(),done=finished(),stored=completed(),local=temporary.has(progressKey());
      const phase=first?'追问':'第一问';
      dialog.dataset.round=first?'second':'first';
      setText('challenge-round',phase+' · '+(first?'2/2':'1/2'));
      setText('challenge-phase',phase+' · '+(done?'两问已揭晓':ready?'已揭晓':locked?'请构造':'独立预测'));
      setText('challenge-completion',stored?(local?'本页已完成 · 存储不可用':'本机已完成本组'):
        local?'仅本页重置 · 存储不可用':invitation?'两问接力':'');
      $('challenge-reset').hidden=!(stored||first||locked);
      $('challenge-reset').title='清除本组完成标记，从原来的第一问重新开始';
      $('challenge-relay-note').hidden=!first;
      const plan=first||ready?CA.Challenge.followUpPlan(cardId,source().variant.key):null;
      $('challenge-follow-box').hidden=!plan;
      setText('challenge-fixed',plan?.fixed||'');
      setText('challenge-change',plan?.change||'');
      $('challenge-follow').hidden=$('challenge-follow').disabled=!!first||!ready;
      setText('challenge-jump',done?'两问对照 ↓':'查看追问 ↓').hidden=!ready;
      $('challenge-comparison').hidden=!done;
      $('challenge-pair-controls').hidden=!done||isWitness();
      $('challenge-pair-clock').disabled=$('challenge-keyframes').disabled=!done||isWitness();
      setText('challenge-lesson',done?session.evaluate().lesson:'');
      if(!done){
        // 返回盲猜时清空前一局的文本、无障碍读数和画布。
        for(const side of ['first','second']){
          for(const field of ['label','score','answer','reading'])setText('challenge-'+side+'-'+field,'');
          const frame=$('challenge-'+side+'-frame');
          frame.removeAttribute('aria-label');
          frame.getContext('2d').clearRect(0,0,frame.width,frame.height);
        }
        setText('challenge-pair-time','');
        $('challenge-pair-clock').value=0;
        paintRange($('challenge-pair-clock'));
        $('challenge-pair-clock').removeAttribute('aria-valuetext');
        return;
      }
      showComparison(comparisonStep);
    }

    function showComparison(step){
      if(!finished())return;
      comparisonStep=step;
      const clock=$('challenge-pair-clock'),unit=timeUnit(cardId);
      const times=[];
      for(const [side,round] of [['first',first],['second',{session,guess,trial:witnessResult?.trial}]]){
        const s=round.session,score=s.score(round.guess);
        const prefix='challenge-'+side+'-',frame=$(prefix+'frame');
        const t=step??round.trial?.first.t??s.revealStep();
        const scene={...s,t};
        const reading=round.trial?'种子 '+round.trial.seed:liveMetricText(scene);
        times.push(t);
        setText(prefix+'label',s.variant.label);
        setText(prefix+'answer',s.evaluate().answerText);
        setText(prefix+'reading',reading);
        setText(prefix+'score','预测 '+round.guess+' '+s.card.unit+' · '+score.verdict);
        frame.setAttribute('aria-label',s.variant.label+' · '+reading);
        if(round.trial)CA.WitnessBoard.draw(frame,round.trial);
        else draw(scene,frame);
      }
      clock.max=session.horizon;
      clock.value=step??times[1];paintRange(clock);
      const label=step==null?(isWitness()?'首差':'关键帧')+' · 第一问第 '+times[0]+' '+unit+'，追问第 '+times[1]+' '+unit:
        '同步回看 · 第 '+step+' '+unit+'，判分仍取各自的关键帧。';
      setText('challenge-pair-time',label);
      clock.setAttribute('aria-valuetext',label);
    }

    function liveMetricText(session){
      const t=session.t,f=session.frame(t);
      if(session.id==='mobius-cut')return CA.mobius.progress(f);
      if(session.id==='network-cut')return (t?'删后':'原图')+' · '+f.components+' 分量 · '+f.value+' 桥 · '+
        f.graph.from+' → '+f.graph.to+(f.distance==null?' 不可达':' 最短 '+f.distance+' 步');
      if(session.id==='prime-count')return '第 '+t+' 圈 · 1–'+f.n+' · '+
        (f.total?'质数 '+f.count+' / '+f.total+' · '+(100*f.count/f.total).toFixed(2)+'%':'尚未出现函数值');
      if(session.id==='l-system-count')return '第 '+t+' 代 · '+(session.variant.event==='count'?
        f.count+' 段':'端点距离 '+CA.lsystemPlot.distance(f)+' 单位');
      if(session.id==='walk-return')return '第 '+t+' 步 · '+session.variant.measure+' '+f.count+' / 16 条';
      if(session.id==='arrow-turn')return (t===session.horizon?'回到 A · 闭路转角':'第 '+(f.index+1)+' 段 · 当前偏转')+' '+window.MV.transport.angleText(f.angle,true);
      if(session.id==='fire-sync')return `B 第 ${t} 步 · 集中度 ${f.order.toFixed(3)} · 闪光 ${f.flashes} · ${f.hz} Hz`;
      if(session.id==='brain-wave')return `B 第 ${t} 步 · 开 ${f.on} 格 · 濒死 ${f.dying} 格 · 出生邻数 ${session.variant.b}`;
      if(session.id==='life-split')return `第 ${t} 代：A 活格 ${f.popA}，B 活格 ${f.popB}，不同格数 ${f.diff}`;
      if(session.id==='pendulum-split')return `${t} 步（${(t*.04).toFixed(2)} 秒）· 末端间距 ${f.distance.toFixed(4)} m · B 能量漂移 ${f.drift.toExponential(2)} J`;
      if(session.id==='fish-order')return `${t} 步：A 侧 P=${f.a.P.toFixed(3)}、M=${f.a.M.toFixed(3)}；B 侧 P=${f.b.P.toFixed(3)}、M=${f.b.M.toFixed(3)}`;
      if(session.id==='sand-loss')return `B 第 ${t} 步 · 倾倒 ${f.value} 次，本步流失 ${f.stepLost} 粒。初始 ${f.initial} + 投入 ${f.added} = 存量 ${f.total} + 流失 ${f.lost}。`;
      if(session.id==='eca-difference')return `第 ${t} 步：规则 90 与 ${session.variant.b} 有 ${f.diff} 格不同（只计当前行）`;
      return `${t} 步（${(t/10).toFixed(1)} 时间单位）：B 内两轨当前间距 ${f.distance.toFixed(4)}`;
    }

    function paintRange(el){
      const lo=Number(el.min)||0,hi=Number(el.max)||1,v=Number(el.value)||0;
      const pct=hi>lo?Math.max(0,Math.min(100,(v-lo)/(hi-lo)*100)):0;
      el.style?.setProperty?.('--fill',pct.toFixed(2)+'%');
    }

    function syncProgress(){
      const t=session.t;
      $('challenge-clock').value=t;
      $('challenge-step-btn').disabled=isWitness()||!locked||t>=session.horizon;
      paintRange($('challenge-clock'));
      paintRange($('challenge-guess'));
      const unit=timeUnit(session.id);
      const position=`第 ${t} ${unit}`;
      $('challenge-clock').setAttribute('aria-valuetext',position);
      setText('challenge-step-label',locked?position:'初态预览 · '+position);
      setText('challenge-time-note',locked?`${t} / ${session.horizon} ${unit}`:'锁定后可回看');
      setText('challenge-step-btn',unit==='代'?'单步 · 一代':unit==='圈'?'单步 · 一圈':'单步');
      if(isWitness()){
        setText('challenge-live-metric',witnessResult?.text||'');
        const action=witnessResult?'最少 '+session.evaluate().answer+' 格':'动手构造';
        setText('challenge-step-label',locked?'预测 '+guess+' 格 · '+action:'先猜亮格数');
        canvas.setAttribute('aria-label',session.variant.summary+' · 锁定预测后编辑九格种子');
        if(!locked)draw();
        return;
      }
      const reading=locked?liveMetricText(session):'';
      setText('challenge-live-metric',reading);
      let detail=cardId==='fire-sync'?' · '+CA.fireChart.describe(session.frame(t).bins):'';
      if(cardId==='network-cut'){
        const graph=locked?session.frame(t).graph:session.before;
        detail=' · 无向边 '+graph.edges.map(e=>e.join('–')).join('、');
      }
      canvas.setAttribute('aria-label',(reading||'挑战初态 · '+session.variant.summary)+detail);
      draw();
    }

    function readGuess(){
      const raw=String($('challenge-guess-number').value).trim();
      if(!raw)return null;
      const n=Number(raw);
      return CA.Challenge.validGuess(session.card,n)?n:null;
    }

    function lock(){
      if(locked)return;
      const g=readGuess();
      if(g===null){
        setText('challenge-status','请输入允许范围内的预测数值，注意步长间隔。');
        $('challenge-guess-number').focus();
        $('challenge-guess-number').reportValidity?.();
        return;
      }
      guess=g;locked=true;session.seek(0);
      if(isWitness()){
        setText('challenge-status','预测已锁定。请点选种子，或逐级查看提示。');
        app.routes?.signal('construct');
        board.start(session.task,null,(trial,demo)=>{
          witnessResult={trial,text:'首次达成记录 · '+(demo?'演示种子':'你的最小证人')+' '+trial.seed+' · 第 '+trial.first.t+' 步分歧'};
          session.seek(trial.first.t);
          if(first)markComplete(true);
          sync();
          app.routes?.signal('c:'+cardId);
          setText('challenge-status','已验证最小证人，预测与实测见判分区。');
        });
      }else if(first)markComplete(true);
      sync();
      if(revealed())app.routes?.signal('c:'+cardId);
      // 先回到舞台，再由原生焦点滚动保证矮屏仍能看见操作目标。
      if(window.innerWidth<=980)dialog.querySelector('.challenge-body').scrollTop=0;
      if(isWitness())board.cells[4].focus();
      else {
        play();
        // 锁定后原表单会隐藏，把键盘送到能直接回看的时间轴。
        $('challenge-clock').focus();
      }
    }

    function updateReplay(){
      setText('challenge-replay',!locked?'锁定后重播':raf!==null?'暂停':paused?'继续':'重播揭晓过程');
    }
    function play(){
      const from=paused?session.t:0;
      stop();
      if(!locked||isWitness())return;
      const target=session.revealStep();
      const finish=()=>setText('challenge-status','已到关键帧。可拖动时间游标回看。');
      const preference=motionPreference();
      if(preference?.matches||target<=0){session.seek(target);syncProgress();finish();return;}
      setText('challenge-status','预测已锁定，正在从初态重播揭晓。');
      session.seek(from);syncProgress();
      const nowMs=()=>typeof performance!=='undefined'?performance.now():Date.now();
      const duration=clamp(target*22,1200,6500)*(target-from)/target,start=nowMs(),ticket=token;
      const tick=()=>{
        if(ticket!==token||!dialog.open)return;
        const ratio=preference?.matches?1:clamp((nowMs()-start)/duration,0,1);
        const next=Math.round(from+(target-from)*ratio);
        if(next!==session.t){session.seek(next);syncProgress();}
        if(ratio<1)raf=requestAnimationFrame(tick);
        else {raf=null;updateReplay();finish();}
      };
      raf=requestAnimationFrame(tick);
      updateReplay();
    }

    function stop(){
      player.close();
      token++;
      if(raf!==null){if(typeof cancelAnimationFrame==='function')cancelAnimationFrame(raf);raf=null;}
      paused=false;
      updateReplay();
    }
    function pause(){
      if(raf===null){player.close();return;}
      stop();
      paused=session.t<session.revealStep();
      updateReplay();
      setText('challenge-status','揭晓已暂停。可拖动游标回看，或继续播放。');
    }
    function seek(t){
      if(!locked||isWitness())return;
      const fromStep=document.activeElement===$('challenge-step-btn');
      stop();session.seek(t);syncProgress();
      setText('challenge-status','已暂停，可单步或重播揭晓过程。');
      if(fromStep&&$('challenge-step-btn').disabled)$('challenge-clock').focus();
    }

    function open(card,variant){
      app.lab.sound?.player.close();
      app.pause();
      if(card)selectCard(card,variant||'default');
      else if(!session)selectCard(cardId,'default');
      else {sync();}
      if(typeof dialog.showModal==='function')dialog.showModal();
      else {dialog.setAttribute('open','');dialog.open=true;}
      syncProgress();
      showSelectedTab();
      // 窄屏把演示舞台留在首屏，避免自动聚焦预测框把舞台滚出视口。
      if(window.innerWidth<=980){
        dialog.querySelector('.challenge-body').scrollTop=0;
        $('challenge-picker').focus({preventScroll:true});
      }else if(locked&&isWitness())board.cells[4].focus();
      else if(locked)$('challenge-clock').focus();
      else $('challenge-guess-number').focus();
    }

    function close(){
      app.routes?.stop('challenge-window');
      stop();resetImport();
      if(typeof dialog.close==='function')dialog.close();
      else {dialog.removeAttribute('open');dialog.open=false;}
      dialog.open=false;
      app.restoreWorkspace();
    }

    function resetImport(){
      reader.cancel();
      pendingImport=null;
      setHidden($('challenge-import-preview'),true);
      setText('challenge-pending-text','');
    }

    function previewImportText(text){
      resetImport();
      try{
        const data=CA.Challenge.read(text);
        const card=CA.Challenge.cards.find(c=>c.id===data.cardId);
        const variant=card.variants.find(v=>v.key===data.variantKey);
        pendingImport=data;
        setText('challenge-pending-text',`准备打开「${card.name} · ${variant.label}」${data.followUp?'两问接力，从第一问开始':''}${data.senderGuess!==null?`，对方预测 ${data.senderGuess} ${variant.unit??card.unit}`:''}。确认前不会替换当前挑战。`);
        setHidden($('challenge-import-preview'),false);
        setText('challenge-status','已解析挑战文件，等待确认。');
        $('challenge-import-preview').scrollIntoView?.({block:'nearest'});
        $('challenge-import-accept').focus();
        return true;
      }catch(e){
        setText('challenge-status',e.message||'挑战文件无效，已保留当前挑战。');
        return false;
      }
    }

    function acceptImport(){
      if(!pendingImport)return;
      const data=pendingImport;pendingImport=null;
      selectCard(data.cardId,data.variantKey,data);
      showSelectedTab();
      (window.innerWidth<=980?$('challenge-picker'):$('challenge-guess-number')).focus();
      setText('challenge-status','已打开朋友寄来的挑战，请先锁定你的预测。');
    }

    function cancelImport(){
      resetImport();
      ($('challenge-paste-box').open?$('challenge-read-text'):$('challenge-import-btn')).focus();
      setText('challenge-status','已取消导入，当前挑战保持不变。');
    }

    function syncJSONDraft(){if(session)syncJSON();}

    // 控件接线
    $('lab-challenge').onclick=()=>open();
    $('challenge-follow').onclick=beginFollowUp;
    $('challenge-jump').onclick=()=>{
      if(!revealed())return;
      const target=finished()?'challenge-comparison':'challenge-follow-box';
      $(finished()?'challenge-compare-title':'challenge-follow').focus({preventScroll:true});
      $(target).scrollIntoView({block:'nearest'});
    };
    $('challenge-reset').onclick=()=>{
      const key=source().variant.key;
      markComplete(false);
      selectCard(cardId,key);
      focusPrediction();
    };
    $('challenge-pair-clock').oninput=()=>showComparison(Number($('challenge-pair-clock').value));
    $('challenge-keyframes').onclick=()=>showComparison(null);
    $('challenge-close').onclick=close;
    dialog.oncancel=e=>{
      e.preventDefault();
      if(pendingImport){
        cancelImport();
      }else if($('challenge-paste-box').open){
        $('challenge-paste-box').open=false;
        $('challenge-paste-box').querySelector('summary')?.focus();
      }else close();
    };
    $('challenge-variant').onchange=()=>{const keepNote=$('challenge-note').value;selectCard(cardId,$('challenge-variant').value);$('challenge-note').value=keepNote;syncJSON();};
    $('challenge-predict-form').onsubmit=e=>{e?.preventDefault?.();lock();};
    $('challenge-lock').onclick=e=>{e?.preventDefault?.();lock();};
    $('challenge-guess').oninput=()=>{$('challenge-guess-number').value=$('challenge-guess').value;paintRange($('challenge-guess'));markDirection();};
    $('challenge-guess-number').oninput=()=>{if(String($('challenge-guess-number').value).trim()){$('challenge-guess').value=$('challenge-guess-number').value;paintRange($('challenge-guess'));}markDirection();};
    for(const [id,n] of [['cw',-1],['still',0],['ccw',1]])$('challenge-'+id).onclick=()=>{
      if(locked||cardId!=='arrow-turn')return;
      const slider=$('challenge-guess');
      slider.value=n*(Math.abs(Number(slider.value))||30);
      slider.oninput();
    };
    $('challenge-clock').oninput=()=>seek(Number($('challenge-clock').value));
    $('challenge-step-btn').onclick=()=>seek(session.t+1);
    $('challenge-replay').onclick=()=>raf!==null?pause():play();
    $('challenge-counter').onclick=()=>{
      const vs=session.card.variants,i=vs.findIndex(v=>v.key===source().variant.key);
      const next=vs[(i+1)%vs.length];
      selectCard(cardId,next.key);
      setText('challenge-status',`已切换到「${next.label}」。请先观察条件变化，再提交新的预测。`);
    };
    $('challenge-open-model').onclick=()=>{
      const modelId=session.card.modelId;
      if(!canOpenModel())return;
      close();
      if(cardId==='arrow-turn'){app.openArrow(session.variant.key);return;}
      if(modelId){
        if(!app.lab.active||app.lab.study?.id!==modelId)app.lab.open(modelId);
        if(locked&&isWitness()){
          const {a,b,limit}=session.variant;
          app.lab.dialog('witness',{a,b,limit,seed:board.seed});
        }else if(locked&&cardId==='eca-difference'){
          app.lab.install(new CA.Study('eca',{b:session.variant.b}),session.variant.at);
          app.lab.layout('both');
        }else if(locked&&session.recipe){
          const {study,step}=CA.Study.read(session.recipe);
          app.lab.install(study,step);
          if(cardId==='sand-loss')app.lab.fields.ledger.expand(true);
          if(cardId==='walk-return')app.lab.walk.showQuestion(session.variant);
          app.lab.layout(app.lab.narrow.matches?(cardId==='prime-count'?'a':'b'):'both');
          if(chaosCard())app.lab.readout.close(1);
        }
      }
      else {if(app.lab.active)app.lab.leave();if(app.mode!=='compare')app.changeMode('compare');}
      if(!app.lab.modal)app.focusWorkspace();
    };
    $('challenge-note').oninput=syncJSONDraft;
    $('challenge-export').onclick=()=>{
      syncJSON();
      CA.download(`oc-challenge-${cardId}-${source().variant.key}.json`,$('challenge-json').value,'application/json');
      setText('challenge-status',first?'已导出两问接力，只附第一问的预测。':locked?'已导出挑战（含你的预测），朋友导入后会先盲猜再看答案。':'已导出未附预测的挑战，朋友打开后先独立作答。');
    };
    $('challenge-copy').onclick=()=>{
      const text=$('challenge-json').value;
      const done=()=>setText('challenge-status','挑战 JSON 已复制。');
      if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(done,()=>{
        $('challenge-json').select?.();setText('challenge-status','已选中 JSON 文本，请手动复制。');
      });
      else {$('challenge-json').select?.();setText('challenge-status','当前环境未开放剪贴板，已选中 JSON 文本供手动复制。');}
    };
    $('challenge-import-btn').onclick=()=>$('challenge-upload').click?.();
    $('challenge-upload').onchange=e=>{
      const file=CA.fileIO.takeFile(e?.target||$('challenge-upload'));
      if(!file)return;
      resetImport();
      setText('challenge-status','正在读取挑战文件…');
      return reader.read(file,previewImportText,err=>setText('challenge-status',err.message||'读取文件失败。'));
    };
    $('challenge-paste').oninput=()=>{
      setText('challenge-status','文本已更改，请重新解析。');
      resetImport();
    };
    $('challenge-read-text').onclick=()=>previewImportText($('challenge-paste').value);
    $('challenge-import-accept').onclick=acceptImport;
    $('challenge-import-cancel').onclick=cancelImport;

    // 画布绘制：固定 960×600 逻辑坐标，按 DPR 缩放。
    function setupCtx(target){
      // 对照图使用固定分辨率，避免前一张九格证人的宽高比影响下一题。
      const main=target===canvas,rect=main?target.getBoundingClientRect():{};
      const w=rect.width||960,h=rect.height||600,dpr=main?(window.devicePixelRatio||1):1;
      const pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
      if(target.width!==pw||target.height!==ph){target.width=pw;target.height=ph;}
      const ctx=target.getContext('2d');
      ctx.setTransform(pw/960,0,0,ph/600,0,0);
      ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.font='16px system-ui,sans-serif';
      ctx.fillStyle='#0b141c';ctx.fillRect(0,0,960,600);
      return ctx;
    }

    function drawLife(ctx,session){
      const f=session.frame(session.t),n=session.w,cell=n===13?28:36,size=n*cell;
      const boxes=[{x:64,label:'A · '+session.variant.ruleA,data:f.a,pop:f.popA,color:INKS[0]},
        {x:496,label:'B · '+session.variant.ruleB,data:f.b,pop:f.popB,color:INKS[1]}];
      ctx.font='600 20px system-ui,sans-serif';
      for(const b of boxes){
        ctx.fillStyle=b.color;ctx.fillText(b.label,b.x,64);
        ctx.fillStyle='#132433';ctx.fillRect(b.x,86,size,size);
        ctx.fillStyle=b.color;
        for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(b.data[y*n+x])ctx.fillRect(b.x+x*cell+2,86+y*cell+2,cell-4,cell-4);
        if(locked){
          ctx.strokeStyle='#ffd166';ctx.lineWidth=2;
          for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(f.mask[y*n+x])ctx.strokeRect(b.x+x*cell+1,86+y*cell+1,cell-2,cell-2);
        }
        ctx.fillStyle='#b8cbd6';ctx.font='15px system-ui,sans-serif';
        ctx.fillText(locked?`活格 ${b.pop}`:'初态活格已固定',b.x,88+size+30);
        ctx.font='600 20px system-ui,sans-serif';
      }
      ctx.fillStyle='#8fa9b8';ctx.font='15px system-ui,sans-serif';
      ctx.fillText(locked?'金色方框标记两侧不同的格子；拖动下方时间游标逐代回看。':'B 侧差异读数已遮住。锁定预测后自动重播至首次分叉或第 12 代。',64,572);
    }

    function drawPendulum(ctx,session){
      const f=session.frame(session.t),scale=112;
      const panels=[{cx:245,pivotY:160,qa:f.qa,trail:f.trailA,color:INKS[0],label:'A · 首摆 120°'},
        {cx:715,pivotY:160,qa:f.qb,trail:f.trailB,color:INKS[1],label:'B · 首摆 '+session.variant.b+'°'}];
      ctx.font='600 18px system-ui,sans-serif';
      for(const p of panels){
        ctx.strokeStyle='#2c4557';ctx.lineWidth=1;ctx.strokeRect(p.cx-210,56,420,478);
        ctx.fillStyle=p.color;ctx.fillText(p.label,p.cx-185,88);
        const pt=(r,ang)=>[p.cx+r*Math.sin(ang),p.pivotY+r*Math.cos(ang)];
        ctx.strokeStyle=p.color;ctx.lineWidth=2;ctx.beginPath();
        p.trail.forEach((q,i)=>{const y=p.pivotY+q[1]*scale,x=p.cx+q[0]*scale;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.stroke();
        const [x1,y1]=pt(scale,p.qa[0]),[x2,y2]=[p.cx+(Math.sin(p.qa[0])+Math.sin(p.qa[1]))*scale,p.pivotY+(Math.cos(p.qa[0])+Math.cos(p.qa[1]))*scale];
        ctx.strokeStyle='#d8e6ef';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(p.cx,p.pivotY);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
        ctx.fillStyle=p.color;
        for(const [x,y] of [[p.cx,p.pivotY],[x1,y1],[x2,y2]]){ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();}
      }
      ctx.fillStyle='#b8cbd6';ctx.font='15px system-ui,sans-serif';
      const msg=locked?`当前末端间距 ${f.distance.toFixed(3)} m · 间距首次超过 0.5 m 为第 ${session.evaluate().answer||'—'} 步`:'末端轨迹与间距读数将在锁定后播放揭晓';
      ctx.fillText(msg,64,572);
    }

    function drawFish(ctx,session){
      const f=session.frame(session.t);
      const panels=[{x:50,data:f.a,label:'A · 对齐半径 22',color:INKS[0]},{x:500,data:f.b,label:'B · 对齐半径 115',color:INKS[1]}];
      const w=410,h=246,scale=w/500;
      ctx.font='600 18px system-ui,sans-serif';
      for(const p of panels){
        ctx.fillStyle='#10212c';ctx.fillRect(p.x,100,w,w*.6);
        ctx.strokeStyle='#2c4557';ctx.lineWidth=1;ctx.strokeRect(p.x,100,w,h);
        ctx.fillStyle=p.color;ctx.fillText(p.label,p.x,82);
        ctx.strokeStyle=p.color;ctx.lineWidth=2.2;ctx.beginPath();
        for(let i=0;i<session.count;i++){
          const x=p.data.data[i]*scale+p.x,y=p.data.data[i+session.count]*scale+100,a=p.data.data[i+2*session.count];
          const c=Math.cos(a)*5,s=Math.sin(a)*5;
          ctx.moveTo(x-c,y-s);ctx.lineTo(x+c,y+s);
          ctx.lineTo(x+.2*c-.55*s,y+.2*s+.55*c);
          ctx.moveTo(x+c,y+s);ctx.lineTo(x+.2*c+.55*s,y+.2*s-.55*c);
        }
        ctx.stroke();
        ctx.fillStyle='#b8cbd6';ctx.font='15px system-ui,sans-serif';
        ctx.fillText(locked?`P = ${p.data.P.toFixed(3)} · M = ${p.data.M.toFixed(3)}`:'P / M 读数已遮住',p.x,380);
        ctx.font='600 18px system-ui,sans-serif';
      }
      ctx.fillStyle='#8fa9b8';ctx.font='15px system-ui,sans-serif';
      ctx.fillText('箭头指向游动方向，A 为薄荷色，B 为琥珀色。第 120 步取样，锁定后可拖动回看。',50,572);
    }

    function drawLorenz(ctx,session){
      const f=session.frame(session.t);
      const px=x=>110+(x+25)/50*740,py=z=>510-(z+2)/56*440;
      ctx.strokeStyle='#22394a';ctx.lineWidth=1;ctx.strokeRect(110,70,740,440);
      const line=(pts,color)=>{ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.beginPath();pts.forEach(([x,z],i)=>{if(i)ctx.lineTo(px(x),py(z));else ctx.moveTo(px(x),py(z));});ctx.stroke();};
      line(f.polyB,INKS[1]);line(f.polyTwin,'#eef7ff');
      ctx.fillStyle=INKS[1];ctx.fillText('彩色：B 主轨道',130,96);
      ctx.fillStyle='#eef7ff';ctx.fillText('白色：初值仅多 0.0001 的轨道',290,96);
      ctx.fillStyle='#8fa9b8';ctx.font='15px system-ui,sans-serif';
      ctx.fillText(locked?`B 内两轨间距 ${f.distance.toFixed(4)}（阈值 1）`:'间距曲线读数已遮住。先预测它们何时分开。',110,572);
    }

    function drawEca(ctx,session){
      const {b,at,pattern}=session.variant,t=session.t;
      const f=session.frame(t),mid=f.a.length>>1,bit=parseInt(pattern,2);
      // 这几条规则都保留 000 → 0，32 步内中央 65 格之外始终为空。
      for(const [i,rule] of [CA.ruleAtlas.base,b].entries()){
        const x=i?524:46;
        ctx.fillStyle=INKS[i];ctx.font='600 27px system-ui,sans-serif';
        ctx.fillText((i?'B':'A')+' · 规则 '+rule,x,53);
        ctx.font='24px monospace';
        ctx.fillText(pattern+' → '+((rule>>bit)&1),x+260,53);
        ctx.fillStyle='#132636';ctx.fillRect(x,80,390,198);
        ctx.fillStyle=INKS[i];
        for(let n=0;n<=t;n++){
          const row=session.frame(n),cells=i?row.b:row.a;
          for(let k=0;k<65;k++)if(cells[mid-32+k])ctx.fillRect(x+6*k,80+n*6,6,6);
        }
        if(locked){
          ctx.strokeStyle='#eef7ff';ctx.lineWidth=1.5;
          ctx.strokeRect(x-2,80+t*6-1,394,8);
          ctx.fillStyle='#ffd166';
          for(let k=0;k<65;k++)if(f.a[mid-32+k]!==f.b[mid-32+k])ctx.fillRect(x+6*k,290,6,10);
        }
      }
      ctx.font='600 26px system-ui,sans-serif';ctx.fillStyle='#eef7ff';
      if(!locked){
        ctx.fillText('时间向下 · 两侧都从中央一格出发',46,366);
        ctx.fillStyle='#ffd166';
        ctx.fillText(`第 ${at} 步，同一列一亮一暗，算作一格不同。`,46,430);
        ctx.fillStyle='#a8c0d1';ctx.font='22px system-ui,sans-serif';
        ctx.fillText('锁定后，金色短线会标出当行不同的位置。',46,535);
        return;
      }
      ctx.fillText('第 '+t+' 步 · '+f.diff+' 格不同',46,356);
      ctx.fillStyle='#ffd166';ctx.font='22px system-ui,sans-serif';
      ctx.fillText('金色短线标出当行差异',658,356);
      // 每根柱子只统计该步，零值保留基线，竖线标出题目指定的取样时刻。
      for(let n=0;n<=session.horizon;n++){
        const x=46+n*26.5,h=n<=t?session.frame(n).diff*2.4:0;
        ctx.fillStyle=n===at?'#60502c':'#192e3c';ctx.fillRect(x,380,20,156);
        if(n<=t){ctx.fillStyle=n===t?'#ffd166':INKS[0];ctx.fillRect(x,536-Math.max(2,h),20,Math.max(2,h));}
        if(n%8===0){ctx.fillStyle='#b8cbd6';ctx.fillText(n+'',x,572);}
      }
    }

    function drawSand(ctx,session){
      const {t,variant}=session,f=session.frame(t),spec=CA.models.get('sand');
      const size=404,z=size/spec.size,left=44,top=98;
      const label=(text,x,y,color='#e7f0f7',font=30)=>{
        ctx.fillStyle=color;ctx.font='600 '+font+'px system-ui,sans-serif';ctx.fillText(text,x,y);
      };
      ctx.textAlign='left';
      label('B · '+(variant.closed?'封闭':'开放')+'边界',left,63,INKS[1],35);
      // 沿用实验台的沙纹和落点坐标。盲测只绘初态，右侧不读取未来步。
      const p={z,x0:left+size/2,y0:top+size/2,screen:(x,y)=>[left+(x+.5)*z,top+(y+.5)*z]};
      CA.pulses.sand(canvas,{g:ctx,w:960,h:600},{spec},f,1,{layer:0},p);
      ctx.lineWidth=3;ctx.strokeStyle=variant.closed?'#c4d9ec':'#ff9989';
      ctx.setLineDash(variant.closed?[]:[9,8]);ctx.strokeRect(left,top,size,size);ctx.setLineDash([]);
      const [x,y]=p.screen(f.center%spec.size,Math.floor(f.center/spec.size));
      ctx.strokeStyle='#fff';ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.stroke();
      label('白圈为落点 · 右移 '+variant.b+' 格',left,560,'#bed1e3',27);
      label('初始 '+f.initial+' 粒',501,68);
      label('当前存量',501,150,'#bed1e3');
      label(f.total+' 粒',501,206,INKS[1],43);
      label('累计流失',501,291,'#bed1e3');
      label(locked?f.lost+' 粒':'？ 粒',501,349,'#ff9989',43);
      ctx.fillStyle='#ff9989';ctx.fillRect(501,386,411,18);
      ctx.fillStyle=INKS[1];ctx.fillRect(501,386,411*f.total/f.initial,18);
      label(locked?'倾倒 '+f.value+' 次':'先猜前 8 步',501,482);
      label(locked?'本步流失 '+f.stepLost+' 粒':'共流失多少粒？',501,542);
    }

    function drawArrow(ctx,session){
      const M=window.MV,T=M.transport,{options,path}=session,pose=session.frame(session.t);
      M.drawTransport(ctx,600,600,path,pose,options);
      const x=780,y=235,r=103;
      ctx.save();ctx.textAlign='center';ctx.lineCap=ctx.lineJoin='round';
      const label=(s,v,size,color='#cbdce4')=>{
        ctx.font='600 '+size+'px system-ui,sans-serif';ctx.fillStyle=color;ctx.fillText(s,x,v);
      };
      label(session.variant.label,63,30);
      const polar=(a,d)=>[x+d*Math.cos(a),y-d*Math.sin(a)];
      M.circle(ctx,x,y,r,'#102638','#416276',2);
      for(let i=0;i<24;i++){
        const a=i*M.tau/24;
        M.line(ctx,[polar(a,r),polar(a,r-(i%6?6:14))],'#92b5c8',2);
      }
      ctx.setLineDash([6,7]);M.line(ctx,[[x,y],polar(0,r)],M.gold,4);ctx.setLineDash([]);
      const a=pose.angle;
      M.line(ctx,[[x,y],polar(a,79)],M.mint,6);
      M.line(ctx,[polar(a-.21,58),polar(a,79),polar(a+.21,58)],M.mint,6);
      M.circle(ctx,x,y,7,M.mint);
      label(locked?(pose.t===1?'闭路转角':'当前偏转'):'回到 A 时',401,30);
      label(locked?T.angleText(a,true):'转过多少度？',461,locked?49:36,M.mint);
      label(locked?(path.angles.length?'角亏 '+T.angleText(path.defect):'原路折返'):'逆时针为正',539,29,M.gold);
      ctx.restore();
    }

    function drawFire(ctx,session){
      const {t,variant}=session,row=session.frame(t);
      const text=(str,x,y,px=29,color='#c2d5df')=>{
        ctx.font='600 '+px+'px system-ui,sans-serif';ctx.fillStyle=color;ctx.fillText(str,x,y);
      };
      text('B · '+variant.label,42,62,36,'#ebf6fc');
      text('脉冲 '+variant.b.toFixed(2),725,61,30,INKS[1]);
      text('相位分布 · 24 格',42,123);
      text('峰值 '+Math.max(...row.bins)+' 只',713,123,27,'#bce980');
      CA.fireChart.bars(ctx,row.bins,42,147,876,208);
      text('0',42,396);text('半圈',444,396);text('一圈',852,396);
      text(locked?'集中度 '+row.order.toFixed(3)+'   ·   闪光 '+row.flashes+'   ·   '+row.hz+' Hz':'首次同步在第几步？',42,480,34,'#e4f9c9');
      text('阈值 0.90',766,480,28,INKS[1]);
      ctx.fillStyle='#294358';ctx.fillRect(42,516,876,25);
      if(locked){ctx.fillStyle='#bce980';ctx.fillRect(42,516,876*row.order,25);}
      ctx.fillStyle=INKS[1];ctx.fillRect(828,503,4,51);
    }

    function drawBrain(ctx,session){
      const {t,variant}=session,f=session.frame(t),size=CA.models.get('brain').size;
      const text=(value,x,y,color='#e7f0f7',px=29)=>{
        ctx.fillStyle=color;ctx.font='600 '+px+'px system-ui,sans-serif';ctx.fillText(value,x,y);
      };
      text('B · '+CA.models.get('brain').labels[variant.start],34,46,INKS[1],33);
      CA.brainView.grid(ctx,f,{size,x:34,y:68,z:23,offset:(size-21)/2,count:21});
      text('中央 21 × 21 格',34,587,'#bed1e3',24);
      text('出生条件',565,88,'#9db3c7',25);
      text('恰好 '+variant.b+' 个开邻',565,140);
      text('开 → 濒死 → 关',565,205,'#dae5f4');
      text('紫框有一步不应期',565,248,'#c6adff',26);
      text(locked?'第 '+t+' 步':'第 8 步预测',565,340,'#9db3c7',27);
      text(locked?f.on+' 个开格':'？ 个开格',565,420,'#6ff2ce',53);
      text(locked?f.dying+' 个濒死格':'只数实心青格',565,483,'#c6adff',31);
      text(locked?'拖动时间轴逐步看':'锁定预测后揭晓',565,550,'#bed1e3',25);
    }

    function drawWalk(ctx,session){
      const {t,variant}=session,{routes,count}=session.frame(t);
      ctx.textAlign='left';
      ctx.font='600 34px system-ui,sans-serif';
      ctx.fillStyle='#e1edf3';ctx.fillText(locked?'第 '+t+' 步 · '+variant.measure:variant.label,38,50);
      ctx.fillStyle=INKS[0];ctx.fillText((locked?count:'？')+' / 16 条',740,50);
      for(const [i,{points,hit}] of routes.entries()){
        const left=37+i%4*224,mid=130+Math.floor(i/4)*116;
        const on=locked&&hit,tone=on?INKS[0]:'#94aebd';
        ctx.fillStyle=on?'#163e38':'#152635';ctx.fillRect(left,mid-53,213,106);
        if(on){
          ctx.lineWidth=3;ctx.strokeStyle=tone;ctx.strokeRect(left,mid-53,213,106);
        }
        CA.plots.line(ctx,'#607d8f',[[left+13,mid],[left+198,mid]],2);
        const x=n=>left+26+n*42,y=v=>mid-11*v;
        if(locked)CA.plots.line(ctx,tone,points.map((v,n)=>[x(n),y(v)]),4);
        ctx.fillStyle=on?INKS[0]:INKS[1];ctx.beginPath();ctx.arc(x(t),y(points[t]),7,0,2*Math.PI);ctx.fill();
      }
      ctx.font='26px system-ui,sans-serif';ctx.fillStyle='#c4d8e8';
      ctx.fillText(locked?'中线为 0，青框标出符合条件的路径。向上为右移，向下为左移。':'每格一条路径，从中线 0 出发。锁定后逐步展开。',38,579);
    }

    function drawWitness(ctx,session){
      const {a,b,limit}=session.variant;
      ctx.textAlign='center';
      ctx.font='600 36px system-ui,sans-serif';
      ctx.fillStyle='#eef7ff';ctx.fillText('同一颗种子 · 九个开关',480,92);
      for(let i=0;i<9;i++){
        const x=80+90*i;
        ctx.fillStyle='#1c3549';ctx.fillRect(x,150,80,80);
        ctx.fillStyle='#afc5d8';ctx.fillText('?',x+40,202);
      }
      ctx.lineWidth=3;
      for(const [i,rule] of [a,b].entries()){
        const x=i?700:260;
        ctx.strokeStyle=ctx.fillStyle=INKS[i];
        ctx.beginPath();ctx.moveTo(480,250);ctx.lineTo(x,308);ctx.lineTo(x,340);ctx.stroke();
        ctx.fillText((i?'B':'A')+' · 规则 '+rule,x,400);
      }
      ctx.fillStyle='#ffd166';ctx.fillText(limit===1?'第 1 步就要不同':'第 1 到 8 步之间不同一次即可',480,515);
      ctx.textAlign='left';
    }

    function drawMobius(ctx,scene){
      const f=scene.frame(scene.t),M=CA.mobius;
      ctx.save();ctx.translate(30,72);
      CA.mobiusPlot.paint({g:ctx,w:900,h:440},f,1,{blind:!locked});
      ctx.restore();
      ctx.fillStyle='#e0f4fa';ctx.font='600 30px system-ui,sans-serif';
      ctx.fillText('纸带    /    '+M.twist(f.n)+'    ·    '+M.position(f.cut)+'剪',42,55);
      ctx.fillStyle='#ffda8f';ctx.font='26px system-ui,sans-serif';
      ctx.fillText(locked?M.progress(f):scene.variant.summary,42,558,872);
    }

    function drawNetwork(ctx,scene){
      const {variant:v,cut}=scene,which=v.event==='which';
      const f=locked?scene.frame(scene.t):{graph:scene.before};
      ctx.save();ctx.translate(34,92);
      CA.networkPlot.paint({g:ctx,w:494,h:414},f,0,{challenge:true,blind:!locked,marked:(!which&&!scene.t)?cut.join('–'):null});
      ctx.restore();
      ctx.font='bold 32px system-ui,sans-serif';ctx.fillStyle='#e5f4fa';
      ctx.fillText('网络断边    /    '+v.label,38,55);
      ctx.fillStyle='#ffd599';ctx.font='bold 30px system-ui,sans-serif';
      ctx.fillText(which?'哪条边是桥？':'删除 '+cut.join('–'),562,155);
      ctx.font='26px system-ui,sans-serif';ctx.fillStyle='#d4e5f1';
      const lines=which?[...scene.options.map((edge,i)=>(i+1)+'   '+edge.join('–')),'0   都不会断网']:
        v.event==='distance'?['从 1 走到 3','最少经过几条边？']:['1  会断网','0  仍然连通'];
      lines.forEach((text,i)=>ctx.fillText(text,562,207+i*41));
      if(locked){
        ctx.fillStyle='#98f4db';
        ctx.fillText(scene.t?'已删 '+cut.join('–'):'原始网络',562,411);
        ctx.fillText(f.components+' 个分量 · '+f.unreachable+' 对不可达',562,455);
        ctx.fillText(liveMetricText(scene),38,564);
      }else{
        ctx.fillStyle='#b3cad9';ctx.fillText('锁定后查看删边前后与最短路',38,564);
      }
    }

    function drawPrime(ctx,scene){
      const {variant:v,config:c}=scene,S=CA.primeSpiral;
      const frame=locked?scene.frame(scene.t):null;
      ctx.save();ctx.translate(36,76);
      if(frame)CA.spiralPlot.paint({g:ctx,w:490,h:450},frame.n,c,0);
      else{
        // 只画条件。统一的中性底色不透露质数所在的位置。
        ctx.font='600 20px ui-monospace,monospace';ctx.textAlign='center';
        for(let k=1;k<=Math.min(c.upper,121);k++){
          const {x,y}=S.point(k),a=245+40*x,b=225-40*y;
          ctx.fillStyle=(v.event==='rise'&&x===y||v.event==='fall'&&x===-y)?'#664b79':'#203545';
          ctx.fillRect(a-19,b-19,38,38);
          ctx.fillStyle='#dae7ee';ctx.fillText(k,a,b+7);
        }
      }
      ctx.restore();
      ctx.fillStyle='#ddf4fb';ctx.font='600 31px system-ui,sans-serif';
      ctx.fillText('乌拉姆螺旋    /    '+v.label,40,53);
      ctx.fillStyle='#bccee0';ctx.font='26px system-ui,sans-serif';
      ctx.fillText(v.event==='euler'?'n² + n + 41':'1 在中心，2 在右侧',554,170);
      ctx.fillText(v.event==='euler'?'n 从 0 到 '+v.limit:'沿逆时针方向填写',554,212);
      if(frame){
        ctx.fillStyle=INKS[0];ctx.font='600 43px system-ui,sans-serif';
        ctx.fillText(frame.total?frame.count+' / '+frame.total:'—',554,309);
        ctx.font='25px system-ui,sans-serif';
        ctx.fillText('质数个数 / 所选总数',554,351);
        if(v.event==='euler'&&frame.values.length){
          const k=frame.values.at(-1),j=frame.values.length-1;
          ctx.fillStyle=S.isPrime(k)?'#e1c3ff':'#ff9c89';
          ctx.fillText('n = '+j+'    →    '+k,554,426);
          ctx.fillText(S.isPrime(k)?'质数':S.factors(k).parts.join(' × '),554,468);
        }
      }else{
        ctx.fillStyle='#ffd88c';ctx.fillText('先猜质数个数',554,320);
        ctx.fillText('锁定后逐圈揭晓',554,365);
      }
      ctx.font='24px system-ui,sans-serif';
      ctx.fillText(locked?liveMetricText(scene):v.event==='euler'?'左图预览整数的排列方式，锁定后标出函数值。':'锁定前只显示位置与整数。',40,570);
    }

    function drawGrammar(ctx,scene){
      const {variant:v,t}=scene;
      ctx.save();ctx.translate(40,92);
      CA.lsystemPlot.paint({g:ctx,w:880,h:395},scene.frame(t),1);
      ctx.restore();
      ctx.fillStyle='#e0f4fa';ctx.font='600 30px system-ui,sans-serif';
      ctx.fillText('公理 '+v.axiom+'    ·    F → F+F--F+F    ·    '+v.angle+'°',44,57);
      ctx.fillStyle='#ffda8f';ctx.font='27px system-ui,sans-serif';
      ctx.fillText(locked?liveMetricText(scene):'第 0 代 · 观察公理，锁定预测后逐代展开',44,554);
    }

    function draw(scene=session,target=canvas){
      const ctx=setupCtx(target);
      if(scene.id==='life-split')drawLife(ctx,scene);
      else if(scene.id==='pendulum-split')drawPendulum(ctx,scene);
      else if(scene.id==='fish-order')drawFish(ctx,scene);
      else if(scene.id==='eca-difference')drawEca(ctx,scene);
      else if(scene.id==='sand-loss')drawSand(ctx,scene);
      else if(scene.id==='brain-wave')drawBrain(ctx,scene);
      else if(scene.id==='fire-sync')drawFire(ctx,scene);
      else if(scene.id==='arrow-turn')drawArrow(ctx,scene);
      else if(scene.id==='walk-return')drawWalk(ctx,scene);
      else if(scene.id==='l-system-count')drawGrammar(ctx,scene);
      else if(scene.id==='mobius-cut')drawMobius(ctx,scene);
      else if(scene.id==='network-cut')drawNetwork(ctx,scene);
      else if(scene.id==='prime-count')drawPrime(ctx,scene);
      else if(scene.id==='eca-witness')drawWitness(ctx,scene);
      else drawLorenz(ctx,scene);
    }

    const hash=window.location?.hash;
    if(hash==='#challenges')open();
    else if(hash?.startsWith('#challenges/')){
      const id=hash.slice('#challenges/'.length);
      open(CA.Challenge.cards.some(c=>c.id===id)?id:null);
    }
    return {open,close,pause,selectCard,get session(){return session;},get locked(){return locked;},previewImportText};
  }

  CA.mountChallenges=mount;
})(window.CA=window.CA||{});
