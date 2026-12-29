/** 冰晶以真实六邻域作折面，聚集枝条以接触先后建立骨架。所有修饰仅读取当前帧。 */
(function(CA){
  'use strict';
  const tau=2*Math.PI,{glow,disk,random}=CA.landscape;
  const ice=[['#0b1b33','#18476b','#071222','#63c9ee','#92f5fc'],['#151832','#433967','#090f23','#b4b9ff','#ffd5fc']];
  const reef=[['#092631','#0c4650','#051823','#77ebc4','#c4fa9a'],['#291d30','#552637','#180f22','#ff886c','#ffec9d']];
  function backdrop(canvas,box,side,crystal){
    const {g,w,h}=box,key=side+(crystal?2:0);
    let tile=canvas.mineral;
    if(!tile||tile.width!==canvas.width||tile.height!==canvas.height||tile.key!==key){
      tile=canvas.mineral=document.createElement('canvas');
      tile.width=canvas.width;tile.height=canvas.height;tile.key=key;
      const b=tile.getContext('2d');b.scale(tile.width/w,tile.height/h);
      const [mid,light,edge,tint]=(crystal?ice:reef)[side],u=Math.min(w,h),rand=random(3709);
      const gradient=b.createRadialGradient(w*.47,h*.42,0,w*.5,h*.45,u*.72);
      gradient.addColorStop(0,light);gradient.addColorStop(.64,mid);gradient.addColorStop(1,edge);
      b.fillStyle=gradient;b.fillRect(0,0,w,h);
      b.globalCompositeOperation='screen';
      for(let j=0;j<32;j++)glow(b,w*rand(),h*rand(),u*(.06+rand()*.39),tint+'09');
      for(let j=0;j<w*h/675;j++){
        const x=rand()*w,y=rand()*h,d=rand()**6;
        if(d>.64)glow(b,x,y,d*u*.025,tint+'28');
        disk(b,x,y,.2+1.5*d,'#eafcff'+(d>.86?'74':'38'));
      }
      if(crystal)for(let j=0;j<43;j++){
        const x=rand()*w,y=rand()*h,r=u*(.006+.032*rand());
        b.fillStyle=tint+'0b';b.beginPath();
        for(let k=0;k<6;k++)b.lineTo(x+r*Math.cos(k*tau/6),y+r*Math.sin(k*tau/6));
        b.fill();
      }
    }
    g.drawImage(tile,0,0,w,h);
  }
  const corner=Array.from({length:6},(_,i)=>[Math.cos((i+.5)*tau/6)/Math.sqrt(3),Math.sin((i+.5)*tau/6)/Math.sqrt(3)]);
  const facet=[
    ['#d6f9ff','#83d8ff','#4c9fd1','#4886b5','#94c8f5','#b3f8ff'],
    ['#fcf8ff','#acb7ff','#7172cf','#8b7ed9','#edc5fc','#e6eeff']
  ];
  function crystal(box,s,f,side,v,p,t){
    const {g,w,h}=box,{size:n,cells}=s.spec,z=p.z;
    const steps=[n,n-1,-1,-n,-n+1,1];
    const body=new Path2D(),edge=new Path2D(),shards=Array.from({length:6},()=>new Path2D());
    const points=[],stars=[];
    for(const i of cells){
      const a=f.age[i];
      if(!a)continue;
      const [x,y]=p.screen(i%n,i/n|0);
      if(x< -z||x>w+z||y< -z||y>h+z)continue;
      const k=(a-1)/Math.max(1,t);
      let exposed=0;
      for(let j=0;j<6;j++){
        const [u,b]=corner[j],[l,d]=corner[(j+1)%6];
        const ax=x+z*u,ay=y+z*b,bx=x+z*l,by=y+z*d;
        if(!j)body.moveTo(ax,ay);
        body.lineTo(bx,by);
        if(!f.age[i+steps[j]]){
          edge.moveTo(ax,ay);edge.lineTo(bx,by);exposed++;
        }
        const path=shards[j];
        path.moveTo(ax,ay);path.lineTo(bx,by);path.lineTo(x+z*.11*Math.cos(a),y+z*.14*Math.sin(a));path.closePath();
      }
      if(exposed>=4&&a%7<3)stars.push([x,y,k]);
      if(exposed<3)points.push([x,y,k,a]);
    }
    g.save();
    g.lineJoin='round';g.lineCap='round';
    g.fillStyle=side?'#8c8bd3':'#439bca';g.fill(body);
    for(let j=0;j<6;j++){g.fillStyle=facet[side][j];g.fill(shards[j]);}
    for(const [x,y,k,a] of points){
      g.globalAlpha=.05+(.34+.11*Math.sin(a*.42))*(1-k*.8);
      disk(g,x,y,z*.575,side?'#493799':'#094972');
    }
    g.globalAlpha=1;
    g.globalCompositeOperation='screen';
    g.strokeStyle=side?'#b89ade38':'#65daf748';g.lineWidth=z*.94;g.stroke(edge);
    g.strokeStyle=side?'#e7ceff96':'#c9faff87';g.lineWidth=z*.33;g.stroke(edge);
    g.strokeStyle='#ffffffd9';g.lineWidth=Math.max(.5,z*.115);g.stroke(edge);
    g.beginPath();
    for(const [x,y,k] of stars){
      const r=z*(.45+k*.64);
      g.moveTo(x-r,y);g.lineTo(x+r,y);g.moveTo(x,y-r);g.lineTo(x,y+r);
    }
    g.strokeStyle='#f3fcffc4';g.lineWidth=.85;g.stroke();g.restore();
  }
  // 记录每一粒第一次能附着的相邻前驱，向根累加后代数量用于视觉上的粗细。
  function skeleton(f,n){
    const parent=new Int32Array(f.ids.length).fill(-1),size=new Uint32Array(f.ids.length).fill(1);
    const index=new Map(),levels=[];
    for(let j=0;j<f.ids.length;j++){
      const i=f.ids[j];
      for(const d of [-1,1,-n,n]){
        const k=index.get(i+d);
        if(k!=null&&(parent[j]===-1||k<parent[j]))parent[j]=k;
      }
      index.set(i,j);
    }
    for(let j=size.length-1;j>=0;j--){
      if(parent[j]>=0)size[parent[j]]+=size[j];
      levels[j]=Math.min(7,Math.floor(Math.log2(size[j])));
    }
    return {parent,levels};
  }
  const trees=new WeakMap();
  function coral(box,s,f,side,v,p,t){
    const {g,w,h}=box,n=s.spec.size,z=p.z;
    let tree=trees.get(f);
    if(!tree){tree=skeleton(f,n);trees.set(f,tree);}
    const {parent,levels}=tree;
    const xy=f.ids.map(i=>p.screen(i%n,i/n|0));
    const bands=Array.from({length:8},()=>new Path2D()),tips=[],dots=new Path2D();
    for(let j=0;j<xy.length;j++){
      const [x,y]=xy[j],k=parent[j],l=levels[j];
      if(x< -z*3||y< -z*3||x>w+z*3||y>h+z*3)continue;
      const a=bands[l];a.moveTo(x,y);
      if(k>=0)a.lineTo(...xy[k]);else a.lineTo(x+.02,y);
      if(!l)tips.push([x,y,j]);
      else if(l>=5){dots.moveTo(x-z*.24,y-z*.29);dots.lineTo(x-z*.19,y-z*.31);}
    }
    g.save();g.lineCap='round';g.lineJoin='round';
    const palette=side?['#ffe7a1','#fec072','#fd9158','#ee6948','#cf493f','#b83e49','#a04152','#8e3651']:
      ['#beffd5','#73f1cc','#40dcca','#1dcabb','#17b3ab','#14999d','#138594','#137989'];
    for(let j=7;j>=0;j--){
      g.lineWidth=Math.max(.82,z*(1.22+.35*j));g.strokeStyle=side?'#ff98681c':'#52ffde16';g.stroke(bands[j]);
    }
    for(let j=7;j>=0;j--){
      const d=z*(.8+.185*j);
      g.lineWidth=d+.65;g.strokeStyle='#030c1b7a';g.stroke(bands[j]);
      g.lineWidth=d;g.strokeStyle=palette[j];g.stroke(bands[j]);
      g.save();g.translate(-d*.115,-d*.16);g.lineWidth=d*.42;g.strokeStyle='#fff4ce6e';g.stroke(bands[j]);g.restore();
    }
    g.strokeStyle='#fff3b859';g.lineWidth=z*.32;g.stroke(dots);
    for(const [x,y,j] of tips){
      const fresh=f.age[f.ids[j]]>t-4;
      disk(g,x,y,z*(fresh?.78:.52),fresh?'#fffde0':side?'#ffe1a0':'#afffd1');
      if(fresh)glow(g,x,y,3.5*z,side?'#ffc16199':'#8cfcd791');
    }
    g.restore();
  }
  // 同一冻结或沉积时间戳对应同一亮度。历史回看只读取当前帧的时间戳。
  function front(box,s,f,side,v,p,t){
    const {g,w,h}=box,n=s.spec.size,z=p.z;
    const colors=side?['#492d47','#be5b71','#f07c55','#ffb771','#fff4c2']:
      ['#174558','#168681','#20c698','#5dedd9','#efffc0'];
    for(const i of f.ids||s.spec.cells){
      if(!f.age[i])continue;
      const [x,y]=p.screen(i%n,i/n|0);
      if(x< -z||y< -z||x>w+z||y>h+z)continue;
      const age=t+1-f.age[i],level=age<2?4:age<5?3:age<8?2:age<12?1:0;
      disk(g,x,y,z*(level?.61:.53),colors[level]);
      if(level===4)glow(g,x,y,2.3*z,colors[3]+'85');
    }
  }
  CA.minerals={backdrop,crystal,coral,front};
})(window.CA=window.CA||{});
