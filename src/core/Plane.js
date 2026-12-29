/** 无界平面只为活格与其邻居分配内存。整数键每轴用 26 位，留出邻域进位。 */
(function(CA){
  'use strict';
  const stride=2**26,half=stride/2,edge=half-2,maxLive=100000;
  const around=[-stride-1,-stride,-stride+1,-1,1,stride-1,stride,stride+1];
  const rules={'B3/S23':[[3],[2,3]],'B36/S23':[[3,6],[2,3]],'B2/S':[[2],[]],'B3678/S34678':[[3,6,7,8],[3,4,6,7,8]]};
  const encode=(x,y)=>(y+half)*stride+x+half;
  const decode=k=>[k%stride-half,Math.floor(k/stride)-half];
  const valid=n=>Number.isSafeInteger(n)&&Math.abs(n)<=edge;
  function check(point){
    if(!Array.isArray(point)||point.length!==2||!point.every(valid))throw Error('坐标超出精确范围，已保留原状态。');
    return encode(...point);
  }
  function guard(n){
    if(n>maxLive)throw Error('无界模式最多支持 10 万个活格，已停止。可在普通棋盘上运行密集图案。');
  }
  class Plane{
    constructor(points=[],rule='B3/S23',generation=0){
      if(!Array.isArray(points)||typeof rule!=='string'||!Object.hasOwn(rules,rule)||
        !Number.isSafeInteger(generation)||generation<0)throw Error('无法读取无界棋盘。');
      guard(points.length);
      this.cells=new Set(points.map(check));
      this.rule=rule;this.generation=generation;this.reset();
    }
    get(x,y){return this.cells.has(encode(x,y));}
    paint(points,on=true){
      const keys=points.map(check);
      if(on&&keys.length+this.cells.size>maxLive)guard(new Set([...this.cells,...keys]).size);
      for(const k of keys)if(on)this.cells.add(k);else this.cells.delete(k);
    }
    step(){
      if(!Number.isSafeInteger(this.generation+1))throw Error('已达到可记录代数上限。');
      const counts=new Map(),[birth,stay]=rules[this.rule];
      for(const k of this.cells){
        for(const d of around)counts.set(k+d,(counts.get(k+d)||0)+1);
      }
      const next=new Set();
      for(const [k,n] of counts)if((this.cells.has(k)?stay:birth).includes(n)){
        check(decode(k));next.add(k);
      }
      guard(next.size);
      this.undo.push(this.snapshot());this.weight+=this.cells.size;
      while(this.undo.length>256||this.weight>1000000)this.weight-=this.undo.shift().cells.length;
      this.cells=next;this.generation++;
    }
    snapshot(){return {generation:this.generation,cells:Float64Array.from(this.cells)};}
    reset(){this.start=this.snapshot();this.undo=[];this.weight=0;}
    restore(restart){
      const f=restart?this.start:this.undo.pop();
      if(!f)return;
      this.cells=new Set(f.cells);this.generation=f.generation;
      if(restart)this.reset();else this.weight-=f.cells.length;
    }
    export(){
      return JSON.stringify({format:'oc-plane',version:1,rule:this.rule,generation:this.generation,
        cells:Array.from(this.cells,decode),initial:{generation:this.start.generation,cells:Array.from(this.start.cells,decode)}});
    }
    static read(text){
      if(typeof text!=='string'||text.length>6*1024*1024)throw Error('无界存档过大。');
      const f=JSON.parse(text);
      if(f?.format!=='oc-plane'||f.version!==1||!f.initial||!Array.isArray(f.cells)||
        !Array.isArray(f.initial.cells)||typeof f.rule!=='string'||!Number.isSafeInteger(f.generation)||
        !Number.isSafeInteger(f.initial.generation)||f.initial.generation>f.generation)throw Error('请选择有效的无界存档。');
      const out=new Plane(f.cells,f.rule,f.generation);
      out.start=new Plane(f.initial.cells,f.rule,f.initial.generation).start;
      return out;
    }
    static copy(auto){
      const rule=auto.rule.config.rule,points=[];
      if(!Object.hasOwn(rules,rule))throw Error('无界支持四种标准生命规则。请在 2D 中切换后再复制。');
      const {width:w,height:h,data}=auto.grid;
      for(let i=0;i<data.length;i++)if(data[i])guard(points.push([i%w-(w>>1),Math.floor(i/w)-(h>>1)]));
      return new Plane(points,rule,auto.generation);
    }
  }
  Object.assign(Plane,{edge,decode});
  CA.Plane=Plane;
})(window.CA=window.CA||{});
