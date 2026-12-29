(function(CA){
  'use strict';
  const $=key=>document.getElementById(key);
  const clamp=n=>Math.max(-CA.Plane.edge,Math.min(CA.Plane.edge,n));
  class PlaneView{
    constructor(app){
      this.app=app;
      this.r=app.renderer;
      this.scale=12;this.x=this.y=0;
      $('mode-plane').onclick=()=>app.changeMode('plane');
      $('plane-copy').onclick=()=>this.try(()=>{
        const copy=CA.Plane.copy(app.automaton);
        if(!this.world.cells.size||confirm('用当前二维棋盘替换无界实验？二维原盘将保留。'))this.install(copy);
      });
      $('plane-clear').onclick=()=>{
        if(!this.world.cells.size||confirm('清空无界棋盘并重新计时？'))this.install(new CA.Plane([],this.world.rule));
      };
      $('plane-rule').onchange=e=>{app.pause();this.world.rule=e.target.value;this.world.reset();app.render();};
      $('plane-out').onclick=()=>CA.download('plane-'+this.world.generation+'.json',this.world.export(),'application/json');
      $('plane-upload').onchange=async e=>{
        const input=e.target,file=input.files[0];input.value='';
        if(!file)return;
        app.pause();
        try{
          if(file.size>6*1024*1024)throw Error('文件大于 6 MiB。');
          const world=CA.Plane.read(await file.text());
          if(app.mode==='plane'&&!app.lab.active&&confirm('导入 '+world.cells.size+' 个活格，替换当前无界棋盘？'))this.install(world);
        }catch(err){this.note(err.message);}
      };
      $('plane-in').onclick=()=>$('plane-upload').click();
      this.r.canvas.ondblclick=e=>{
        if(app.mode==='plane'&&app.panMode)app.zoom(this.scale*2,e);
      };
    }
    note(text){$('plane-note').textContent=text;}
    try(fn){this.note('');try{fn();return true;}catch(e){this.app.pause();this.note(e.message);return false;}}
    install(world){
      this.app.pause();this.world=world;
      $('plane-rule').value=world.rule;this.note('');this.fit();this.app.viewChanged();
    }
    enter(){
      if(!this.world){
        if(!this.try(()=>this.install(CA.Plane.copy(this.app.automaton)))){
          const warning=$('plane-note').textContent;
          this.install(new CA.Plane());this.note(warning+' 当前为空白平面。');
        }
      }
    }
    fit(){
      const {cells}=this.world;
      let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity;
      for(const k of cells){
        const [a,b]=CA.Plane.decode(k);x=Math.min(x,a);y=Math.min(y,b);u=Math.max(u,a);v=Math.max(v,b);
      }
      this.x=cells.size?(x+u+1)/2:0;this.y=cells.size?(y+v+1)/2:0;
      this.scale=cells.size?Math.min(32,this.r.width/(u-x+9),this.r.height/(v-y+9)):12;
    }
    pan(dx,dy){this.x=clamp(this.x-dx/this.scale);this.y=clamp(this.y-dy/this.scale);}
    zoom(value,event){
      const b=this.r.canvas.getBoundingClientRect();
      const delta=1/this.scale-1/value;
      if(event){
        this.x=clamp(this.x+(event.clientX-b.left-b.width/2)*delta);
        this.y=clamp(this.y+(event.clientY-b.top-b.height/2)*delta);
      }
      this.scale=value;
    }
    locate(e){
      const b=this.r.canvas.getBoundingClientRect();
      return [Math.floor(this.x+(e.clientX-b.left-b.width/2)/this.scale),Math.floor(this.y+(e.clientY-b.top-b.height/2)/this.scale)];
    }
    place(cells,replace){
      const {width,height,left,top,max}=CA.patternBounds(cells);
      if(max>1){this.app.patterns.note('无界模式支持二值图案。');return false;}
      const points=cells.map(([x,y])=>[x-left+Math.floor(this.x-width/2),y-top+Math.floor(this.y-height/2)]);
      try{
        const world=replace?new CA.Plane([],this.world.rule):this.world;
        world.paint(points);world.reset();this.world=world;this.app.render();return true;
      }catch(e){this.app.patterns.note(e.message);return false;}
    }
    line(x,y,a,b,on){
      const n=Math.max(1,Math.abs(a-x),Math.abs(b-y));
      if(n>4096){this.note('请放大后再绘制长线。');return;}
      const pts=[];
      for(let i=0;i<=n;i++)pts.push([Math.round(x+(a-x)*i/n),Math.round(y+(b-y)*i/n)]);
      this.try(()=>{this.world.paint(pts,on);this.world.reset();});
    }
    advance(action){
      this.try(()=>action?this.world.restore(action==='restart'):this.world.step());
    }
    draw(){
      const {width:w,height:h,ctx:g}=this.r,z=this.scale,p=this.world;
      const x=w/2-this.x*z,y=h/2-this.y*z;
      g.fillStyle='#0a151e';g.fillRect(0,0,w,h);
      const spacing=z*2**Math.max(0,Math.ceil(Math.log2(7/z)));
      for(const step of [spacing,spacing*8]){
        g.beginPath();
        for(let u=x%step;u<=w;u+=step){const a=Math.round(u)+.5;g.moveTo(a,0);g.lineTo(a,h);}
        for(let v=y%step;v<=h;v+=step){const a=Math.round(v)+.5;g.moveTo(0,a);g.lineTo(w,a);}
        g.strokeStyle=step===spacing?'#142733':'#203541';g.lineWidth=1;g.stroke();
      }
      g.fillStyle='#71e8c0';
      for(const k of p.cells){
        const [a,b]=CA.Plane.decode(k),u=x+a*z,v=y+b*z;
        if(u< -z||u>w||v< -z||v>h)continue;
        const gap=z>6?Math.min(2,z*.045):0,d=Math.max(1.6,z-2*gap);
        g.fillRect(u+gap,v+gap,d,d);
      }
      $('dims-label').textContent='∞  '+Math.floor(this.x)+' , '+Math.floor(this.y);
      $('stat-gen').textContent=p.generation;$('stat-pop').textContent=p.cells.size;
      $('back').disabled=!p.undo.length;
      $('plane-scale').textContent=Math.ceil(w/z).toLocaleString()+' × '+Math.ceil(h/z).toLocaleString()+
        ' 格可见　·　网线间隔 '+Math.round(spacing/z).toLocaleString()+' 格　·　Shift 拖移';
    }
  }
  CA.PlaneView=PlaneView;
})(window.CA=window.CA||{});
