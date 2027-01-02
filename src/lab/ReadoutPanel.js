/** 把可复核的量放回实验台。读数使用逻辑步，逐行浏览不移动主时间轴。 */
(function(CA){
  'use strict';
  const source=CA.readouts;
  const sign=x=>Math.abs(x)<.000005?'0.00000':(x>0?'+':'')+x.toFixed(5);
  const short=n=>{const s=String(n);return s.length>8?s.slice(0,3)+'…'+s.slice(-3):s;};
  const where=(s,k)=>(k?'B':'A')+' 侧 · 第 '+s.t+' 步';
  function sand(s,k){
    const {initial,added,lost,total,balanced,rows}=source.sand(s,k);
    const mismatch=balanced?null:rows.find(f=>!f.ok);
    return {
      ok:balanced,status:where(s,k)+(balanced?' · 逐步平衡':' · 第 '+mismatch.step+' 步起账目有差异'),
      selected:mismatch?Math.max(0,mismatch.step-1):undefined,
      formula:'初始量 + 累计投入 = 存量 + 累计流失\n'+initial+' + '+added+
        (initial+added===total+lost?' = ':' ≠ ')+total+' + '+lost+' 粒',
      note:(s.config.closed?'封闭边界把外向份额留在原格。':'开放边界只计越界的沙粒。')+
        '每一行的期末存量来自逐格盘点。选择步数可核对该步与累计账目。',
      columns:['步','期初','投入','流失','期末'],length:s.t,
      empty:'第 0 步只有初始量。前进一步可查看第一笔流水。',
      item(i){
        const f=rows[i+1];
        return {cells:[f.step,f.opening,f.stepAdded,f.stepLost,f.total],
          explain:'第 '+f.step+' 步 · '+f.opening+' + '+f.stepAdded+' − '+f.stepLost+(f.difference?' ≠ ':' = ')+f.total+
            ' 粒，单步差额 '+f.difference+' 粒。累计 '+initial+' + '+f.added+(f.residual?' ≠ ':' = ')+f.total+' + '+f.lost+
            ' 粒，累计差额 '+f.residual+' 粒。'+(f.ok?'':'请核对本步记录。')};
      }
    };
  }
  function fire(s,k){
    const {rows,x,y,length,count,value,order,error}=source.fire(s,k);
    const selected=rows.reduce((best,r)=>r.count>best.count?r:best,rows[0]).index;
    const ok=error<1e-12;
    return {
      ok,status:where(s,k)+' · 集中度 '+order.toFixed(3)+(ok?'':' · 向量和有差异'),
      formula:'R = √(X² + Y²) / '+count+'\nX = '+sign(x)+'　Y = '+sign(y)+'\n'+length.toFixed(5)+' / '+count+' ≈ '+value.toFixed(6),
      note:'每只的相位 p 贡献 (cos 2πp, sin 2πp)。按相位图的 '+rows.length+' 格分别求和，再合并向量。相反方向会抵消。与逐只求和相差 '+error.toExponential(2)+'，显示值已舍入。',
      columns:['相位格','只数','Σ cos','Σ sin'],length:rows.length,selected,
      item(i){
        const r=rows[i];
        return {cells:[i+1,r.count,sign(r.x),sign(r.y)],
          explain:'第 '+(i+1)+' 格 · '+i+'/'+rows.length+' ≤ p < '+(i+1)+'/'+rows.length+
            '。'+r.count+' 只贡献向量 ('+sign(r.x)+', '+sign(r.y)+')，合向量长度 '+Math.hypot(r.x,r.y).toFixed(5)+'。'};
      }
    };
  }
  function walk(s){
    const {t,config:{dimension:d}}=s,ways=2*d;
    const {total,home,first,returned,earlier,balanced,rows}=source.walk(s);
    const percent=n=>CA.randomWalk.percent(Number(n)/Number(total));
    return {
      ok:balanced,status:d+'D · 第 '+t+' 步 · '+(balanced?'整数计数吻合':'计数有差异'),
      formula:'等可能路径 '+ways+'^'+t+' = '+total+' 条\n'+(t?
        '首次 = 在家 − 早先回过又在家\n'+home+' − '+earlier+' = '+first+' 条\n至今回过家 '+returned+' 条':
        '起点在家，尚未发生回返。')+
        '\n本步首次 '+percent(first)+' · 此刻在家 '+percent(home)+' · 回过家 '+percent(returned),
      note:'按第一次回家的步数分组。接一段闭路会在本步在家，接任意走法都计入至今回过家。条数除以总路径数得到有限步精确概率，百分比已舍入。换种子只影响抽样，无法从有限步推断永不回家。点行可查看完整整数。',
      columns:['首返步','首次条数','此刻在家','回过家'],length:rows.length,stride:2,
      empty:'首次回家最早在第 2 步，奇数步无法回到原点。',
      item(i){
        const r=rows[i];
        return {cells:[r.step,short(r.first),short(r.here),short(r.ever)],
          explain:'第 '+r.step+' 步首次回家，剩 '+(t-r.step)+' 步。接闭路 '+r.first+' × '+r.suffix+
            ' = '+r.here+' 条此刻在家。接任意路径 '+r.first+' × '+r.all+' = '+r.ever+' 条回过家。'};
      }
    };
  }
  const models={sand:['沙堆流水',sand],fire:['相位向量',fire],'random-walk':['回返计数',walk],
    lorenz:['首次越阈',CA.chaosReports.lorenz],pendulum:['分段能量',CA.chaosReports.pendulum]};
  CA.mountLabReadout=lab=>{
    const panel=CA.mountReadout('lab',()=>{
      lab.app.pause();
      // 与打开实验面板一致，定位在已显示的逻辑步，取消尚未完成的重算请求。
      if(lab.target!=null){lab.target=null;lab.draw();}
    },{launcher:document.getElementById('lab-readout-open'),returnTo:document.getElementById('lab-more')});
    lab.readout=panel;
    return s=>{
      const model=models[s.id];
      if(!model){panel.update(null);return;}
      // 以已计算的帧作为标识，换配方或在同一步重算也会更新。
      const cursor=s.frames[1][s.t];
      panel.update(s.id,model[0]+' · 第 '+s.t+' 步',cursor,(k,compare)=>model[1](s,k,compare),
        s.id==='random-walk'?null:lab.visible);
    };
  };
})(window.CA);
