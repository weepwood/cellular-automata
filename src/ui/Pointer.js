/** 单指笔画先在副本预览。第二指落下时放弃预览，直到所有指针离开才接收新笔画。 */
(function (CA) {
  'use strict';
  class Pointer {
    constructor(app) {
      this.app=app;
      this.touches=new Map();
      const canvas=this.canvas=app.renderer.canvas;
      canvas.onpointerdown=e=>{
        if (e.pointerType==='touch') {
          e.preventDefault();
          canvas.setPointerCapture(e.pointerId);
          this.touches.set(e.pointerId,e);
          if (this.touches.size>1) {
            this.drop();
            this.pinch=this.measure();
            return;
          }
        }
        if (e.isPrimary) this.begin(e,e.pointerId);
      };
      window.addEventListener('pointermove',e=>this.move(e,e.pointerId));
      window.addEventListener('pointerup',e=>this.end(e.pointerId,e),true);
      window.addEventListener('pointercancel',e=>this.end(e.pointerId),true);
      canvas.onlostpointercapture=e=>this.end(e.pointerId);
      // WebKit 部分设备仍发送兼容鼠标事件，避免一笔连续触发两次。
      canvas.ontouchstart=e=>{ if (this.touches.size && e.cancelable) e.preventDefault(); };
      canvas.onmousedown=e=>{ if (!e.sourceCapabilities?.firesTouchEvents) this.begin(e,'mouse'); };
      window.addEventListener('mousemove',e=>this.move(e,'mouse'));
      window.addEventListener('mouseup',e=>this.end('mouse',e),true);
      window.addEventListener('blur',()=>this.cancel());
    }

    measure() {
      const [a,b]=this.touches.values();
      if (!b) return null;
      return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2,
        distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))};
    }

    begin(e,id) {
      const a=this.app;
      if (this.drag || this.pinch || (id==='mouse' && this.touches.size) ||
          (e.button!==0 && e.button!==1)) return;
      const orbit=a.mode==='space' && !a.panMode && !e.shiftKey && e.button===0;
      const pan=orbit || a.panMode || e.shiftKey || e.button===1;
      if(a.mode==='plane'){
        const [x,y]=a.plane.locate(e);
        const on=!a.plane.world.get(x,y);
        this.drag={id,plane:true,x,y,pan,on,cx:e.clientX,cy:e.clientY};
        if(!pan){a.pause();a.plane.line(x,y,x,y,on);a.render();}
        return;
      }
      const {x,y}=a.renderer.eventToCell(e), grid=a.automaton.grid;
      if (!pan && !grid.inBounds(x,y)) return;
      const touch=e.pointerType==='touch';
      this.drag={id,pan,orbit,touch,x,y,cx:e.clientX,cy:e.clientY,value:grid.get(x,y)?0:1};
      if (e.pointerType==='pen') { e.preventDefault(); this.canvas.setPointerCapture(id); }
      if (!pan && !touch) {
        a.pause();
        a.edit();
        grid.set(x,y,this.drag.value);
        a.changed();
      }
    }

    move(e,id) {
      const a=this.app;
      if (this.touches.has(id)) {
        this.touches.set(id,e);
        if (this.pinch) {
          const old=this.pinch, next=this.measure();
          if (!next) return;
          this.pinch=next;
          a.zoom(a.zoomValue()*next.distance/old.distance,old,next);
          return;
        }
      }
      const d=this.drag;
      if (!d || id!==d.id) return;
      if ((id==='mouse'||e.pointerType==='mouse') && !e.buttons) return this.drop();
      const dx=e.clientX-d.cx,dy=e.clientY-d.cy;
      if (!d.moved && (d.touch || d.orbit) && Math.hypot(dx,dy)<4) return;
      d.moved=true;
      if(d.plane){
        if(d.pan){a.plane.pan(dx,dy);d.cx=e.clientX;d.cy=e.clientY;}
        else{
          const [x,y]=a.plane.locate(e);
          a.plane.line(d.x,d.y,x,y,d.on);d.x=x;d.y=y;
        }
        a.render();return;
      }
      if (d.pan) {
        if (d.orbit) a.space.orbit(dx,dy);
        else if (a.mode==='space') a.space.pan(dx,dy);
        else a.renderer.pan(dx,dy);
        d.cx=e.clientX;
        d.cy=e.clientY;
      } else {
        const {x,y}=a.renderer.eventToCell(e);
        if (!a.automaton.grid.inBounds(x,y)) return;
        if (d.touch && !d.preview) {
          d.resume=a.running;
          a.pause();
          d.preview=a.automaton.grid.clone();
        }
        const grid=d.preview || a.automaton.grid;
        grid.paintLine(d.x,d.y,x,y,d.value);
        d.x=x; d.y=y;
        if (d.preview) return a.renderer.draw(grid,a.automaton.rule.palette());
        a.time.reset();
      }
      a.render();
    }

    end(id,e) {
      const d=this.drag,a=this.app;
      if (this.touches.delete(id) && this.pinch) {
        if (!this.touches.size) this.pinch=null;
        else if (this.touches.size>=2) this.pinch=this.measure();
        return;
      }
      if (!d || d.id!==id) return;
      if (!e) return this.drop();
      this.drag=null;
      if (d.touch && !d.pan) {
        a.pause(); a.edit();
        if (d.preview) a.automaton.grid.setAll(d.preview.data);
        else a.automaton.grid.toggle(d.x,d.y);
        a.changed();
      }
      if (d.orbit && !d.moved && a.isVolume) a.spatial.pick(e);
    }

    drop() {
      const d=this.drag;
      this.drag=null;
      if (d?.preview) {
        this.app.render();
        if (d.resume && !this.app.running) this.app.togglePlay();
      }
    }

    cancel() {
      this.touches.clear();
      this.pinch=null;
      this.drop();
    }
  }
  CA.Pointer=Pointer;
})(window.CA = window.CA || {});
