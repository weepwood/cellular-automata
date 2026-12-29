(function(CA){
  'use strict';
  const {surface,inks,line}=CA.plots;
  const $=id=>document.getElementById('plot-'+id);
  function diagnostics(study) {
    const {frames,t,spec}=study,fish=spec.fish;
    const secondary=fish?'M':'local';
    const set=series=>series.slice(0,t+1);
    const xy=series=>set(series).map(f=>[f.P,f[secondary]]);
    function chart(target,phase) {
      const result=surface(target);
      if(!result)return;
      const {g,w,h}=result;
      const x=u=>32+(w-49)*u,y=v=>h-25-(h-41)*v;
      g.fillStyle='#c3d3df';
      for(let i=0;i<=4;i++){
        const f=i/4;
        line(g,'#2a414d',[[x(0),y(f)],[x(1),y(f)]],1);
        line(g,'#22333d',[[x(f),y(0)],[x(f),y(1)]],1);
        g.fillText(f,0,y(f)+4);
        if(phase||t>=4||i%4===0)g.fillText(phase?f:Math.round(t*f),x(f)-8,h-5);
      }
      for(let i=0;i<2;i++){
        const path=phase?xy(frames[i]):set(frames[i]).map((f,j)=>[j/(t||1),f.P]);
        const points=path.map(([u,v])=>[x(u),y(v)]);
        line(g,inks[i],points,1.9);
        CA.habitat.dot(g,...points[t],3.5,inks[i]);
        if(!phase) {
          g.setLineDash([4,4]);
          line(g,inks[i],set(frames[i]).map((f,k)=>[x(k/(t||1)),y(f[secondary])]));
          g.setLineDash([]);
        }
      }
    }
    const name=fish?'旋转 M':'局部 P';
    $('intro').textContent='第 '+t+' 步 · 横轴为步数，实线为同向 P，虚线为'+name+'。';
    $('label').textContent='横轴 同向 P　纵轴 '+name+'　圆点为当前步';
    $('explain').textContent=fish?'左上方代表围绕群心环游，右下方代表朝相近方向游动。两项都低时，也可能是分散的小群或反向游动。':
      '全局 P 衡量整群方向。局部 P 先在每只鸟周围 68 单位内计算（含自身），再取平均。局部高而全局低时，可能出现方向不同的小群。';
    for(let i=0;i<2;i++){
      const frame=frames[i][t],key=i?'B':'A';
      $('data-'+key).textContent=key+'　P '+frame.P.toFixed(3)+'　'+name+' '+frame[secondary].toFixed(3);
    }
    $('events').textContent=study.config.events.length?'惊扰发生在第 '+study.config.events.map(e=>e.at).join('、')+' 步。':'';
    chart($('time'),false);chart($('phase'),true);
  }
  CA.diagnostics=diagnostics;
})(window.CA=window.CA||{});
