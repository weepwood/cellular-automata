/** 图鉴与挑战卡共用的九格种子编辑器。每次改动立即重绘全部九行。 */
(function(CA){
  'use strict';
  const {width,horizon,empty}=CA.Witness;
  const [inkA,inkB]=CA.plots.inks;
  const single='000010000';
  function node(parent,tag,cls,text=''){
    const el=document.createElement(tag);
    el.className=cls;el.textContent=text;
    parent.append(el);
    return el;
  }
  function button(parent,cls,text,click){
    const el=node(parent,'button',cls,text);
    el.type='button';el.onclick=click;
    return el;
  }

  // 同一步只标出第一次分歧的所有格子，虚框回溯最左分歧格的上一行输入。
  function draw(canvas,trial){
    const ctx=canvas.getContext('2d'),step=40;
    ctx.fillStyle='#08131f';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.font='600 24px system-ui,sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    const first=trial?.first;
    for(let t=0;t<=horizon;t++){
      const y=10+t*step;
      if(first?.t===t){
        ctx.fillStyle='#483823';ctx.fillRect(0,y,canvas.width,step);
      }
      ctx.fillStyle=first?.t===t?'#ffd166':'#8aa5ba';
      ctx.fillText(String(t),420,y+20);
      for(const [key,origin,ink] of [['a',10,inkA],['b',470,inkB]]){
        const row=trial?.rows[t];
        for(let i=0;i<width;i++){
          const x=origin+i*step;
          ctx.fillStyle=row?.[key][i]?ink:(t===0?'#254056':'#142839');
          ctx.fillRect(x+3,y+3,34,34);
          if(first?.t===t&&row.diff.includes(i)){
            ctx.strokeStyle='#ffd166';ctx.lineWidth=4;ctx.strokeRect(x+2,y+2,36,36);
          }
        }
        if(first&&t===first.t-1){
          const x=origin+(first.x-1)*step;
          ctx.setLineDash([7,4]);ctx.strokeStyle='#eef7ff';ctx.lineWidth=3;
          ctx.strokeRect(Math.max(origin,x),y,first.x===0||first.x===width-1?80:120,step);
          ctx.setLineDash([]);
        }
      }
    }
  }

  class WitnessBoard {
    static draw(canvas,trial){
      canvas.width=840;canvas.height=380;
      draw(canvas,trial);
    }
    constructor(host){
      host.className='witness-board';
      this.goal=node(host,'div','witness-goal');
      const top=node(host,'div','witness-top');
      this.count=node(top,'strong','witness-count');
      const presets=node(top,'div','witness-presets');
      this.clear=button(presets,'witness-clear','清空',()=>this.play(empty));
      button(presets,'witness-single','单点',()=>this.play(single));
      button(presets,'witness-double','相邻两格',()=>this.play('000011000'));
      button(presets,'witness-random','随机',()=>this.play(Math.floor(Math.random()*2**width).toString(2).padStart(width,'0')));
      const strip=node(host,'div','witness-seed');
      strip.setAttribute('role','group');strip.setAttribute('aria-label','点选初始亮格，1 为亮，0 为暗');
      this.cells=Array.from({length:width},(_,i)=>button(strip,'','0',()=>{
        const s=this.seed;
        this.play(s.slice(0,i)+(s[i]==='1'?'0':'1')+s.slice(i+1));
      }));
      strip.onkeydown=e=>{
        if(window.OCKeys.blocked(e))return;
        const i=this.cells.indexOf(e.target);
        if(i<0)return;
        const next={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:width-1};
        if(!Object.hasOwn(next,e.key))return;
        e.preventDefault();
        this.cells[Math.max(0,Math.min(width-1,next[e.key]))].focus();
      };
      const labels=node(host,'div','witness-labels');
      this.left=node(labels,'strong','');
      node(labels,'span','','步 ↓');
      this.right=node(labels,'strong','');
      this.canvas=node(host,'canvas','witness-scene');
      this.canvas.width=840;this.canvas.height=380;
      this.canvas.setAttribute('role','img');
      const info=node(host,'div','witness-feedback');
      info.setAttribute('role','status');info.setAttribute('aria-atomic','true');
      this.verdict=node(info,'strong','witness-verdict');
      this.detail=node(info,'div','witness-detail');
      this.proof=node(info,'div','witness-proof');
      const help=node(host,'div','witness-help');
      this.hint=button(help,'witness-hint','提示方向',()=>this.advanceHint());
      this.clue=node(help,'span','witness-clue');
      this.clue.setAttribute('aria-live','polite');
    }

    start(task,seed,onSolved){
      this.task=task;
      this.onSolved=onSolved;
      this.level=0;
      this.hint.hidden=!task.best;
      this.hint.textContent='提示方向';
      this.clue.textContent=task.best?'金框标出首差格，虚框标出最左首差格的来源。':'相同的规则对任何共同初态都会逐步一致。';
      this.left.textContent='A · 规则 '+task.a;
      this.right.textContent='B · 规则 '+task.b;
      this.goal.textContent='用最少的亮格让两侧'+(task.limit===1?'第一步就不同':'在 8 步内不同')+'。点格子改种子，盘外恒为 0。';
      this.play(seed);
    }

    play(seed,demo=false){
      // 挑战锁定后等第一次操作。空盘本身也可能是答案，需要显式点「试空盘」。
      this.seed=seed??empty;
      const trial=seed==null?null:this.task.trySeed(seed);
      this.clear.textContent=trial?'清空':'试空盘';
      this.cells.forEach((b,i)=>{
        const on=this.seed[i]==='1';
        b.textContent=this.seed[i];
        b.setAttribute('aria-label','第 '+(i+1)+' 格，'+(on?'亮':'暗'));
        b.setAttribute('aria-pressed',String(on));
      });
      this.count.textContent='种子 · '+(trial?.count??0)+' 格亮';
      draw(this.canvas,trial);
      let title='轮到你了',detail='点亮种子，或点「试空盘」验证零亮格。';
      const first=trial?.first;
      if(!this.task.best){
        title='相同规则 · 无证人';
        detail='试着只改一个规则编号，再比较同一颗种子。';
      }else if(first){
        const {t,x,neighborhood,a,b}=first;
        const cells=trial.rows[t].diff.map(i=>i+1).join('、');
        detail='第 '+t+' 步首次不同，第 '+cells+' 列。第 '+(x+1)+' 列上方为 '+neighborhood+'，A → '+a+'，B → '+b+'。';
        if(!trial.success)title='分歧来晚了 · 目标是第 1 步';
        else if(trial.minimal)title=(demo?'最小解演示':'★ 找到最小证人！')+' · '+trial.count+' 格亮';
        else title='✓ 找到证人 · '+trial.count+' 格亮，还能更少';
      }else if(trial){
        title='8 步内仍然相同 · '+trial.count+' 格亮';
        detail='这颗种子尚未触发有分歧的邻域。试试移动亮格，或换个间距。';
      }
      this.verdict.textContent=title;
      this.detail.textContent=detail;
      this.proof.textContent=trial?.minimal?this.explain():'';
      this.verdict.dataset.state=trial?.minimal?'best':trial?.success?'found':'open';
      this.canvas.setAttribute('aria-label',this.left.textContent+' 与 '+this.right.textContent+'。'+title+'。'+detail);
      if(trial?.minimal&&this.onSolved){
        this.onSolved(trial,demo);
        this.onSolved=null;
      }
    }

    explain(){
      const {limit,best}=this.task;
      if(!best.count)return '空盘已经奏效，初始亮格数不能小于零。';
      if(limit===1)return '首步直接读取种子。所有输出不同的三格组合中，至少需要 '+best.count+' 个亮格。';
      return '已逐一试过亮格更少的 '+best.lighter+' 种九格种子，8 步内都未分开。';
    }

    advanceHint(){
      const {limit,best}=this.task;
      if(!best)return;
      if(this.level===0){
        const pattern=best.first.neighborhood;
        if(limit!==1)this.clue.textContent='分歧前一行才需要出现特殊邻域。试着让少量亮格自己长出它。';
        else if(pattern==='000')this.clue.textContent='留意远离亮格的空白区域。没有亮邻居时，暗格一定会保持原样吗？';
        else if(pattern==='101')this.clue.textContent='试试在亮格之间留出空隙，再观察中间的暗格。';
        else if(pattern.includes('11'))this.clue.textContent='把散开的亮格移到一起，试着让它们连成一段。';
        else this.clue.textContent='从一个孤立的亮格出发，观察它自己和两侧的暗格。';
        this.hint.textContent='揭示组合';
        this.level=1;
      }else if(this.level===1){
        const {neighborhood,a,b}=best.first;
        this.clue.textContent='从左到右找 '+neighborhood+'，它让 A 输出 '+a+'，B 输出 '+b+'。'+
          (limit===1?'试把这三格放在种子中央。':'试在演化中凑出它。');
        this.hint.textContent='摆出最小解';
        this.level=2;
      }else{
        this.play(best.seed,true);
        this.clue.textContent='试着移走一格或改变间距，观察首次分歧的位置。';
      }
    }
  }

  function mountWitness(lab){
    const $=id=>document.getElementById('witness-'+id);
    const board=new WitnessBoard($('free'));
    function open({a=90,b=218,limit=1,seed=single}={}){
      const task=CA.Witness.task(a,b,limit);
      const card=CA.Challenge.cards.find(c=>c.id==='eca-witness');
      const variant=card.variants.find(v=>v.a===a&&v.b===b&&v.limit===limit);
      $('challenge').textContent=variant?'先猜后看 · 找证人':'挑战 · 90 与 218';
      $('challenge').onclick=()=>{
        lab.close();
        lab.app.challenges.open(card.id,variant?.key);
      };
      $('a').value=a;$('b').value=b;
      $('error').hidden=true;
      $('first').setAttribute('aria-pressed',String(limit===1));
      $('later').setAttribute('aria-pressed',String(limit===horizon));
      board.start(task,seed);
    }
    $('pair').onsubmit=e=>{
      e.preventDefault();
      const a=$('a').valueAsNumber,b=$('b').valueAsNumber;
      if(!['a','b'].every(id=>String($(id).value).trim())||![a,b].every(v=>CA.labInteger(v,0,255))){
        $('error').textContent='A 和 B 都应为 0 到 255 之间的整数，已保留当前对照。';
        $('error').hidden=false;
        return;
      }
      open({a,b,limit:board.task.limit,seed:board.seed});
    };
    for(const [id,limit] of [['first',1],['later',horizon]]){
      $(id).onclick=()=>open({a:board.task.a,b:board.task.b,limit,seed:board.seed});
    }
    $('atlas').onclick=()=>lab.dialog('atlas',{rule:board.task.b});
    return {open};
  }
  Object.assign(CA,{WitnessBoard,mountWitness});
})(window.CA=window.CA||{});
