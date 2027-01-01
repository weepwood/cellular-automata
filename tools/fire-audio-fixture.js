'use strict';
// 记录 Web Audio 调度和节点寿命，测试不依赖音频设备或系统时间。
module.exports=function audioFixture(){
  const contexts=[];
  class Node{
    connect(target){this.target=target;}
    disconnect(){this.target=null;}
  }
  class Context{
    constructor(){
      this.currentTime=10;this.state='running';
      this.destination={};this.tones=[];this.gains=[];this.closed=0;
      contexts.push(this);
    }
    createGain(){
      const node=new Node(),ops=[];
      node.gain={ops,value:1,
        setValueAtTime:(v,t)=>ops.push(['set',v,t]),
        linearRampToValueAtTime:(v,t)=>ops.push(['linear',v,t]),
        exponentialRampToValueAtTime:(v,t)=>ops.push(['exp',v,t])};
      this.gains.push(node);return node;
    }
    createOscillator(){
      const osc=new Node();
      osc.frequency={setValueAtTime:(v,t)=>{osc.hz=v;osc.frequencyTime=t;}};
      osc.start=t=>{osc.at=t;};
      osc.stop=t=>{osc.end=t??this.currentTime;};
      this.tones.push(osc);return osc;
    }
    close(){this.closed++;this.state='closed';return Promise.resolve();}
  }
  return {Context,contexts};
};
