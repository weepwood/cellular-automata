/** 萤火实验和挑战共用相位分布图。每格计数与「听一圈」的短音一一对应。 */
(function(CA){
  'use strict';
  const $=id=>document.getElementById('fire-'+id);
  function bars(g,bins,x,y,w,h){
    const step=w/bins.length,max=Math.max(...bins);
    g.fillStyle='#0a1723';g.fillRect(x,y,w,h);
    bins.forEach((n,i)=>{
      const height=Math.max(2,h*Math.sqrt(n/max));
      g.fillStyle=n?(i<bins.length/2?'#bce980':'#ffca78'):'#415368';
      g.fillRect(x+(i+.1)*step,y+h-height,.8*step,height);
    });
  }
  function describe(bins){
    const peak=Math.max(...bins);
    const positions=bins.flatMap((n,i)=>n===peak?[i+1]:[]);
    return bins.length+' 格相位分布，最高为第 '+positions.join('、')+' 格，每格 '+peak+' 只';
  }
  class FireSound{
    static shortcut(e){
      return e.code==='KeyM'&&!e.defaultPrevented&&!e.isComposing&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&
        !e.target.isContentEditable&&(e.target.type==='range'||!['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName));
    }
    constructor(lab){
      this.lab=lab;
      this.player=new CA.FirePlayer(()=>this.sync());
      $('toggle').onclick=e=>this.toggle(e);
      $('volume').oninput=()=>{
        this.player.setVolume(Number($('volume').value)/100);
        this.sync();
      };
      $('preview').onclick=()=>{
        if(!this.player.ready||!this.player.volume||lab.target!=null)return;
        if(this.player.voices.size&&!lab.app.running)this.player.stop();
        else{
          if(lab.app.running)lab.app.pause();
          this.player.preview(this.current());
        }
      };
      $('export').onclick=()=>{
        if(lab.target!=null)return;
        const data=CA.fireBeats.table(lab.study,this.side);
        CA.download('fire-beats-'+data.side+'-'+lab.study.t+'.json',JSON.stringify(data),'application/json');
      };
      $('challenge').onclick=()=>lab.app.challenges.open('fire-sync');
      for(const start of ['together','opposite']){
        $(start).onclick=()=>lab.install(new CA.Study('fire',{start,b:0}),0);
      }
      this.sync();
    }
    get side(){return this.lab.visible==='a'?0:1;}
    current(){
      const s=this.lab.study;
      return CA.fireBeats.sample(s.history.current[this.side],s.t);
    }
    async toggle(event){
      const {lab,player}=this;
      if(player.ctx){player.close();return;}
      if(!lab.active||lab.study.id!=='fire'||lab.modal||lab.target!=null)return;
      if(await player.enable(event)){
        if(!lab.app.running&&lab.target==null)player.preview(this.current());
      }
    }
    sync(){
      const p=this.player,active=!!p.ctx,running=this.lab.app.running;
      this.target=this.lab.target;
      const seeking=this.target!=null;
      $('toggle').disabled=!p.supported||(seeking&&!active);
      $('toggle').setAttribute('aria-pressed',String(active));
      $('toggle').textContent=active?'静音 · M':'开启声音 · M';
      $('volume').disabled=!p.supported;
      $('level').textContent=Math.round(100*p.volume)+'%';
      $('preview').disabled=seeking||!p.ready||!p.volume;
      $('export').disabled=seeking;
      const playing=!running&&p.voices.size>0;
      $('preview').textContent=playing?'停止试听':'听一圈';
      const status=seeking?'正在重算至第 '+this.target+' 步…':!p.supported?'此环境无音频，可读图或导出节拍。':
        p.failed?'音频不可用，可重试或读图。':!active?'默认静音 · 开声后可试听当前相位':
        !p.ready?'正在开启声音…':!p.volume?'音量为零':running?'随闪光发声 · 越同步音越高':
        playing?'正在从左向右听一圈':'已暂停 · 运行时随闪光发声';
      if($('status').textContent!==status)$('status').textContent=status;
    }
    draw(){
      if(this.target!==this.lab.target)this.sync();
      const row=this.current(),canvas=$('bars'),box=CA.plots.surface(canvas);
      if(box)bars(box.g,row.bins,0,0,box.w,box.h);
      canvas.title=describe(row.bins);
      canvas.setAttribute('aria-label',canvas.title);
      $('peak').textContent='峰值 '+Math.max(...row.bins)+' 只';
      $('reading').textContent=(this.side?'B':'A')+' · '+row.hz+' Hz · 闪光 '+row.flashes;
      for(const start of ['together','opposite']){
        const c=this.lab.study.config;
        $(start).setAttribute('aria-pressed',String(c.start===start&&c.a===0&&c.b===0&&!c.events.length));
      }
    }
  }
  CA.FireSound=FireSound;
  CA.fireChart={bars,describe};
})(window.CA=window.CA||{});
