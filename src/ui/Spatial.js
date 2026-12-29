(function(CA) {
  'use strict';
  const $=id=>document.getElementById(id);
  class Spatial {
    constructor(app) {
      this.app=app;
      this.kind='relief';
      this.cameras={relief:new CA.VoxelRenderer(app.renderer),
        trail:new CA.LayerRenderer(app.renderer,true), volume:new CA.LayerRenderer(app.renderer)};
      this.layers=24;
      this.slicing=false;
      this.spin=false;
      for(const key of Object.keys(this.cameras)) $('view-'+key).onclick=()=>this.choose(key);
      $('center-live').onclick=()=>this.frame();
      $('spin').onclick=()=>this.rotate(!this.spin);
      $('overhead').onclick=()=>{
        this.rotate(false);
        if (app.space.pitch===Math.PI/2) return app.fitToViewport();
        app.space.yaw=0;
        app.space.pitch=Math.PI/2;
        app.space.dx=app.space.dy=0;
        app.space.scale=1;
        app.viewChanged();
      };
      $('trail-depth').oninput=e=>{
        this.layers=Number(e.target.value);
        app.render();
      };
      $('grow-trail').onclick=()=>{
        app.pause();
        app.edit();
        for(let i=0;i<16;i++) app.time.step();
        app.render();
      };
      $('slice-toggle').onclick=()=>{
        app.pause();
        this.rotate(false);
        this.slicing=!this.slicing;
        if (this.slicing) {
          this.savedPitch=app.space.pitch;
          app.space.pitch=1.1;
        } else app.space.pitch=this.savedPitch;
        app.render();
      };
      $('slice').oninput=()=>app.render();
      $('volume-preset').onchange=e=>{
        if (e.target.value) $('volume-rule').value=e.target.value;
      };
      $('volume-rule').oninput=()=>{ $('volume-preset').value=''; };
      $('volume-form').onsubmit=e=>{
        e.preventDefault();
        try {
          const a=this.timeline.auto;
          a.rule=new CA.VolumeRule($('volume-rule').value,$('volume-wrap').checked);
          this.timeline.reset();
          $('rule-name').textContent=a.rule.config.rule;
          this.rules();
          app.closeSheet();
          app.viewChanged();
        } catch(error) {
          $('volume-error').textContent=error.message;
        }
      };
      $('new-volume').onclick=()=>{
        const n=Number($('volume-size').value);
        if (!window.confirm('新建 '+n+'³ 空间？当前三维实验和回看进度将被清空。')) return;
        this.install(new CA.Volume(n,n,n,this.timeline.auto.rule));
        app.closeSheet();
        app.viewChanged();
      };
      $('volume-density').oninput=e=>{ $('volume-rate').textContent=e.target.value+'%'; };
    }

    install(auto,initial) {
      this.timeline=new CA.Timeline(auto);
      if (initial) this.timeline.reset(initial);
      this.slicing=false;
      $('slice').max=auto.depth-1;
      $('slice').value=Math.floor(auto.depth/2);
      this.cameras.volume.fit();
      this.rules();
    }

    rules() {
      const a=this.timeline.auto;
      $('volume-rule').value=a.rule.config.rule;
      $('volume-wrap').checked=a.wrap;
      $('volume-error').textContent='';
      $('volume-preset').value=a.rule.config.rule;
      if (!$('volume-preset').value) $('volume-preset').value='';
      if ([21,25,31,41,61,81].includes(a.width)) $('volume-size').value=a.width;
      $('cube-dims').textContent=[a.width,a.height,a.depth].join(' × ');
    }

    seed(t) {
      const a=this.timeline.auto;
      try { CA.stampVolume(a,t); }
      catch(error) { this.app.patterns.note(error.message); return false; }
      this.install(a);
      this.app.viewChanged();
      return true;
    }

    choose(kind) {
      const app=this.app;
      this.keepName();
      app.input.cancel();
      this.rotate(false);
      if ((this.kind==='volume')!==(kind==='volume')) app.pause();
      if (app.panMode) $('pan').onclick();
      this.kind=kind;
      if (kind==='volume' && !this.timeline) {
        const a=new CA.Volume(25,25,25);
        CA.stampVolume(a,CA.VolumeSeeds[0]);
        this.install(a);
      }
      app.space=this.cameras[kind];
      this.sync();
      app.viewChanged();
    }

    sync() {
      const a=this.app;
      const volume=a.isVolume;
      $('volume-config').hidden=!volume;
      $('plane-config').hidden=volume;
      $('voxel-help').hidden=a.mode!=='space';
      $('trail-tools').hidden=this.kind!=='trail';
      $('volume-tools').hidden=!volume;
      $('relief-note').hidden=this.kind!=='relief';
      $('stat-info').hidden=volume;
      for (const key of Object.keys(this.cameras)) {
        $('view-'+key).setAttribute('aria-pressed',String(this.kind===key));
      }
      $('rule-name').textContent=a.session.auto.rule.config.rule || a.session.auto.rule.config.turns;
      $('exp-name').value=this.names?.[volume?'volume':'plane'] || '';
    }

    keepName() {
      if (!this.names) this.names={};
      this.names[this.app.isVolume?'volume':'plane']=$('exp-name').value;
    }

    rotate(enabled) {
      this.spin=enabled;
      this.lastSpin=null;
      $('spin').setAttribute('aria-pressed',String(enabled));
    }

    tick(ts) {
      if (!this.spin || this.app.mode!=='space' || this.app.activeTab || this.app.input.drag || this.app.input.pinch) {
        this.lastSpin=null;
        return false;
      }
      const delta=Math.min(50,ts-(this.lastSpin??ts));
      this.lastSpin=ts;
      this.app.space.yaw+=delta*.00031;
      return true;
    }

    // 以投影后的着色范围重设镜头，不触碰实验数据或时间游标。
    frame() {
      const a=this.app, cam=a.space, auto=a.session.auto;
      const {w,h,center,c,s,p,z,size}=cam.camera;
      let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
      const collect=(data,level)=>{
        for(let i=0;i<data.length;i++) {
          if (!data[i]) continue;
          const x=i%w+.5-w/2,y=Math.floor(i/w)%h+.5-h/2;
          const k=level ?? Math.floor(i/(w*h));
          if (a.isVolume && this.slicing && k!==Number($('slice').value)) continue;
          const u=x*c-y*s,v=(x*s+y*c)*p-(k+.5-center)*z;
          left=Math.min(left,u); right=Math.max(right,u);
          top=Math.min(top,v); bottom=Math.max(bottom,v);
        }
      };
      if (this.kind==='trail') CA.historyLayers(a.time,this.layers).forEach((f,i)=>collect(f.data,i));
      else collect(auto.grid.data,this.kind==='relief'?1:null);
      if (!Number.isFinite(left)) return a.fitToViewport();
      this.rotate(false);
      const {width,height}=a.renderer;
      const base=size/cam.scale;
      const margin=this.kind==='relief'?6:3;
      cam.zoom(.82*Math.min(width/(right-left+margin),height/(bottom-top+margin))/base);
      cam.dx=cam.dy=0;
      cam.pan(-(left+right)*base*cam.scale/2,-(top+bottom)*base*cam.scale/2);
      a.viewChanged();
    }

    pick(e) {
      if (!this.slicing) return;
      const a=this.timeline.auto, [x,y]=this.app.space.hit(e);
      const z=Number($('slice').value);
      if (!a.grid.inBounds(x,y,z)) return;
      this.app.pause();
      a.grid.toggle(x,y,z);
      this.timeline.reset();
      this.app.render();
    }

    draw() {
      const a=this.app,auto=a.session.auto;
      let stride;
      if (this.kind==='volume') {
        const level=Number($('slice').value);
        $('slice-toggle').setAttribute('aria-pressed',String(this.slicing));
        $('slice-label').hidden=!this.slicing;
        $('volume-note').hidden=this.slicing;
        $('slice-value').textContent='Z '+(level+1)+' / '+auto.depth;
        stride=a.space.drawVolume(auto,this.slicing ? level : null);
      } else if (this.kind==='trail') {
        const frames=CA.historyLayers(a.time,this.layers);
        $('trail-span').textContent=frames[0].generation+' → '+auto.generation+' 代';
        $('trail-limit').textContent=this.layers+' 层';
        stride=a.space.drawTrail(auto,frames);
      } else {
        stride=a.space.draw(auto);
      }
      $('overhead').setAttribute('aria-pressed',String(a.space.pitch===Math.PI/2));
      $('orbit-help').textContent=a.panMode?'拖动平移':this.kind==='volume' && this.slicing ?
        '点击编辑切片 · 拖动旋转':'拖动旋转 · 双指缩放';
      $('aggregate').textContent=stride===1?'':' · 每层按 '+stride+' × '+stride+' 合并显示';
    }
  }
  CA.Spatial=Spatial;
})(window.CA = window.CA || {});
