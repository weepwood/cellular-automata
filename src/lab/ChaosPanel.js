/** 混沌实验的二级读数。图上的白点和明细行共用一个索引，点行只移动核算游标。 */
(function(CA){
  'use strict';
  const source=CA.readouts;
  const show=x=>x===0?'0':Math.abs(x)<.001?x.toExponential(3):String(+x.toFixed(6));
  const signed=x=>(x>0?'+':'')+show(x);
  const tuple=q=>'('+q.map(show).join(', ')+')';
  const hitText=first=>first===null?'尚未越阈':'第 '+first+' 步首次越阈';
  function plot(canvas,rows,selected,hit,scale,level,compareSteps){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const x=i=>14+(w-28)*i/Math.max(1,rows.length-1);
    const y=v=>h-15-(h-30)*scale(v);
    function stroke(color,width,points,dashed=false){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();
      c.setLineDash(dashed?[10,8]:[]);
      points.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v));
      c.stroke();
    }
    c.save();c.clearRect(0,0,w,h);
    stroke('#a6bfcf',2,[[0,y(level)],[w,y(level)]],true);
    if(hit!=null)stroke('#ffe09e',3,[[x(hit),0],[x(hit),h]]);
    const value=row=>compareSteps?row.distance:row.drift;
    let path=[];
    rows.forEach((r,i)=>{
      if(r.kick){
        // 冲量前后的基准不同，断开旧曲线，从冲量时刻的零漂移重新画。
        stroke('#88efd4',4,path);
        stroke('#ffb681',3,[[x(i-1),0],[x(i-1),h]],true);
        path=[[x(i-1),y(0)]];
      }
      path.push([x(i),y(value(r))]);
    });
    stroke('#88efd4',4,path);
    if(compareSteps)stroke('#ffb681',3,rows.map((r,i)=>[x(i),y(r.fineDistance)]),true);
    const u=x(selected),v=y(value(rows[selected]));
    stroke('#fff9',2,[[u,0],[u,h]]);
    c.fillStyle='#fff';c.beginPath();c.arc(u,v,8,0,2*Math.PI);c.fill();
    c.restore();
  }

  function lorenz(s,k,identical){
    const {start,rho,first,fineFirst,rows}=source.lorenz(s,k,identical);
    const hit=first===null?null:first-start;
    const low=Math.min(-4,...rows.map(r=>Math.floor(Math.log10(Math.min(r.distance||1,r.fineDistance||1)))));
    const scale=d=>d?(Math.log10(d)-low)/(2-low):0;
    const fixed=rho<470/19?'稳定':'失稳';
    const label=(k?'B':'A')+' 侧 · ρ = '+rho+' · '+(identical?'同初值':'Δx₀ = 0.0001');
    return {
      ok:first===fineFirst,status:label+' · '+hitText(first),firstStep:start,hit,selected:hit??undefined,
      formula:'同侧三维距 d = √(Δx² + Δy² + Δz²)，每 0.1 判一次 d > 1。\n'+
        'RK4 步长 0.005，减半至 0.0025 后'+hitText(fineFirst)+'。'+
        (first!==fineFirst?'两种步长结论不同，越阈时刻对步长敏感。':''),
      legend:(identical?'两条距离均为 0。':'对数纵轴 · 实线为原步长，橙虚线为半步长，横线为 1。')+
        '第 '+start+'–'+s.t+' 步，白点为选中样本。',
      graph:(canvas,i)=>plot(canvas,rows,i,hit,scale,1,true),control:'同初值对照',
      note:(start?'从第 '+start+' 步的新投放点重新计时。':'')+
        '非零平衡点在 ρ = 470/19 ≈ 24.74 处发生 Hopf 分岔，本侧平衡点在线性近似下'+fixed+'。有限时间李雅普诺夫指数估计 λ > 0 提示扰动平均放大，单次越阈或正值都不能证明混沌。'+
        (identical?'同初值逐步重合，λ 仍可为正。':'可切到同初值，观察两条轨迹是否分开。'),
      columns:['步','三维距','半步距','λ'],length:rows.length,
      item(i){
        const r=rows[i],delta=r.q.map((v,j)=>v-r.twin[j]);
        const time=(i/10).toFixed(1);
        return {cells:[r.step,show(r.distance),show(r.fineDistance),r.lambda===null?'—':r.lambda.toFixed(4)],
          mark:i===hit?'首次越阈':null,
          raw:'第 '+r.step+' 步 · (x, y, z)\n原轨道 '+r.q.join(', ')+'\n近邻 '+r.twin.join(', ')+
            '\n半步长原轨道 '+r.fine.join(', ')+'\n半步长近邻 '+r.fineTwin.join(', ')+
            '\n归一化切向量 '+r.unit.join(', ')+'\nΣ ln(伸长倍数) = '+r.sum,
          explain:'第 '+r.step+' 步 · 本段 t = '+time+'。Δ(x, y, z) = '+tuple(delta)+'，d ≈ '+show(r.distance)+
            (r.distance>1?' > 1':' ≤ 1')+(i===hit?'，首次越阈':'')+'。同刻原轨道与半步长轨道相距 '+show(r.error)+
            '，两组近邻距相差 '+show(Math.abs(r.distance-r.fineDistance))+'。'+
            (i?'沿 x 方向取单位扰动，按雅可比矩阵同步积分，每步归一。λ = Σ ln(伸长倍数) / t ≈ '+
              show(r.sum)+' / '+time+' ≈ '+show(r.lambda)+'。':'起点尚无时间跨度，λ 未定义。')};
      }
    };
  }

  function pendulum(s,k){
    const {first,rows}=source.pendulum(s,k),last=rows.at(-1);
    const peak=Math.max(...rows.map(r=>Math.abs(r.drift)));
    const event=first===0?'起点已超过':hitText(first);
    const segment=last.segment?'第 '+(last.segment-1)+' 步推摆后':'释放时';
    return {
      ok:true,status:(k?'B':'A')+' 侧 · 第 '+s.t+' 步 · 段内漂移 '+signed(last.drift)+' J',
      firstStep:0,hit:first,selected:last.segment?s.t:(first??s.t),
      formula:segment+' E₀ = '+show(last.base)+' J，段内最大 |E − E₀| = '+show(last.peak)+' J。\n'+
        '累计推摆做功 '+signed(last.work)+' J。A/B 末端距 > 0.5 m，'+event+'。',
      legend:'第 0–'+s.t+' 步 · 漂移范围 ±'+show(peak)+' J，横线为零，白点为所选步。'+
        (last.segment?'橙虚线标出推摆时刻。':''),
      graph:(canvas,i)=>plot(canvas,rows,i,first,r=>.5+.5*r/(peak||1),0,false),
      note:'推摆瞬间的能量变化计为做功，随后重设基准。无阻尼段中的漂移反映积分误差。'+
        (first===0?'初角差已足够大，无需放大就能越阈。':last.segment?'推摆也会改变间距。':'两侧同初角、同条件会重合。')+
        '一次分离不能证明混沌。把两杆初角都设为 0°，可检查静止解。',
      columns:['步','E / J','漂移 / J','间距 / m'],length:rows.length,
      item(i){
        const r=rows[i],crossing=i===first?(i?'首次越阈':'起点已超过'):'';
        const mark=[crossing,r.kick?'推摆后':''].filter(Boolean).join(' · ');
        const push=r.kick?'第 '+(i-1)+' 步推摆，积分前 E 从 '+show(rows[i-1].energy)+' 变为 '+show(r.base)+
          ' J，做功 '+signed(r.added)+' J。':'';
        return {cells:[i,show(r.energy),signed(r.drift),show(r.distance)],mark,
          raw:'第 '+i+' 步 · (a, b, u, v)\n'+r.q.join(', ')+(r.kick?'\n推后积分前 '+r.kick.join(', '):'')+
            '\nE = '+r.energy+' J，E₀ = '+r.base+' J\n末端 '+r.tip.join(', ')+' m\n另一侧 '+r.other.join(', ')+' m',
          explain:'第 '+i+' 步 · '+(i*.04).toFixed(2)+' 秒。'+push+'末端 '+tuple(r.tip)+' m，另一侧 '+tuple(r.other)+
            ' m，间距 '+show(r.distance)+(r.distance>.5?' > ':' ≤ ')+'0.5 m'+(crossing?'，'+crossing:'')+
            '。角度与角速度 (a, b, u, v) = '+tuple(r.q)+'（rad，rad/s）。E = u² + v²/2 + uv cos(a−b) − 9.81(2 cos a + cos b) ≈ '+
            r.energy.toFixed(10)+' J，减去段基准 '+r.base.toFixed(10)+' J，漂移 '+signed(r.drift)+' J。'};
      }
    };
  }
  CA.chaosReports={lorenz,pendulum};
})(window.CA);
