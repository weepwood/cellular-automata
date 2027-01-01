/** 萤火节拍。只读取逻辑帧，播放器、图表和导出共用同一套数值。 */
(function(CA){
  'use strict';
  const slots=24,slotMs=60;
  const strength=(count,total)=>Number(Math.sqrt(count/total).toFixed(4));
  function sample(f,step){
    const bins=Array(slots).fill(0);
    for(const phase of f.phase)bins[Math.floor(phase*slots)]++;
    const order=Number(Math.min(1,f.order).toFixed(6));
    return {step,order,flashes:f.lights,hz:Math.round(330+440*order),
      strength:strength(f.lights,f.phase.length),bins};
  }
  // 暂停试听是一次相位扫描。保留空桶之间的间隔，两个反相峰相差半圈。
  function circle(row){
    const total=row.bins.reduce((a,b)=>a+b,0);
    return row.bins.flatMap((count,i)=>count?[{offsetMs:i*slotMs,hz:row.hz,strength:strength(count,total)}]:[]);
  }
  function table(study,side){
    CA.checkLab(study.id==='fire'&&(side===0||side===1));
    const copy=new CA.Study('fire',study.config),events=[];
    for(let step=0;step<=study.t;step++){
      copy.seek(step);
      events.push(sample(copy.history.current[side],step));
    }
    return {format:'oc-fire-beats',version:1,side:side?'B':'A',slots,slotMs,
      recipe:JSON.parse(study.export()),events};
  }
  CA.fireBeats={slots,sample,circle,table};
})(window.CA=window.CA||{});
