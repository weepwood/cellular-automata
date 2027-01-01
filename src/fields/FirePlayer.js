/** 原生 Web Audio 短音。只有明确的开声操作才能进入 enable。 */
(function(CA){
  'use strict';
  const audioType=()=>window.AudioContext||window.webkitAudioContext;
  class FirePlayer{
    constructor(onChange=()=>{}){
      this.onChange=onChange;
      this.voices=new Set();
      this.volume=.3;
      this.ctx=null;
      this.ready=false;
      this.failed=false;
    }
    get supported(){return typeof audioType()==='function';}
    async enable(event){
      if(!this.supported||!event?.isTrusted||document.hidden||this.ctx)return false;
      let ctx;
      try{
        const Context=audioType();
        ctx=this.ctx=new Context();
        this.failed=false;
        this.master=ctx.createGain();
        this.master.gain.value=this.volume*.24;
        this.master.connect(ctx.destination);
        // resume 必须和创建一样发生在手势的同步调用栈内。
        const pending=ctx.state==='running'?null:ctx.resume();
        this.onChange();
        if(pending)await pending;
        if(ctx!==this.ctx)return false;
        if(ctx.state!=='running'||document.hidden){this.close(true);return false;}
        this.ready=true;
        ctx.onstatechange=()=>{
          if(ctx===this.ctx&&ctx.state!=='running')this.close(true);
        };
        this.onChange();
        return true;
      }catch{
        if(!ctx||ctx===this.ctx)this.close(true);
        return false;
      }
    }
    setVolume(value){
      this.volume=Math.max(0,Math.min(1,value));
      if(this.master)this.master.gain.value=this.volume*.24;
      if(!this.volume)this.stop();
    }
    tone(at,hz,strength){
      if(!this.ready||!strength||!this.volume)return;
      try{
        const osc=this.ctx.createOscillator(),env=this.ctx.createGain();
        const voice={osc,env};
        this.voices.add(voice);
        osc.onended=()=>{
          this.drop(voice);
          if(!this.voices.size){
            if(this.once)this.close();
            else if(!this.anchor)this.onChange();
          }
        };
        osc.type='sine';
        osc.frequency.setValueAtTime(hz,at);
        env.gain.setValueAtTime(0,at);
        env.gain.linearRampToValueAtTime(strength,at+.005);
        env.gain.exponentialRampToValueAtTime(.0001,at+.085);
        osc.connect(env);
        env.connect(this.master);
        osc.start(at);
        osc.stop(at+.09);
      }catch{this.close(true);}
    }
    drop(voice){
      if(!this.voices.delete(voice))return;
      voice.osc.onended=null;
      voice.osc.disconnect();
      voice.env.disconnect();
    }
    // 音频时钟只定位播放起点，模型步号决定每个事件以及相对时间。
    advance(row,speed,interval){
      if(!this.ready)return;
      const now=this.ctx.currentTime,a=this.anchor;
      // 区间末步到起步仍隔一拍。高速回绕时末步的短音可能还未开始。
      const wrap=interval?.active&&a?.step===interval.end&&row.step===interval.start;
      let at=a?a.time+1/speed:0;
      if(!a||a.speed!==speed||(!wrap&&row.step!==a.step+1)||at<now||at>now+.16){
        if(a)this.stop();
        at=now+.035;
      }
      this.anchor={time:at,step:row.step,speed};
      if(row.flashes)this.tone(at,row.hz,row.strength);
    }
    preview(row,once=false){
      if(!this.ready)return;
      this.stop();
      this.once=once;
      const start=this.ctx.currentTime+.02;
      for(const event of CA.fireBeats.circle(row))
        this.tone(start+event.offsetMs/1000,event.hz,event.strength);
      this.onChange();
    }
    clear(){
      this.once=false;
      this.anchor=null;
      for(const voice of this.voices){
        try{voice.osc.stop();}catch{/* 尚未启动的节点也要断开。 */}
        this.drop(voice);
      }
    }
    stop(){
      if(!this.ctx)return;
      if(!this.ready){this.close();return;}
      this.clear();
      this.onChange();
    }
    close(failed=false){
      const ctx=this.ctx;
      this.ctx=null;
      this.ready=false;
      this.failed=failed;
      this.clear();
      if(ctx){
        ctx.onstatechange=null;
        this.master?.disconnect();
        this.master=null;
        try{ctx.close()?.catch(()=>{});}catch{/* 页面或设备已经关闭。 */}
      }
      this.onChange();
    }
  }
  CA.FirePlayer=FirePlayer;
})(window.CA=window.CA||{});
