/** 一条线的旅行。只在创建作品时复制取样，所有变换都在独立的场景中完成。 */
(function(M,CA){
  'use strict';
  const W=121,H=91,LIMIT=600;
  const check=ok=>{if(!ok)throw Error('作品的版本、轨迹或参数无效。请使用本馆导出的 JSON。');};
  const integer=(n,l,h)=>Number.isSafeInteger(n)&&n>=l&&n<=h;
  const sources={forest:'分形森林',city:'双曲城市',maze:'非欧迷宫',loop:'莫比乌斯回廊',fourier:'傅里叶画稿',cube:'高维投影',post:'邮局路径',weave:'跨馆合奏'};
  const symmetries=[1,2,3,6],rules=['B3/S23','B36/S23','B2/S'];
  const validPoints=points=>points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.hypot(...p)<=2.00001);
  // Two closed loops share an arc-length clock. Store just these samples to keep nested mixes bounded.
  function weave(a,b,weight=50,offset=0,reverse=false){
    check(integer(weight,5,95)&&integer(offset,0,191)&&typeof reverse==='boolean');
    for(const line of [a,b]){
      check(line&&typeof line.kind==='string'&&(line.kind==='pendulum'||Object.hasOwn(sources,line.kind)));
      check(Array.isArray(line.points)&&line.points.length===192&&validPoints(line.points)&&M.resample(line.points,192));
    }
    const points=a.points.map((p,i)=>p.map((x,j)=>{
      const y=b.points[(192+offset+(reverse?-i:i))%192][j];
      return x+(y-x)*weight/100;
    }));
    check(M.resample(points,192));
    const copy=s=>({kind:s.kind,points:s.points.map(p=>p.slice())});
    return {kind:'weave',a:copy(a),b:copy(b),weight,offset,reverse,points};
  }
  function voice(source){
    return {kind:source.kind||'pendulum',points:M.resample(source.points,192)};
  }
  // 旧摆迹只有 angle、end 和 points。实验台传入的附加字段只描述取线侧和已发生的推动。
  function provenance({step,side,second,pushes,end,points}){
    if(step===undefined)return {};
    check(integer(step,1,CA.models.get('pendulum').limit)&&integer(side,0,1));
    check(end===step*4/100&&points.length<=step*4+1&&Object.values(CA.chaos.secondAngle).includes(second));
    check(Array.isArray(pushes)&&pushes.length<=96);
    let min=0;
    return {side,step,second,pushes:pushes.map(e=>{
      check(e&&typeof e==='object');
      const {at,x,y}=e;
      check(integer(at,min,step-1)&&integer(x,0,400)&&integer(y,0,400));
      min=at+1;
      return {at,x,y};
    })};
  }
  function traceSample({points,end},i){
    check(integer(i,0,points.length-1));
    const tick=Math.round(end*100)-(points.length-1-i);
    return {time:tick/100,step:Math.floor(tick/4),quarter:tick%4,point:points[i]};
  }
  function validate(source){
    if(source?.kind==='weave'){
      const {a,b,weight,offset,reverse}=source;
      check([weight,offset,reverse].every(v=>v!==undefined));
      return weave(a,b,weight,offset,reverse);
    }
    const {points,angle,end}=source||{};
    const ink=source?.kind!==undefined;
    check(Array.isArray(points)&&integer(points.length,ink?2:5,ink?600:801));
    if(ink)check(typeof source.kind==='string'&&Object.hasOwn(sources,source.kind));
    else check(Number.isFinite(angle)&&Math.abs(angle)<=180&&Number.isFinite(end)&&end+1e-8>=(points.length-1)/100&&end<1e8);
    check(validPoints(points));
    check(M.resample(points,192));
    return {points:points.map(p=>p.slice()),...(ink?{kind:source.kind}:{angle,end,...provenance(source)})};
  }

  function fit(path,w,h,pad){
    const bounds=[0,1].map(k=>[Math.min(...path.map(p=>p[k])),Math.max(...path.map(p=>p[k]))]);
    const factor=Math.min(...bounds.map(([l,u],i)=>((i?h:w)-pad*2)/Math.max(u-l,1e-9)));
    return path.map(p=>bounds.map(([l,u],i)=>((i?h:w)/2+(p[i]-(l+u)/2)*factor)));
  }
  // Rotate whole strokes. Joining the end of one to the start of the next would add false seeds.
  function pattern(curve,copies){
    check(symmetries.includes(copies));
    if(copies===1)return [curve];
    const size=Math.max(...curve.map(([x,y])=>Math.hypot(x,y)));
    return M.range(copies,j=>{
      const t=j*M.tau/copies,a=Math.cos(t),b=Math.sin(t);
      return curve.map(([x,y])=>[a*(x+size*.72)-b*y,b*(x+size*.72)+a*y]);
    });
  }
  function rasterize(curve,margin,copies=1){
    const grid=new CA.Grid(W,H);
    const pts=fit(pattern(curve,copies).flat(),W-1,H-1,margin).map(p=>p.map(x=>Math.round(Number(x.toFixed(7)))));
    for(let i=1;i<pts.length;i++)if(i%curve.length)grid.paintLine(...pts[i-1],...pts[i],1);
    return {data:grid.data,count:grid.population(),overlap:pts.length-new Set(pts.map(p=>p.join())).size};
  }
  const make=key=>M.create(M.halls.find(h=>h.key===key));
  class Artwork{
    constructor(source,terms=18,margin=8){
      this.source=validate(source);this.copies=1;this.rule=rules[0];
      check(integer(terms,1,96)&&integer(margin,3,26));
      this.margin=margin;
      this.drawing=make('fourier');
      this.drawing.v=terms;
      this.drawing.loadTrace(this.source.points);
      this.drawing.pointer=undefined;
      this.drawing.action=function(){this.original=!this.original;};
      this.garden=make('garden');
      this.garden.limit=LIMIT;
      this.garden.pointer=undefined;
      this.garden.action=()=>this.sow();
      this.sow();
    }
    preview(margin=this.margin,copies=this.copies){
      check(integer(margin,3,26));
      return rasterize(this.drawing.curve,margin,copies);
    }
    sow(margin=this.margin,gen=0,copies=this.copies,rule=this.rule){
      check(integer(gen,0,LIMIT)&&rules.includes(rule));
      this.seed=this.preview(margin,copies);
      this.copies=copies;this.rule=rule;this.garden.setRule(rule);
      this.margin=margin;this.terms=this.drawing.v;
      this.garden.seed(this.seed.data,gen);
    }
    encode(draft=false){
      check(draft||this.terms===this.drawing.v);
      const format=['weave','cube','post'].includes(this.source.kind)?{version:3,copies:this.copies}:this.source.kind||this.copies!==1||this.rule!==rules[0]?{version:2,copies:this.copies}:{version:1};
      return JSON.stringify({type:'mathverse-line',...format,source:this.source.kind==='weave'?{...this.source,points:undefined}:this.source,
        closure:'segment',samples:192,terms:this.terms,margin:this.margin,
        rule:this.rule,wrap:true,generation:this.garden.generation,rate:this.garden.v});
    }
    static read(text){
      check(typeof text==='string'&&text.length<=65536);
      let record;
      try{record=JSON.parse(text);}catch{throw Error('JSON 内容不完整。');}
      check(record?.type==='mathverse-line'&&[1,2,3].includes(record.version)&&record.closure==='segment'&&record.samples===192);
      check((record.version===3)===['cube','post','weave'].includes(record.source?.kind));
      if(record.version===1)check(record.rule===rules[0]&&record.copies===undefined&&record.source?.kind===undefined);
      else check(symmetries.includes(record.copies)&&rules.includes(record.rule));
      check(record.wrap===true&&integer(record.rate,1,20));
      check(integer(record.generation,0,LIMIT)&&integer(record.terms,1,96)&&integer(record.margin,3,26));
      const art=new Artwork(record.source,record.terms,record.margin);
      art.garden.v=record.rate;
      art.sow(record.margin,record.generation,record.copies??1,record.rule);
      return art;
    }
  }
  Artwork.limit=LIMIT;
  function sketch(c,pts,w,h,color,close=false){
    const path=fit(pts,w,h,Math.min(w,h)*.1);
    if(close){c.setLineDash([6,6]);M.line(c,[path.at(-1),path[0]],M.gold,1.6);c.setLineDash([]);}
    M.line(c,path,color+'21',8);M.line(c,path,color,2);
    if(close){M.point(c,...path[0],4);M.point(c,...path.at(-1),4,M.gold);}
    return path;
  }
  function mosaic(c,data,w,h){
    const s=Math.min(w/(W+3),h/(H+3));
    for(let i=0;i<data.length;i++)if(data[i]){
      const x=w/2+(i%W-60)*s,y=h/2+(Math.floor(i/W)-45)*s;
      M.circle(c,x,y,s*.44,i%7?M.mint:M.gold);
    }
  }
  function triptych(art){
    const canvas=document.createElement('canvas');canvas.width=1800;canvas.height=880;
    const c=canvas.getContext('2d'),{source,drawing,garden}=art;
    c.fillStyle='#07131f';c.fillRect(0,0,1800,880);
    c.font='600 41px system-ui';c.fillStyle='#e6f7fb';c.fillText('一条线的旅行',58,86);
    c.textAlign='right';c.font='500 24px system-ui';c.fillStyle=M.mint;c.fillText('M A T H V E R S E     /     数学宇宙博物馆',1742,82);
    c.textAlign='left';
    const subtitles=[
      source.kind?sources[source.kind]+'   ·   '+source.points.length+' 点':'初角 '+source.angle+'°   ·   '+((source.points.length-1)/100).toFixed(2)+' 秒   ·   '+source.points.length+' 点',
      drawing.v+' 个频率项   ·   均方根误差 '+drawing.error.toFixed(4),
      art.rule+(art.copies>1?' × '+art.copies:'')+'   ·   第 '+garden.generation+' 代   ·   '+garden.grid.population()+' 个活格'
    ];
    [source.kind?'采集线条':'截取摆迹','旋转重建','元胞生长'].forEach((title,i)=>{
      c.save();c.translate(54+i*570,138);
      M.skyForArt(c,552,540,i);
      if(i===2)mosaic(c,garden.grid.data,552,540);
      else sketch(c,i?drawing.curve:source.points,552,540,i?M.gold:M.mint,i===0);
      c.fillStyle=M.mint;c.font='24px monospace';c.fillText('0'+(i+1),8,602);
      c.fillStyle='#f3fcff';c.font='600 30px system-ui';c.fillText(title,60,603);
      c.fillStyle='#bad0dc';c.font='22px system-ui';c.fillText(subtitles[i],8,650);
      c.restore();
    });
    return canvas;
  }
  function skyForArt(c,w,h,i){
    const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,h*.75);
    g.addColorStop(0,['#183852','#30294a','#124339'][i]);g.addColorStop(1,'#0a1b29');
    c.fillStyle=g;c.fillRect(0,0,w,h);M.stars(c,w,h,190,i+12);
  }
  Object.assign(M,{weave,voice,sources,pattern,symmetries,rules,Artwork,fit,rasterize,sketch,mosaic,triptych,skyForArt,traceSample});
})(window.MV,window.CA);
