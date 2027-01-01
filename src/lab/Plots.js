(function(CA) {
  'use strict';
  // A 为基准，B 为对照。与 main.css 的 --side-a、--side-b 一起校验。
  const inks=Object.freeze(['#78ead0','#ffc17e']);
  function surface(canvas) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w||!h) return;
    const scale=Math.min(2,window.devicePixelRatio||1);
    const pw=Math.round(w*scale),ph=Math.round(h*scale);
    if (canvas.width!==pw||canvas.height!==ph) { canvas.width=pw;canvas.height=ph; }
    const g=canvas.getContext('2d');
    g.setTransform(pw/w,0,0,ph/h,0,0);
    g.clearRect(0,0,w,h);
    g.setLineDash([]);
    g.lineWidth=1;
    g.font='12px ui-monospace,monospace';
    g.textAlign='left';
    return {g,w,h};
  }
  function line(g,color,points,width=1.4) {
    g.beginPath();g.lineWidth=width;g.strokeStyle=color;
    for(const [x,y] of points)g.lineTo(x,y);
    g.stroke();
  }
  function spark(canvas,series,t,color,accessors) {
    const box=surface(canvas);
    if (!box) return;
    const {g,w,h}=box;
    accessors.forEach((read,i)=>{
      const pts=[];
      for(let k=0;k<=t;k++) pts.push([2+(w-5)*k/Math.max(1,t),h-3-(h-6)*read(series[k])]);
      g.setLineDash(i?[3,3]:[]);
      const tone=i?'#c0d5eb':color;
      line(g,tone,pts);
      g.fillStyle=tone;
      g.beginPath();g.arc(...pts[t],2.1,0,Math.PI*2);g.fill();
    });
  }

  function cobweb(box,s,i){
    const {g,w,h}=box,f=s.frames[i],t=s.t,color=inks[i];
    const extent=Math.min(w-52,h-58),left=(w-extent)/2,top=(h-extent)/2;
    const px=x=>left+x*extent,py=y=>top+(1-y)*extent;
    const circle=(x,y,r,tone)=>{
      g.beginPath();g.fillStyle=tone;g.arc(px(x),py(y),r,0,Math.PI*2);g.fill();
    };
    g.fillStyle='#92b6c6';g.textAlign='center';
    for(let n=0;n<=5;n++){
      const v=n/5;
      line(g,'#244151',[[px(v),py(0)],[px(v),py(1)]],.8);
      line(g,'#244151',[[px(0),py(v)],[px(1),py(v)]],.8);
      g.fillText(String(v),px(v),py(0)+18);
      g.fillText(String(v),px(0)-16,py(v)+4);
    }
    g.setLineDash([4,5]);line(g,'#a3bbca',[[px(0),py(0)],[px(1),py(1)]]);g.setLineDash([]);
    line(g,color,Array.from({length:257},(_,j)=>{
      const q=j/256;return [px(q),py(s.params[i]*q*(1-q))];
    }),2.7);
    for(let j=Math.max(1,t-47);j<=t;j++){
      const x=f[j-1].x,y=f[j].x;
      g.globalAlpha=.14+.86*((48-t+j)/48)**3;
      line(g,j===t?'#fffcdf':color,[[px(x),py(x)],[px(x),py(y)],[px(y),py(y)]],j===t?2.3:1.05);
      circle(x,y,j===t?4:2.3,'#fff5d9');
    }
    g.globalAlpha=1;
    circle(f[t].x,f[t].x,8,color+'61');circle(f[t].x,f[t].x,4,'white');
    return '第 '+t+' 步　x = '+f[t].x.toFixed(6)+'　r = '+s.params[i].toFixed(2);
  }
  const sources=['#7cc4f4','#93e9cf','#fdcb6d','#ff9567','#dd92c7','#ad9bfd','#c8e88b','#e2faff'];
  function draw(canvas,study,i,pick,alternate=false) {
    const box=surface(canvas);
    if (!box) return;
    const {g,w,h}=box, {frames,t,id,spec}=study;
    const f=frames[i],color=inks[i];
    if(id==='l-system')return CA.lsystemPlot.paint(box,f[t],i);
    if(id==='mobius')return CA.mobiusPlot.paint(box,f[t],i,{small:true});
    if(id==='network-bridge')return CA.networkPlot.paint(box,f[t],i,{small:true});
    if(id==='prime-spiral')return CA.spiralPlot.paint(box,f[t].n,study.config,i);
    if(id==='random-walk')return CA.walkPlot.draw(box,study,i,alternate);
    if(id==='map'&&alternate)return cobweb(box,study,i);
    g.fillStyle=color;
    if(id==='eca') {
      const rows=Math.max(12,t+1);
      // 000 → 1 会让远离中心的空白区同时点亮，两侧必须一起显示完整格宽。
      const full=study.params.some(rule=>rule&1);
      const dx=Math.min((w-12)/(full?257:2*rows-1),(h-12)/rows);
      const x0=(w-257*dx)/2,y0=(h-rows*dx)/2;
      canvas.origin={x0,y0,dx};
      for(let n=0;n<=t;n++) {
        const row=f[n].cells;
        for(let k=0;k<row.length;k++)if(row[k]){
          if(alternate)g.fillStyle=n?sources[spec.key(f[n-1].cells,k)]:color;
          g.fillRect(x0+k*dx,y0+n*dx,dx>.5?Math.max(1,dx-.18):dx,dx);
        }
      }
      if(pick&&pick.t<=t) {
        const x=x0+(pick.x+.5)*dx,y=y0+(pick.t+.5)*dx;
        g.lineWidth=2;g.strokeStyle='#fff';
        g.beginPath();g.arc(x,y,Math.max(6,dx),0,Math.PI*2);g.stroke();
        const bits=pick.t ? spec.key(f[pick.t-1].cells,pick.x).toString(2).padStart(3,'0'):'初态';
        if(pick.t){
          g.strokeStyle='#ffe9a4';g.lineWidth=1.4;
          g.strokeRect(x-1.5*dx,y-1.5*dx,3*dx,dx);
        }
        return '第 '+pick.t+' 步 · 第 '+(pick.x+1)+' 列　'+bits+' → '+f[pick.t].cells[pick.x];
      }
      return '末行 '+f[t].count+'　累计 '+f[t].total;
    }
    const x=k=>40+(w-58)*k/Math.max(120,t);
    const y=v=>16+(h-42)*(1-v);
    g.fillStyle='#99b2be';
    for(let n=0;n<=4;n++) {
      const v=n/4;
      line(g,'#263943',[[36,y(v)],[w-14,y(v)]],1);
      if (h>135||n%2===0)g.fillText(String(v),3,y(v)+4);
      const k=Math.round(Math.max(120,t)*v);
      if (w>220||n%2===0)g.fillText(k,x(k)-8,h-5);
    }
    for(const key of ['x','y']) {
      g.setLineDash(key==='x'?[]:[4,5]);
      const tone=key==='x'?color:'#ebf1fa';
      line(g,tone,f.slice(0,t+1).map((d,k)=>[x(k),y(d[key])]),key==='x'?2:1.2);
      g.fillStyle=tone;
      g.beginPath();g.arc(x(t),y(f[t][key]),3,0,2*Math.PI);g.fill();
    }
    const {distance,lambda,first}=f[t];
    if(first!==null)line(g,'#fff9',[[x(first),10],[x(first),h-22]],1);
    return '距离 '+(distance?distance.toExponential(1):'0')+'　λ '+(lambda===null?'—':lambda.toFixed(3))+'　分离 '+(first??'—');
  }
  CA.plots={inks,surface,line,spark,draw,sources};
})(window.CA=window.CA||{});
