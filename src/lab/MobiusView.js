/** 使用实验台的单一时间轴。视角、巡线游标只影响观看，不写入配方。 */
(function(CA){
  'use strict';
  const M=CA.mobius,el=id=>document.getElementById(id),$=id=>el('mb-'+id);
  const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
  const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};

  function explain(f){
    if(f.mode==='paint')return f.t===M.steps?
      (f.flipped?'法向反转，绿箭头与起点相反。':'法向复原，绿箭头与起点同向。'):
      '金箭头标起点，绿箭头跟着画笔。走一圈比较两支箭。';
    if(!f.closed){
      if(f.paths.length>1&&f.t>=M.steps/2)return '第一圈到达 2/3 处，沿另一侧继续到起点。';
      return f.n%2?'接缝反接，行号 1 ↔ 6、2 ↔ 5、3 ↔ 4。':'接缝顺接，每一行接回自己。';
    }
    const widths={2:'1/3',3:'1/2',4:'2/3'};
    const pieces=f.parts.map((p,i)=>'带 '+(i+1)+' 占第 '+p.rows.map(y=>y+1).join('、')+' 行，宽 '+widths[p.width]);
    return pieces.join('。')+'。'+(f.parts.some(p=>p.laps===2)?'长带绕原环两圈。':'');
  }

  class MobiusView{
    constructor(lab){
      this.lab=lab;
      const reveal=key=>{
        if(lab.visible!=='both'&&lab.visible!==key)lab.layout(key);
      };
      for(const {key,canvas} of lab.views){
        // 横向拖动只改变视角，浏览器继续处理纵向滚动和双指缩放。
        canvas.addEventListener('pointerdown',e=>{
          if(!lab.active||lab.study.id!=='mobius'||this.flat||e.button!==0||e.isPrimary===false)return;
          this.drag={id:e.pointerId,x:e.clientX,angle:this.angle};
          canvas.setPointerCapture(e.pointerId);
        });
        canvas.addEventListener('pointermove',e=>{
          if(!this.drag||this.drag.id!==e.pointerId||!lab.active||lab.study.id!=='mobius'||this.flat)return;
          this.angle=this.drag.angle+(e.clientX-this.drag.x)*Math.PI/Math.max(1,canvas.clientWidth);
          lab.draw();
        });
        for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
          if(this.drag?.id===e.pointerId)this.drag=null;
        });
        for(let n=0;n<=6;n++)$(key).add(new Option(n+' · '+(n<3?M.twist(n):n*180+'°'),n));
        $(key).onchange=()=>{
          this.clearTrace();
          lab.update({[key]:Number($(key).value)});reveal(key);
        };
        $('edge-'+key).onchange=()=>{
          lab.app.pause();$('trace').value=0;reveal(key);lab.draw();
        };
      }
      for(const cut of ['center','third'])$(cut).onclick=()=>{
        this.clearTrace();lab.interval.clear();
        lab.update({cut,mode:'cut'},0);
      };
      for(const mode of ['paint','cut'])$(mode).onclick=()=>{
        this.clearTrace();lab.interval.clear();
        const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        lab.update({mode},reduced?M.steps:0);
        if(!reduced)lab.app.togglePlay();
      };
      $('start').onclick=()=>lab.seek(0);
      $('end').onclick=()=>lab.seek(M.steps);
      $('space').onclick=()=>{this.flat=false;lab.draw();};
      $('flat').onclick=()=>{this.flat=true;lab.draw();};
      $('rotate').onclick=()=>{this.angle=(this.angle+Math.PI/4)%(2*Math.PI);lab.draw();};
      $('trace').oninput=()=>{lab.app.pause();lab.draw();};
      $('challenge').onclick=()=>lab.app.challenges.open('mobius-cut');
    }
    clearTrace(){
      $('trace').value=0;
      for(const key of ['a','b'])$('edge-'+key).value='';
    }
    reset(){
      this.flat=false;this.angle=.34;this.drag=null;
      this.clearTrace();
    }
    trace(f,key){
      const menu=$('edge-'+key);
      const names=f.edges.map((e,i)=>'边界 '+(i+1)+' · '+(e.fresh?'新边':'原边')+' · 带 '+(e.part+1));
      const signature=names.join();
      if(menu.dataset.edges!==signature){
        menu.dataset.edges=signature;
        menu.replaceChildren();menu.add(new Option('全部边界',''));
        names.forEach((name,i)=>menu.add(new Option(name,i)));
        menu.value='';
      }
      const edge=menu.value===''?null:f.edges[Number(menu.value)];
      set('route-'+key,edge?'网格线 '+edge.spans.map(p=>p.y+'/6'+(p.lip<0?' 上沿':' 下沿')).join(' → '):
        '共 '+f.edges.length+' 条，其中新边 '+f.edges.filter(e=>e.fresh).length+' 条');
      return edge;
    }
    draw(){
      const {study:s,views}=this.lab,{cut,mode}=s.config;
      for(const key of ['center','third'])pressed(key,cut===key);
      pressed('space',!this.flat);pressed('flat',this.flat);
      $('rotate').disabled=this.flat;
      el('lab').classList.toggle('mb-flat',this.flat);
      const percent=Number($('trace').value);
      set('percent',percent+'%');
      $('trace').style.setProperty('--fill',percent+'%');
      const tool=mode==='paint'?'涂色':M.position(cut)+'剪';
      const reports=[];
      let tracking=false;
      views.forEach(({key,canvas},i)=>{
        const f=s.frames[i][s.t],letter=key.toUpperCase(),info=M.progress(f);
        $(key).value=f.n;
        const title=(f.closed?'剪前 ':'')+f.n+' 次半扭 · '+f.sides+' · '+tool;
        el('lab-side-'+key).querySelector('small').textContent=this.flat?'展开':'立体';
        el('lab-cap-'+key).textContent=title;
        el('lab-data-'+key).textContent=info;
        const summary=letter+' · '+M.twist(f.n)+' · '+info;
        reports.push(summary);
        set('report-'+key,summary);
        set('why-'+key,explain(f));
        const edge=this.trace(f,key);
        if(edge)tracking=true;
        canvas.setAttribute('aria-label',letter+' · '+title+' · '+info);
        canvas.setAttribute('aria-describedby','mb-why-'+key+' mb-route-'+key+' mb-legend');
        if(el('lab-side-'+key).hidden)return;
        const box=CA.plots.surface(canvas);
        if(box)CA.mobiusPlot.paint(box,f,i,{flat:this.flat,angle:this.angle,edge,fraction:percent/100});
      });
      $('tracking').hidden=!tracking;
      set('legend',(this.flat?'两端同号相接，行号从上到下。':'金线为接缝，横拖旋转。')+
        (mode==='paint'?(this.flat?'绿色为颜料。':'绿色为颜料，纸背用虚线。'):'虚线待剪，粉色是剪口。')+
        (tracking?'亮绿为选中边界。':'')+'每次半扭 180°。');
      set('status',s.t===M.steps?reports.join('。'):'');
    }
  }
  CA.MobiusView=MobiusView;
})(window.CA=window.CA||{});
