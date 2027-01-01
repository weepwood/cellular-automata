'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');

// 与双击入口共用实际脚本顺序，新增目录项也会进入复算矩阵。
global.window={addEventListener(){},matchMedia:()=>({matches:true})};
const {inspect}=require('./startup');
const {boot,covers}=inspect(path.join(__dirname,'..'));
for(const {src} of [...boot,...covers])require('../'+src);
const {CA,MV}=window;

for(const id of CA.catalog.labOrder){
  const spec=CA.models.get(id);
  test(spec.name+' 参数端点、预设、跨检查点回看与双侧配方复算',()=>{
    const config={b:spec.max};
    if(id==='network-bridge')config.edits=[1,2,3].map(id=>({side:0,type:'move',id,x:100*id,y:300}));
    if(spec.field||spec.group){
      const mid=Math.floor((spec.size||20)/2);
      config.events=[0,16].map(at=>id==='brain'?{at,state:1,cells:[mid*spec.size+mid]}:{at,x:mid,y:mid});
    }
    const source=new CA.Study(id,config);
    for(const b of [spec.min,...spec.presets.map(([,p])=>p)]){
      const variant=source.change({b});
      variant.seek(2);
      assert.equal(CA.Study.read(variant.export()).study.config.b,b);
    }
    assert.throws(()=>source.change({b:spec.max+spec.step}));
    assert.throws(()=>source.seek(spec.limit+1));
    const target=Math.min(33,source.spec.limit);
    source.seek(target);
    const saved=source.export(),{study,step}=CA.Study.read(saved);
    assert.equal(step,target);
    study.seek(step);
    source.seek(Math.min(15,Math.floor(target/2)));
    source.seek(step);
    assert.equal(source.export(),saved);
    assert.deepEqual(source.frames,study.frames);
    if(spec.field){
      assert.deepEqual(source.history.current,study.history.current);
      for(const [side,f] of study.history.current.entries()){
        assert.deepEqual(spec.measure(f),study.frames[side][step]);
      }
    }
  });
}

test('21 个参数地图 JSON 往返与复算，每个 CSV 样本的指标等于配方在目标步的 B 侧读数',()=>{
  let total=0;
  for(const id of CA.catalog.labOrder){
    const source=new CA.Study(id);
    source.seek(Math.min(3,source.spec.limit));
    const scan=new CA.Scan(source);
    scan.start();
    while(scan.running)scan.step(Infinity);
    assert.equal(scan.batch.length,15);
    const json=scan.export(),restored=CA.Scan.read(json);
    assert.equal(restored.verify(),true);
    while(restored.running)restored.step(Infinity);
    assert.equal(restored.export(),json);
    assert.equal(restored.checks.length,15);
    assert.ok(restored.checks.every((c,i)=>c.status==='match'&&c.value===scan.batch[i].value),id);
    const csv=scan.csv().split('\r\n');
    assert.equal(csv.length,16);
    for(const r of scan.batch){
      assert.equal(r.status,'done',id+' '+r.error);
      const {study,step}=CA.Study.read(r.recipe);
      study.seek(step);
      assert.ok(csv[r.index].endsWith(',"'+r.recipe.replaceAll('"','""')+'"'));
      assert.equal(study.id,id);
      assert.equal(step,r.target);
      assert.equal(study.params[1],r.b);
      assert.equal(study.frames[1][step][scan.key],r.value);
      total++;
    }
  }
  assert.equal(total,315);
});

test('十二馆封面、主视图、无限版和一次推进均能给出有效绘制坐标与读数',()=>{
  const gradient={addColorStop(){}};
  let calls=0;
  function draw(...args){
    calls++;
    for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),'绘制坐标应为有限数');
  }
  const context=new Proxy({
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    measureText:s=>({width:String(s).length*10})
  },{get:(c,key)=>c[key]??draw});
  global.Path2D=class {moveTo=draw;lineTo=draw;arc=draw;closePath=draw;bezierCurveTo=draw;quadraticCurveTo=draw;};
  const canvas=()=>({width:480,height:270,getContext:()=>context});
  global.document={createElement:canvas};
  assert.equal(MV.halls.length,12);
  for(const hall of MV.halls){
    const before=calls;
    MV.cover(canvas(),hall);
    assert.ok(calls>before,hall.key);
    const scenes=[MV.create(hall)];
    if(['maze','city'].includes(hall.key))scenes.push(MV.infinite(hall.key==='city'));
    for(const s of scenes){
      const view=MV.frame(canvas(),480,270);
      for(const dt of [0,.05]){
        if(dt){s.t+=dt;s.advance?.(dt);}
        const reading=MV.draw(s,view);
        assert.ok(typeof reading==='string'&&reading.length,hall.key);
        assert.doesNotMatch(reading,/NaN|Infinity|undefined/);
      }
    }
  }
});

test('对照色与 CSS 变量一致，深底文字和浅色徽标上的深字对比度均达 4.5:1',()=>{
  const css=require('node:fs').readFileSync(path.join(__dirname,'../styles/main.css'),'utf8');
  const colors=['a','b'].map(key=>css.match(new RegExp('--side-'+key+':\\s*(#[0-9a-f]{6});'))[1]);
  assert.deepEqual(colors,CA.plots.inks);
  assert.deepEqual(colors,['#78ead0','#ffc17e']);
  function luminance(color){
    const [r,g,b]=color.slice(1).match(/../g).map(hex=>{
      const x=parseInt(hex,16)/255;
      return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
    });
    return .2126*r+.7152*g+.0722*b;
  }
  for(const [i,ink] of colors.entries()){
    const backgrounds=['#070f1a','#101e2d','#08131f','#0b141c','#0c141b','#132636',
      ...(i?['#453229','#473329','#473124','#3b2d20']:['#183832','#1e3935','#204039'])];
    for(const bg of backgrounds){
      const ratio=(luminance(ink)+.05)/(luminance(bg)+.05);
      assert.ok(ratio>=4.5,ink+' / '+bg+' '+ratio);
    }
  }
});
