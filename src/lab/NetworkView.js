/** A/B 两个独立的图。拖动只预览，抬手时一次写入编辑历史。 */
(function(CA){
  'use strict';
  const G=CA.network,el=id=>document.getElementById(id),$=id=>el('net-'+id);
  const letter=i=>i?'B':'A',label=e=>e.join('–'),clamp=x=>Math.max(0,Math.min(1000,Math.round(x)));
  const colors=['#72e9cf','#ffc579','#c7a1ff','#80c5ff','#f39ed0','#ddee89'];
  const tone=i=>colors[i%colors.length];
  const tip={
    select:'点节点看度数，点边看删后变化。拖动节点排版，拖动边到新端点改接。',
    add:'点空白处增加节点。键盘可按 Insert 或使用「空位加点」。',
    link:'依次选两个节点连边。选错时按 Esc 或再点一次起点。',
    remove:'点一条边删除，点节点则连同它的边一起删除。可撤回。',
    path:'依次选择起点与终点。每条边计一步，同一点距离为 0。'
  };
  function projection(w,h,graph,challenge=false){
    const size=Math.min(w,h),r=challenge?31:Math.max(3,Math.min(22,size/(graph.nodes.length>16?25:graph.nodes.length>9?20:15)));
    const pad=r+Math.min(14,size*.055),dx=Math.max(1,w-2*pad),dy=Math.max(1,h-2*pad);
    const xy=(x,y)=>[pad+x/1000*dx,pad+y/1000*dy];
    const points={};
    for(const {id,x,y} of graph.nodes)points[id]=xy(x,y);
    function hit(x,y){
      let best=null,d=Math.max(r+4,15);
      for(const {id} of graph.nodes){
        const [a,b]=points[id],dist=Math.hypot(a-x,b-y);
        if(dist<d){d=dist;best={id};}
      }
      // 节点内部优先。扩大的触摸区不能挡住邮局等密集图中两点之间的短边。
      if(best&&d<=r+1)return best;
      d=best?2:10;
      for(const [u,v] of graph.edges){
        const [a,b]=points[u],[c,e]=points[v],vx=c-a,vy=e-b;
        const t=Math.min(1,Math.max(0,((x-a)*vx+(y-b)*vy)/(vx*vx+vy*vy)));
        const dist=Math.hypot(x-a-t*vx,y-b-t*vy);
        if(dist<d){d=dist;best=t<.5?{u:v,v:u}:{u,v};}
      }
      return best;
    }
    return {points,r,hit,xy,at:(x,y)=>({x:clamp((x-pad)/dx*1000),y:clamp((y-pad)/dy*1000)})};
  }
  function paint({g,w,h},f,side,options={}){
    const {selected,hover,blind=false,marked,small=false,challenge=false}=options;
    const {graph,group,bridges,path}=f,p=projection(w,h,graph,challenge),{points,r}=p;
    const color=CA.plots.inks[side],pathColor='#b2d5ff';
    const isBridge=new Set(blind?[]:bridges.map(label)),route=new Set();
    if(!blind)for(let i=1;i<path.length;i++)route.add(G.key(path[i-1],path[i]));
    const stroke=(a,b,ink,width,dash=[])=>{
      g.setLineDash(dash);CA.plots.line(g,ink,[a,b],width);g.setLineDash([]);
    };
    function circle(x,y,radius,fill,ink,width){
      g.beginPath();g.arc(x,y,radius,0,2*Math.PI);
      if(fill){g.fillStyle=fill;g.fill();}
      if(ink){g.lineWidth=width;g.strokeStyle=ink;g.stroke();}
    }
    g.save();
    g.fillStyle='#0a1823';g.fillRect(0,0,w,h);
    g.lineCap='round';g.lineJoin='round';
    if(!small){
      g.fillStyle='#19303f';
      for(let x=w/2%24;x<w;x+=24)for(let y=h/2%24;y<h;y+=24)g.fillRect(x,y,1.35,1.35);
    }
    const width=Math.max(1,Math.min(3,r*.18));
    for(const [u,v] of graph.edges){
      const a=points[u],b=points[v],name=G.key(u,v),bridge=!blind&&isBridge.has(name);
      const active=name===marked||selected?.u&&G.key(selected.u,selected.v)===name;
      if(!blind&&route.has(name))stroke(a,b,pathColor,width+5);
      if(active)stroke(a,b,'#ffe590',width+6);
      stroke(a,b,bridge?'#ff827c':active?'#875923':'#58798e',width,bridge?[6,5]:[]);
      if(bridge){
        const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,z=Math.min(6,r*.4);
        g.beginPath();g.moveTo(x,y-z);g.lineTo(x+z,y);g.lineTo(x,y+z);g.lineTo(x-z,y);
        g.closePath();g.fillStyle='#ff827c';g.fill();
      }
    }
    if(hover?.u&&hover.at)stroke(points[hover.u],hover.at,'#ffe590',width,[4,4]);
    g.textAlign='center';g.textBaseline='middle';
    for(const {id} of graph.nodes){
      const [x,y]=points[id],ink=blind||f.components===1?color:tone(group[id]);
      const endpoint=!blind&&(id===graph.from||id===graph.to);
      if(endpoint)circle(x,y,r+3,null,pathColor,1.6);
      if(selected?.id===id||hover?.id===id)circle(x,y,r+6,null,'#fff1a1',2);
      circle(x,y,r,endpoint?ink:'#102c3c',ink,Math.max(1.3,width*.8));
      if(!small||r>=7){
        g.font='bold '+Math.max(8,Math.round(r*1.05))+'px ui-monospace,monospace';
        g.fillStyle=endpoint?'#071821':'#eff8ff';g.fillText(String(id),x,y+.5);
      }
    }
    if(!graph.nodes.length&&!small){
      g.fillStyle='#b9d2df';g.font='15px system-ui';g.fillText('空图 · 添加节点开始',w/2,h/2);
    }
    g.restore();return p;
  }
  const pathText=f=>f.graph.from==null?'空图':f.distance===null?f.graph.from+' → '+f.graph.to+' 不可达':
    f.path.join(' → ')+'（'+f.distance+' 步）';
  function summary(f){
    const g=f.graph;
    return g.nodes.length+' 点 · '+g.edges.length+' 边 · '+f.components+' 分量 · '+f.value+' 桥';
  }
  function describe(e){
    if(!e)return '初始图';
    const {type,id,u,v,w,side}=e;
    return letter(side)+' · '+({preset:G.names[e.preset],copy:'复制 '+letter(1-side),add:'加点',remove:'删点 '+id,move:'移动 '+id,
      link:'连边 '+u+'–'+v,cut:'删边 '+u+'–'+v,rewire:u+'–'+v+' 改接 '+u+'–'+w,path:'查路 '+u+' → '+v})[type];
  }
  class NetworkView{
    constructor(lab){
      this.lab=lab;
      for(const [i,{canvas}] of lab.views.entries()){
        this.bind(canvas,i);
        $(letter(i)).onclick=()=>{
          if(lab.visible!=='both')lab.layout(i?'b':'a');
          this.choose(i);lab.draw();
        };
      }
      G.names.forEach((name,i)=>$('preset').add(new Option(name,i)));
      $('preset').onchange=()=>this.commit({type:'preset',preset:Number($('preset').value),seed:this.graph.seed});
      $('shuffle').onclick=()=>this.commit({type:'preset',preset:this.graph.type,seed:(this.graph.seed+1)>>>0});
      $('copy').onclick=()=>this.commit({type:'copy'});
      for(const type of Object.keys(tip))$(type).onclick=()=>this.mode(type);
      $('undo').onclick=()=>this.seek(-1);
      $('redo').onclick=()=>this.seek(1);
      $('new').onclick=()=>this.addFree();
      $('delete').onclick=()=>this.remove(this.selection);
      $('edge').onchange=()=>{
        const [u,v]=$('edge').value.split(',').map(Number);
        this.selection=u?{u,v}:null;this.mode('select');
      };
      for(const key of ['start','end'])$(key).onchange=()=>this.commit({type:'path',u:Number($('start').value),v:Number($('end').value)});
      $('challenge').onclick=()=>lab.app.challenges.open('network-cut');
    }
    get active(){return this.lab.active&&this.lab.study.id==='network-bridge';}
    get s(){return this.lab.study;}
    get frame(){return this.s.frames[this.side][this.s.t];}
    get graph(){return this.frame.graph;}
    reset(){
      this.side=this.lab.visible==='a'?0:1;
      this.tool='select';this.selection=null;this.pending=null;this.drag=null;this.last=null;
      this.message='';this.projections=[];this.menu=null;
      $('details').open=false;
    }
    choose(i){
      if(this.side===i)return;
      this.side=i;this.pending=this.selection=this.drag=null;this.message='';
    }
    mode(type){
      this.tool=type;this.pending=null;this.message='';this.lab.draw();
    }
    seek(by){
      this.pending=this.selection=null;this.message='';
      this.lab.seek(Math.min(this.s.spec.limit,Math.max(0,this.s.t+by)));
    }
    error(message){
      this.message=message;$('notice').textContent=message;
      $('notice').dataset.error='true';
    }
    commit(action){
      const e={side:this.side,...action};
      let next;
      try{next=G.append(this.s,e);}catch(err){
        this.error(err.message);$('preset').value=this.graph.type;
        $('start').value=this.graph.from??'';$('end').value=this.graph.to??'';
        return false;
      }
      this.message='';this.pending=null;this.selection=null;this.drag=null;
      this.lab.interval.clear();
      this.lab.study=next;this.lab.sessions.set(next.id,next);
      el('lab-clock').max=next.spec.limit;
      this.lab.seek(next.spec.limit);
      return true;
    }
    remove(p){
      if(!p)return this.error('请先选节点或边。');
      this.commit(p.id?{type:'remove',id:p.id}:{type:'cut',u:p.u,v:p.v});
    }
    addFree(){
      let best=-1,point;
      for(let y=80;y<=920;y+=105)for(let x=80;x<=920;x+=105){
        const dist=Math.min(1000,...this.graph.nodes.map(n=>Math.hypot(x-n.x,y-n.y)));
        if(dist>best){best=dist;point={x,y};}
      }
      this.commit({type:'add',...point});
    }
    pick(p,at){
      this.message='';
      if(this.tool==='add'){
        if(p?.id)return this.error('请点空白处添加节点。');
        if(at)this.commit({type:'add',...at});
        else this.addFree();
      }else if(this.tool==='remove')this.remove(p);
      else if(this.tool==='select'){
        this.selection=p;this.lab.draw();
      }else{
        if(!p?.id)return this.error('请选择一个节点。');
        const u=this.pending,v=p.id;
        if(!u){this.pending=v;this.selection={id:v};this.lab.draw();return;}
        if(u===v&&this.tool==='link'){this.pending=this.selection=null;this.lab.draw();return;}
        this.commit({type:this.tool,u,v});
      }
    }
    bind(canvas,i){
      const coords=e=>{
        const b=canvas.getBoundingClientRect();
        return [(e.clientX-b.left)*canvas.clientWidth/b.width,(e.clientY-b.top)*canvas.clientHeight/b.height];
      };
      const owns=e=>this.drag?.i===i&&this.drag.pointer===e.pointerId;
      canvas.addEventListener('pointerdown',e=>{
        if(!this.active||e.button!==0||this.drag||!this.projections[i])return;
        this.lab.app.pause();this.choose(i);
        const [x,y]=coords(e),proj=this.projections[i],hit=proj.hit(x,y);
        canvas.setPointerCapture?.(e.pointerId);
        this.drag={i,pointer:e.pointerId,x,y,hit,proj};this.lab.draw();
      });
      canvas.addEventListener('pointermove',e=>{
        if(!this.active||!owns(e)||this.tool!=='select')return;
        const d=this.drag,[x,y]=coords(e);
        if(!d.hit||Math.hypot(d.x-x,d.y-y)<5&&!d.moved)return;
        d.moved=true;d.at=[x,y];this.lab.draw();
      });
      canvas.addEventListener('pointerup',e=>{
        if(!this.active||!owns(e))return;
        const {hit,proj,moved}=this.drag,[x,y]=coords(e);this.drag=null;
        if(!moved)return this.pick(hit,proj.at(x,y));
        this.lab.draw();
        if(hit.id)this.commit({type:'move',id:hit.id,...proj.at(x,y)});
        else{
          const w=proj.hit(x,y)?.id;
          if(!w)return this.error('把边拖到一个节点上，松手改接。');
          if(w!==hit.v)this.commit({type:'rewire',u:hit.u,v:hit.v,w});
        }
      });
      for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
        if(owns(e)){this.drag=null;if(this.active)this.lab.draw();}
      });
      canvas.addEventListener('keydown',e=>{
        if(!this.active||window.OCKeys.blocked(e))return;
        const key=e.key,arrows={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
        if(!(key in arrows)&&!['Home','End','Delete','Backspace','Enter',' ','Escape','Insert'].includes(key))return;
        e.preventDefault();this.choose(i);
        const {nodes}=this.graph,idx=nodes.findIndex(n=>n.id===this.selection?.id);
        if(key==='Escape'){this.selection=this.drag=null;this.mode('select');return;}
        if(key==='Delete'||key==='Backspace')return this.remove(this.selection);
        if(key==='Insert')return this.addFree();
        if(key==='Enter'||key===' ')return this.pick(this.selection);
        if(!nodes.length)return;
        if(e.shiftKey&&arrows[key]&&idx!==-1){
          const [dx,dy]=arrows[key],{id,x,y}=nodes[idx];
          if(this.commit({type:'move',id,x:clamp(x+dx*25),y:clamp(y+dy*25)})){
            this.selection={id};this.lab.draw();
          }
          return;
        }
        const delta=arrows[key]?.reduce((a,b)=>a+b);
        const next=key==='Home'?0:key==='End'?nodes.length-1:idx===-1?0:(idx+nodes.length+delta)%nodes.length;
        this.selection={id:nodes[next].id};this.message='';this.lab.draw();
      });
    }
    draw(){
      const {lab,s}=this;
      if(lab.visible!=='both')this.choose(lab.visible==='a'?0:1);
      if(this.last!==s.t){this.pending=this.selection=this.drag=null;this.last=s.t;this.message='';}
      for(const [i,{key,canvas,curve}] of lab.views.entries()){
        const f=s.frames[i][s.t],g=f.graph,active=this.side===i;
        $(letter(i)).setAttribute('aria-pressed',String(active));
        const data=summary(f);
        $('report-'+key).textContent=letter(i)+'　'+data+'　均距 '+(f.mean==null?'—':f.mean.toFixed(2))+
          ' · 不可达 '+f.unreachable+' 对　'+pathText(f);
        if(el('lab-side-'+key).hidden)continue;
        const title=G.names[g.type]+(g.type===3||g.type===4?' · 种子 '+g.seed:'');
        el('lab-cap-'+key).textContent=title;
        el('lab-side-'+key).querySelector('small').textContent=active?'正在编辑':'点击切换';
        el('lab-data-'+key).textContent=data;
        canvas.setAttribute('aria-label',letter(i)+' 侧 '+title+'，'+data+'。方向键选点，Enter 操作，Shift 加方向键移动，Delete 删除。');
        canvas.setAttribute('aria-describedby','net-selection net-notice');
        curve.setAttribute('aria-label','逐次编辑后的桥占比');
        CA.plots.spark(curve,s.frames[i],s.t,CA.plots.inks[i],[b=>b.value/Math.max(1,b.graph.edges.length)]);
        const box=CA.plots.surface(canvas);
        if(!box)continue;
        let shown=f,hover;
        if(active&&this.drag?.moved){
          const {hit,proj,at}=this.drag;
          if(hit.id)shown={...f,graph:{...g,nodes:g.nodes.map(p=>p.id===hit.id?{...p,...proj.at(...at)}:p)}};
          else hover={u:hit.u,id:proj.hit(...at)?.id,at};
        }
        this.projections[i]=paint(box,shown,i,{selected:active?this.selection:null,hover});
      }
      const f=this.frame,g=f.graph,i=this.side;
      $('preset').value=g.type;$('shuffle').hidden=![3,4].includes(g.type);
      $('copy').textContent='复制 '+letter(1-i)+' → '+letter(i);
      $('undo').disabled=!s.t;$('redo').disabled=s.t===s.spec.limit;
      $('delete').disabled=!this.selection;
      $('history').textContent=describe(s.config.edits[s.t-1]);
      for(const k of Object.keys(tip))$(k).setAttribute('aria-pressed',String(this.tool===k));
      $('notice').dataset.error=String(!!this.message);
      $('notice').textContent=this.message||(this.pending?'已选 '+this.pending+'，再选一个节点。':tip[this.tool]);
      if(this.menu!==g){
        this.menu=g;
        for(const id of ['start','end']){
          $(id).replaceChildren();
          for(const p of g.nodes)$(id).add(new Option(p.id,p.id));
          $(id).disabled=!g.nodes.length;
        }
        $('edge').replaceChildren();$('edge').add(new Option('选择边',''));
        for(const [u,v] of g.edges)$('edge').add(new Option(G.key(u,v),[u,v].join(',')));
        $('edge').disabled=!g.edges.length;
        $('start').value=g.from??'';$('end').value=g.to??'';
      }
      const p=this.selection;
      $('edge').value=p?.u?G.edge(p.u,p.v).join(','):'';
      let selection='编辑 '+letter(i)+' · 选择节点或边查看详情';
      if(p?.id)selection='节点 '+p.id+' · 度 '+f.degree[p.id]+' · 分量 '+(f.group[p.id]+1);
      if(p?.u){
        const bridge=f.bridges.some(e=>label(e)===G.key(p.u,p.v));
        selection='边 '+G.key(p.u,p.v)+(bridge?' 是桥，删除后分量 +1':' 在环路上，删除后分量不变');
      }
      $('selection').textContent=selection;
      $('path-text').textContent='最短路　'+pathText(f);
      $('bridges').textContent='桥　'+(f.bridges.map(label).join('、')||'无');
      $('degrees').textContent='度数　'+(g.nodes.map(({id})=>id+' 号 '+f.degree[id]).join(' · ')||'空图');
      $('components').textContent='连通分量　'+(f.groups.map((xs,k)=>'#'+(k+1)+' [ '+xs.join('、')+' ]').join('　')||'无');
      $('pairs').textContent='可达 '+f.reachable+' 对 · 距离和 '+f.sum+' · 均距 '+(f.mean==null?'—':f.mean.toFixed(3))+' · 不可达 '+f.unreachable+' 对';
    }
  }
  CA.NetworkView=NetworkView;
  CA.networkPlot={paint,projection,pathText,summary};
})(window.CA=window.CA||{});
