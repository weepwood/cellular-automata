'use strict';
// 在源码、静态包和内联包中执行同一组交互。浏览器中的触控和几何另由 access-flows 检查。
const vm=require('node:vm'),assert=require('node:assert/strict');
const {inspect}=require('./startup'),fixture=require('./dom-fixture'),{museum}=require('./arrow-smoke');
function find(root,cls){
  if(root.className===cls)return root;
  for(const child of root.children||[]){
    const hit=find(child,cls);
    if(hit)return hit;
  }
}
function key(control,key,flags={}){
  const event={key,...flags,preventDefault(){this.defaultPrevented=true;}};
  control.onkeydown(event);
  return !!event.defaultPrevented;
}
function controls($,prefix){
  const root=$(prefix+'-readout'),button=$(prefix+'-readout-toggle'),body=$(prefix+'-readout-body');
  const get=cls=>find(body,'readout-'+cls);
  const row=i=>get('rows').children[i];
  const cells=()=>get('rows').children.map(b=>b.children.map(c=>String(c.textContent)));
  const toggle=()=>{
    const was=body.hidden;
    if(prefix==='lab'&&was)$('lab-readout-open').click();else button.click();
    assert.equal(body.hidden,!was);
    assert.equal(button.getAttribute('aria-expanded'),String(was));
  };
  return {root,button,body,get,row,cells,toggle,text:cls=>get(cls).textContent};
}
function check(entry){
  const {html,boot}=inspect(entry),{box,$,handlers,Element}=fixture.explore(html);
  box.location.hash='#sand';
  for(const k of ['a','b']){
    $('lab-side-'+k).append(new Element());
    Object.assign($('lab-canvas-'+k),{clientWidth:460,clientHeight:290});
  }
  for(const {code,src} of boot)vm.runInContext(code,box,{filename:src||entry});
  handlers.DOMContentLoaded();
  const app=box.window.app,lab=app.lab,panel=controls($,'lab');
  const {root,body,button,get,row,cells,toggle,text}=panel;
  assert.ok(root.hidden&&body.hidden&&!$('lab-readout-open').hidden);
  const saved=lab.study.export();
  app.togglePlay();toggle();
  assert.ok(!app.running);
  assert.match(text('status'),/B 侧.*120.*逐步平衡/);
  assert.equal(get('rows').children.length,4);
  const position=get('position');
  assert.equal(position.children.length,30);
  position.value='12';position.onchange();
  assert.equal(cells()[0][0],'13');
  assert.equal(lab.study.t,120);
  assert.ok(key(get('rows'),'Home'));
  assert.equal(cells()[0][0],'1');
  assert.equal(box.document.activeElement,row(0));
  assert.ok(key(get('rows'),'ArrowDown'));
  assert.equal(box.document.activeElement,row(1));
  assert.equal(key(get('rows'),'End',{isComposing:true}),false);
  assert.equal(key(get('rows'),'ArrowUp',{ctrlKey:true}),false);
  assert.ok(key(get('rows'),'PageDown'));assert.match(text('detail'),/第 6 步/);
  assert.ok(key(get('rows'),'PageUp'));assert.match(text('detail'),/第 2 步/);
  get('next').click();assert.equal(cells()[0][0],'5');
  get('prev').click();assert.equal(cells()[0][0],'1');
  assert.ok(key(get('rows'),'End'));
  assert.equal(cells().at(-1)[0],'120');
  assert.equal(lab.study.export(),saved,'查看分量不能更改实验或游标');

  // 模型的已算尾部仍存在，实际读数、峰值和曲线都不应访问它。
  const s=lab.study,original=s.frames;
  let cutoff=16;
  s.frames=original.map(series=>new Proxy(series,{get(data,k){
    if(typeof k==='string'&&/^\d+$/.test(k)&&Number(k)>cutoff)assert.fail('读到未来帧 '+k);
    return Reflect.get(data,k);
  }}));
  lab.seek(16);
  assert.ok(s.end>16);
  assert.equal(position.children.length,4);
  assert.equal(position.lastChild.textContent,'13–16');
  assert.deepEqual(cells().at(-1),['16','44076','0','79','43997']);
  assert.match(text('detail'),/累计 44402 \+ 0 = 43997 \+ 405/);
  row(0).click();assert.match(text('detail'),/第 13 步/);
  lab.draw();assert.match(text('detail'),/第 13 步/,'同帧重绘保留选择');
  get('sides').children[0].click();
  assert.match(text('status'),/A 侧/);
  assert.match(text('detail'),/第 13 步/,'切侧比较同一行');
  assert.equal(cells().at(-1)[3],'0');
  lab.layout('b');assert.ok(get('sides').hidden);assert.match(text('status'),/B 侧/);
  assert.match(text('detail'),/第 13 步/,'同帧切换布局保留选中行');
  assert.equal(s.t,16);
  assert.equal(row(0).getAttribute('aria-pressed'),'true');
  assert.equal(row(0).getAttribute('aria-describedby'),get('detail').id);
  cutoff=1;lab.seek(1);
  assert.equal(position.children.length,0);
  assert.equal(cells().length,1);
  assert.doesNotMatch(text('detail'),/43997|405/);
  cutoff=0;lab.seek(0);
  assert.equal(cells().length,0);
  assert.ok(get('detail').hidden&&!get('empty').hidden);
  assert.equal(text('detail'),'');
  assert.ok(key(root,'Escape'));
  assert.ok(root.hidden&&body.hidden&&box.document.activeElement===$('lab-more'));
  s.frames=original;
  // 故意损坏一份独立副本的早期流水。默认定位到首处失衡，不能把差额显示成等式。
  lab.seek(16);
  const altered=structuredClone(original);
  altered[1][5].stepLost++;
  s.frames=altered;
  lab.draw();toggle();
  assert.equal(get('status').dataset.state,'check');
  assert.match(text('status'),/第 5 步起账目有差异/);
  assert.match(text('formula'),/≠/);
  assert.match(text('detail'),/第 5 步.*≠.*单步差额 -1 粒/);
  toggle();s.frames=original;lab.seek(0);
  // 要求定位到 200，故意只给出从检查点再推进一步的预算。核算层必须停在实际到达的逻辑步。
  const now=box.performance.now;
  let clock=0;
  box.performance.now=()=>clock+=10;
  lab.seek(200);
  assert.equal(lab.target,200);
  const reached=lab.study.t;
  assert.ok(reached>0&&reached<200);
  toggle();assert.equal(lab.target,null);
  assert.equal($('lab-clock').value,reached);
  assert.equal(cells().at(-1)[0],String(reached));
  assert.ok(text('status').includes('第 '+reached+' 步'));
  box.performance.now=now;
  lab.open('fire');lab.layout('both');
  assert.equal(body.hidden,true);toggle();
  $('fire-together').click();
  assert.match(text('status'),/集中度 1\.000/);
  assert.match(text('detail'),/240 只/);
  $('fire-opposite').click();
  assert.match(text('status'),/集中度 0\.000/);
  assert.match(text('detail'),/120 只/);
  assert.equal(cells()[1][1],'120');
  key(get('rows'),'End');assert.equal(cells().at(-1)[0],'24');
  get('sides').children[0].click();
  assert.match(text('status'),/A 侧/);
  assert.match(text('detail'),/第 24 格/);
  lab.seek(42);lab.seek(0);
  assert.match(text('status'),/第 0 步/);
  assert.ok(!lab.sound.player.ctx,'查看相位核算不启动音频');

  lab.open('random-walk');$('walk-four').click();toggle();
  assert.ok(get('sides').hidden);
  assert.deepEqual(cells(),[['2','2','4','8'],['4','2','2','2']]);
  assert.match(text('formula'),/6 − 4 = 2 条.*\n.*10 条/);
  assert.match(text('formula'),/本步首次 12\.50% · 此刻在家 37\.50% · 回过家 62\.50%/);
  row(0).click();assert.match(text('detail'),/2 × 2 = 4.*2 × 4 = 8/);
  lab.seek(3);assert.deepEqual(cells(),[['2','2','0','4']]);
  lab.seek(0);assert.ok(!get('empty').hidden);assert.match(text('formula'),/起点/);
  lab.update({dimension:3,b:1},256);
  assert.equal(position.lastChild.textContent,'250–256');
  assert.ok(text('formula').includes((6n**256n).toString()));
  key(get('rows'),'Home');
  assert.ok(text('detail').includes((6n**254n).toString()));
  lab.seek(11);
  assert.equal(position.children.length,2);
  assert.equal(position.lastChild.textContent,'10');
  assert.equal(cells().at(-1)[0],'10');
  assert.ok(!text('detail').includes((6n**254n).toString()));
  assert.match(text('formula'),/本步首次 0\.00% · 此刻在家 0\.00%/);
  lab.open('eca');
  assert.ok(root.hidden&&body.hidden);assert.equal(cells().length,0);
  assert.equal($('lab-readout-label').textContent,'');

  const hall=museum({entry,embedded:box.window.embeddedMuseum,Element});
  const arrow=controls(hall.$,'arrow'),click=id=>hall.$('arrow-'+id).click();
  arrow.toggle();
  assert.equal(arrow.cells().length,0);
  assert.match(arrow.text('empty'),/A 点/);
  click('step');assert.equal(arrow.cells().length,1);
  assert.equal(arrow.cells()[0][3],'-90.00°');
  assert.match(arrow.text('detail'),/A \(-1, 1\).*B \(1, 1\)/);
  click('finish');
  assert.equal(arrow.cells().length,3);
  assert.match(arrow.text('status'),/-33\.86°/);
  assert.match(arrow.text('formula'),/-90\.00° \+ 28\.07° \+ 28\.07° ≈ -33\.86°/);
  assert.match(arrow.text('formula'),/角亏.*33\.86°/);
  arrow.row(0).click();assert.match(arrow.text('detail'),/累计 -90\.00°/);
  assert.equal(hall.$('arrow-angle').textContent,'-33.86°');
  click('reverse');assert.match(arrow.text('status'),/\+33\.86°/);
  assert.equal(arrow.cells()[0][0],'A → C');
  click('square');assert.equal(arrow.cells().length,4);
  click('flat');assert.match(arrow.text('status'),/0\.00°/);
  click('back');assert.match(arrow.text('formula'),/折返/);
  click('default');click('finish');
  hall.$('arrow-time').value=100;hall.$('arrow-time').oninput();
  assert.equal(arrow.cells().length,1);
  assert.equal(arrow.cells()[0][0],'A → 当前');
  assert.doesNotMatch(arrow.text('formula')+arrow.text('detail'),/33\.86|角亏/);
  click('reset');assert.equal(arrow.cells().length,0);
  assert.ok(key(arrow.root,'Escape'));
  assert.ok(arrow.body.hidden&&hall.$('arrow-window').open);
  assert.equal(hall.document.activeElement,arrow.button);
  click('run');hall.frames(6);
  arrow.toggle();
  const paused=hall.$('arrow-angle').textContent;
  hall.frames(6);
  assert.equal(hall.$('arrow-angle').textContent,paused,'展开暂停在当前点');
  const dialog=hall.$('arrow-window'),target=hall.$('arrow-time');
  target.focus();
  assert.ok(key(dialog,'Escape',{target}));
  assert.ok(arrow.body.hidden&&dialog.open,'时间轴上的 Esc 也应先收起核算');
  assert.equal(hall.document.activeElement,arrow.button);
  assert.ok(key(dialog,'Escape',{target:arrow.button}));
  assert.ok(!dialog.open);
  console.log('PASS DOM: four readouts, controls, replay guards, full integers, side switching and partial geodesics');
}
if(require.main===module)check(process.argv[2]||process.cwd());
module.exports=check;
