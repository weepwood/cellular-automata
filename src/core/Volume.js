/** 三个空间轴彼此独立，Z 表示空间位置，时间由外部 Timeline 管理。 */
(function (CA) {
  'use strict';

  class VolumeGrid extends CA.Grid {
    constructor(w,h,d) {
      if (![w,h,d].every(n=>Number.isSafeInteger(n) && n>=1 && n<=96)) {
        throw new RangeError('三维棋盘每条轴的长度应为 1–96。');
      }
      super(w,h,2);
      this.depth=d;
      this.data=new Uint8Array(w*h*d);
    }
    idx(x,y,z) { return (z*this.height+y)*this.width+x; }
    inBounds(x,y,z) { return super.inBounds(x,y) && z>=0 && z<this.depth; }
    get(x,y,z) { return this.inBounds(x,y,z) ? this.data[this.idx(x,y,z)] : 0; }
    set(x,y,z,v) { if (this.inBounds(x,y,z)) this.data[this.idx(x,y,z)]=v ? 1 : 0; }
    toggle(x,y,z) { this.set(x,y,z,!this.get(x,y,z)); }
    clone() {
      const g=new VolumeGrid(this.width,this.height,this.depth);
      g.setAll(this.data);
      return g;
    }
    countLiveNeighbors(x,y,z,wrap) {
      const {width:w,height:h,depth:d}=this;
      let n=0;
      for (let k=-1;k<=1;k++) for (let j=-1;j<=1;j++) for (let i=-1;i<=1;i++) {
        if (!i && !j && !k) continue;
        n+=wrap ? this.get((x+i+w)%w,(y+j+h)%h,(z+k+d)%d) : this.get(x+i,y+j,z+k);
      }
      return n;
    }
  }

  class VolumeRule {
    static get id() { return 'life-3d'; }
    constructor(rule='B4,5/S3,4,5',wrap=false) {
      const value=String(rule).trim().toUpperCase();
      const match=/^B([0-9,]*)\/S([0-9,]*)$/.exec(value);
      const error='请用逗号分隔 0–26 的邻居数，例如 B5/S4,5。';
      if (!match || value.length>200) throw new RangeError(error);
      function parse(sequence) {
        const parts=sequence ? sequence.split(',') : [];
        if (!parts.every(s=>/^(?:[0-9]|1[0-9]|2[0-6])$/.test(s))) throw new RangeError(error);
        return new Set(parts.map(Number).sort((a,b)=>a-b));
      }
      this.birth=parse(match[1]);
      this.survival=parse(match[2]);
      this.config={rule:'B'+[...this.birth].join(',')+'/S'+[...this.survival].join(','),wrap};
      this.states=2;
      this.kernel=new CA.BinaryKernel(this.birth,this.survival,true);
    }
    palette() { return null; }
    stateInfo() { return '三维 · 26 邻居'; }
  }

  class Volume {
    constructor(width,height,depth,rule=new VolumeRule()) {
      this.grid=new VolumeGrid(width,height,depth);
      this.width=width;
      this.height=height;
      this.depth=depth;
      this.rule=rule;
      this.state={};
      this.generation=0;
    }
    get population() { return this.grid.population(); }
    get wrap() { return this.rule.config.wrap; }
    step() {
      this.rule.kernel.step(this.grid,this.wrap);
      this.generation++;
    }
    reset() {
      this.grid.clear();
      this.generation=0;
    }
  }

  // 时间轨迹只从当前游标向过去读取。历史跳转不会产生未来残影。
  function historyLayers(t,limit) {
    const first=Math.max(0,t.index-limit+1);
    return t.frames.slice(first,t.index+1);
  }

  Object.assign(CA,{Volume,VolumeGrid,VolumeRule,historyLayers});
})(window.CA = window.CA || {});
