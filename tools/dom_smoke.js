// 轻量 DOM 桩只负责检查脚本依赖、事件接线和调度。真实布局另由 browser.js 验证。
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const {inspect}=require('./startup');
const entry=process.argv[2]||path.join(__dirname,'..');
const {html,boot,covers}=inspect(entry);
const standalone=!boot[0].src;
const {noop,ctx,Element,elements,$,handlers,visibilityHandlers,pageHideHandlers,runFrames,
  boardReads,localFiles,box}=require('./dom-fixture')(html);
for(const {src,code} of boot){
  if(standalone)assert.equal(src,undefined,'单文件不得向源码目录取脚本');
  vm.runInContext(code,box,{filename:src||entry});
}
if(standalone)assert.match(box.window.embeddedMuseum,/id="stage"/);
handlers.DOMContentLoaded();
const app = box.window.app;
assert.equal(boardReads(),0,'首屏不解析棋盘存档');
$('files-toggle').onclick();
assert.equal(boardReads(),1);
assert.match($('saved-experiments').children[0].text,/测试棋盘.*12 代/);
app.closeSheet();
localFiles.set('ca_lab_v1:sample','{broken');
$('files-toggle').onclick();
assert.match($('saved-experiments').children[0].text,/损坏/);
app.closeSheet();
localFiles.clear();
$('files-toggle').onclick();
assert.equal($('read-experiment').disabled,true);
assert.match($('saved-experiments').children[0].text,/暂无/);
app.closeSheet();
const storage=box.localStorage;
box.localStorage={get length(){throw new TypeError('blocked');}};
$('files-toggle').onclick();
assert.match($('file-note').textContent,/存储不可用/);
app.closeSheet();
box.localStorage=storage;
assert.equal($('rule-select').children.length,5);
assert.equal($('ca-canvas').width,1600);
$('blank').onclick();
const pointer = {isPrimary:true,button:0,clientX:105,clientY:105,pointerId:1};
$('ca-canvas').onpointerdown(pointer);
handlers.pointermove({...pointer,clientX:105+10*app.renderer.cellSize});
handlers.pointercancel(pointer);
handlers.pointermove({...pointer,clientX:605});
assert.equal(app.automaton.population,11);
$('ca-canvas').onmousedown(pointer);
handlers.mousemove({...pointer,buttons:1,clientX:105+10*app.renderer.cellSize});
handlers.mouseup();
assert.equal(app.automaton.population,0, '仅有鼠标事件时能反向擦除');
$('ca-canvas').onpointerdown(pointer);
$('ca-canvas').onmousedown(pointer);
handlers.pointerup(pointer);
handlers.mouseup();
assert.equal(app.automaton.population,1, '兼容事件不重复落笔');
$('btn-reset').onclick();
$('patterns-toggle').onclick();
assert.equal($('pattern-list').children.length,36);
$('pattern-list').children[0].children[0].onclick();
assert.equal(app.automaton.population,5);
$('btn-play').onclick();
runFrames(0); runFrames(84);
assert.equal(app.automaton.generation,1);
runFrames(60000);
assert.equal(app.automaton.generation,2, '后台恢复限制补算');
$('btn-step').onclick();
assert.equal(app.running,false);
assert.equal(app.automaton.generation,3);
$('zoom').oninput({target:{value:40}});
app.resize();
assert.equal(app.automaton.generation,3);
assert.equal(app.automaton.population,5);
$('rule-select').value='langton-ant';
$('rule-select').onchange();
$('btn-step').onclick();
assert.equal(app.automaton.generation,4);
assert.match($('stat-info').textContent,/蚂蚁/);

// 挑战卡：盲测遮罩、锁定揭晓、错误导入保护、取消确认与纯文本附言。
app.challenges.open('life-split','default');
assert.equal($('challenge-window').open,true);
assert.equal($('challenge-clock').disabled,true);
assert.equal($('challenge-result').hidden,true);
$('challenge-guess-number').value='3';
$('challenge-predict-form').onsubmit({preventDefault:noop});
assert.equal($('challenge-result').hidden,false);
assert.equal($('challenge-clock').disabled,false);
$('challenge-clock').value='3';
$('challenge-clock').oninput();
assert.equal($('challenge-clock').value,3);
assert.equal($('challenge-paste').value!==undefined,true);
const beforeNote=$('challenge-status').textContent;
assert.equal(app.challenges.previewImportText('{broken'),false);
assert.equal(app.challenges.session.id,'life-split');
const good=box.window.CA.Challenge.serialize({cardId:'pendulum-split',variantKey:'counter',senderGuess:120,note:'<img src=x onerror=1>'});
assert.equal(app.challenges.previewImportText(good),true);
assert.equal(app.challenges.session.id,'life-split','确认前不替换当前挑战');
assert.equal(box.document.activeElement,$('challenge-import-accept'));
$('challenge-window').oncancel({preventDefault:noop});
assert.equal(box.document.activeElement,$('challenge-import-btn'));
assert.ok($('challenge-window').open&&$('challenge-import-preview').hidden);
assert.match($('challenge-status').textContent,/已取消/);
assert.equal(app.challenges.locked,true);
app.challenges.previewImportText(good);
$('challenge-import-accept').onclick();
assert.equal(app.challenges.session.id,'pendulum-split');
assert.equal(app.challenges.locked,false);
assert.equal($('challenge-sender-note').textContent,'对方留言：“<img src=x onerror=1>”');
$('challenge-close').onclick();
assert.equal($('challenge-window').open,false);

// 走实际的实验台入口与图鉴对话框，避免只测纯函数而漏掉面板接线。
$('pick-study').append(new Element());
for(const k of ['a','b']){
  $('lab-side-'+k).append(new Element());
  Object.assign($('lab-canvas-'+k),{clientWidth:480,clientHeight:300});
}
$('lab-name').parentElement=new Element();
box.window.location={hash:'#eca/atlas'};
app.lab.start();
assert.equal(app.lab.modal,'atlas');
assert.equal($('lab-atlas-open').hidden,false);
assert.equal($('atlas-grid').children.length,16);
assert.equal($('atlas-number').value,30);
const originalStudy=app.lab.study,originalText=originalStudy.export();
assert.equal(originalStudy.t,120);
const grid=$('atlas-grid');
assert.equal(box.document.activeElement,$('atlas-filter'));
for(const columns of [4,8]){
  box.window.getComputedStyle=()=>({getPropertyValue:key=>key==='--tile-cols'?String(columns):''});
  for(const [key,index] of [['Home',0],['ArrowDown',columns],['ArrowRight',columns+1],['ArrowUp',1],['ArrowLeft',0],['End',15]]){
    const current=grid.children.filter(b=>b.tabIndex===0);
    assert.equal(current.length,1);
    const press=flags=>grid.onkeydown({key,target:current[0],preventDefault:noop,...flags});
    for(const flags of [{ctrlKey:true},{isComposing:true},{keyCode:229},{defaultPrevented:true}]){
      press(flags);assert.equal(current[0].tabIndex,0);
    }
    press();
    assert.equal(box.document.activeElement,grid.children[index]);
    assert.equal(grid.children[index]['aria-pressed'],'true');
    assert.equal($('atlas-number').value,16+index);
  }
}
delete box.window.getComputedStyle;
$('lab-dialog').scrollTop=245;
$('atlas-witness').onclick();
assert.equal(box.document.activeElement,$('witness-first'));
$('lab-dialog').oncancel({preventDefault:noop});
assert.equal($('lab-dialog').scrollTop,245);
assert.equal(box.document.activeElement,$('atlas-witness'));
assert.equal($('atlas-number').value,31);
assert.equal(originalStudy.export(),originalText);
$('atlas-next').onclick();
assert.equal($('atlas-number').value,32);
$('atlas-prev').onclick();
assert.equal($('atlas-number').value,16);
$('atlas-filter').value='same';
$('atlas-filter').onchange();
assert.equal($('atlas-grid').children.length,7);
assert.match($('atlas-reading').textContent,/逐格相同/);
$('atlas-grid').children[6].onclick();
assert.equal($('atlas-number').value,218);
$('atlas-bits').children[0].onclick();
assert.equal($('atlas-number').value,90);
assert.equal($('atlas-filter').value,'all');
$('atlas-bits').children[2].onclick();
assert.equal($('atlas-number').value,122);
assert.match($('atlas-reading').textContent,/第 2 步.*101/);
$('atlas-overlay').onclick();
assert.equal($('atlas-legend').hidden,false);
const jump=n=>{$('atlas-number').value=n;$('atlas-jump').onsubmit({preventDefault:noop});};
for(const n of ['',-1,0.5,256]){
  jump(n);
  assert.equal($('atlas-error').hidden,false);
  assert.equal($('atlas-title').textContent,'B · 规则 122');
}
jump(30);
$('atlas-mirror').onclick();
assert.equal($('atlas-number').value,86);
$('lab-close').onclick();
assert.equal(app.lab.study,originalStudy);
assert.equal(originalStudy.export(),originalText);
$('lab-atlas-open').onclick();
assert.equal($('atlas-number').value,30);
jump(122);
$('atlas-apply').onclick();
assert.equal(app.lab.modal,null);
assert.equal(app.lab.study.t,originalStudy.t);
assert.equal(app.lab.visible,'both');
assert.equal(app.lab.study.config.b,122);
assert.equal(box.window.CA.Study.read(app.lab.study.export()).study.config.b,122);
$('lab-find').onclick();
assert.equal(app.lab.study.t,2);
assert.match($('lab-data-b').textContent,/101 → 1/);
$('lab-atlas-open').onclick();
$('atlas-challenge').onclick();
assert.equal(app.lab.modal,null);
assert.equal(app.challenges.session.id,'eca-difference');
assert.equal($('challenge-result').hidden,true);
assert.equal($('challenge-clock').disabled,true);
assert.equal(JSON.parse($('challenge-json').value).guess,null);
assert.equal(app.lab.study.t,2);
// 用可控时钟检查普通动效，避免依赖运行机器速度。
$('challenge-guess-number').value=31;
$('challenge-lock').onclick();
assert.equal($('challenge-clock').value,0);
box.performance.now=()=>600;
runFrames(600);
assert.equal($('challenge-clock').value,16);
assert.equal($('challenge-replay').textContent,'暂停');
$('challenge-replay').onclick();
assert.equal($('challenge-replay').textContent,'继续');
runFrames(900);
assert.equal($('challenge-clock').value,16);
$('challenge-replay').onclick();
assert.equal($('challenge-clock').value,16,'继续时不跳回起点');
box.performance.now=()=>1200;
runFrames(1200);
assert.equal($('challenge-clock').value,32);
assert.equal($('challenge-replay').textContent,'重播揭晓过程');
$('challenge-replay').onclick();
$('challenge-counter').onclick();
box.performance.now=()=>2400;
runFrames(2400);
assert.equal($('challenge-clock').value,0,'换题取消上一题正在播放的动画');
assert.equal($('challenge-live-metric').textContent,'');
const motion={matches:false};
box.window.matchMedia=query=>query.includes('prefers-reduced-motion')?motion:{matches:false};
app.challenges.selectCard('life-split','default');
$('challenge-guess-number').value=3;
$('challenge-lock').onclick();
assert.equal($('challenge-clock').value,0);
motion.matches=true;
runFrames(2401);
assert.equal($('challenge-clock').value,3,'播放途中开启减少动态也直接到关键帧');
assert.equal($('challenge-step-label').textContent,'第 3 代');
assert.equal($('challenge-time-note').textContent,'3 / 12 代');
assert.equal($('challenge-clock')['aria-valuetext'],'第 3 代');
app.challenges.selectCard('eca-difference','default');
$('challenge-guess-number').value=31;
$('challenge-lock').onclick();
assert.equal($('challenge-clock').value,32);
assert.equal($('challenge-step-btn').disabled,true);
assert.match($('challenge-live-metric').textContent,/31 格不同/);
assert.match($('challenge-verdict').textContent,/精确命中/);
$('challenge-counter').onclick();
assert.equal(app.challenges.locked,false);
assert.equal($('challenge-clock').value,0);
assert.equal($('challenge-clock').disabled,true);
$('challenge-guess-number').value=0;
$('challenge-lock').onclick();
assert.equal($('challenge-clock').value,31);
assert.match($('challenge-live-metric').textContent,/0 格不同/);
assert.equal($('challenge-step-btn').disabled,false);
$('challenge-step-btn').onclick();
assert.match($('challenge-live-metric').textContent,/31 格不同/);
$('challenge-open-model').onclick();
assert.equal(app.lab.study.t,31,'复现题目指定帧，独立于手动回看的游标');
assert.equal(app.lab.study.config.b,122);
assert.equal($('challenge-window').open,false);
app.lab.open('map');
assert.equal($('lab-atlas-open').hidden,true);
app.challenges.open('fish-order','counter');
$('challenge-guess-number').value=34;
$('challenge-lock').onclick();
assert.equal($('challenge-clock').value,120);
assert.match($('challenge-zero-label').textContent,/四舍五入/);
assert.match($('challenge-score').textContent,/34%.*P ≈ 0.335/);
const fishLines=[],fishLabels=[],fishInks=[];
ctx.lineTo=(x,y)=>fishLines.push([x,y]);
ctx.fillText=label=>{
  fishLabels.push(label);
  if(/^[AB] ·/.test(label))fishInks.push(ctx.fillStyle);
};
$('challenge-clock').oninput();
ctx.lineTo=ctx.fillText=noop;
assert.deepEqual(fishInks,[...box.window.CA.plots.inks]);
assert.equal(fishLines.length,2*76*3,'两侧每条鱼各有一条轴线与两条箭头边');
const fishData=app.challenges.session.frame(120).a.data;
const heading=fishData[2*76];
assert.deepEqual(fishLines[0],[50+fishData[0]*.82+5*Math.cos(heading),100+fishData[76]*.82+5*Math.sin(heading)]);
assert.match(fishLabels.at(-1),/A 为薄荷色，B 为琥珀色/);
$('challenge-close').onclick();
const summary=id=>app.lab.recipes.summary(new box.window.CA.Study(id),4);
assert.match(summary('rd'),/A F 0.0545 \/ K 0.0620.*B F 0.0367 \/ K 0.0649/);
assert.doesNotMatch(summary('rd'),/移除率/);
assert.match(summary('map'),/3.20 \/ 3.91/);
assert.match(summary('eca'),/90 \/ 30/);

// 找证人：图鉴选择带入，编辑行、改时限和手动改规则均不写回原实验。
const findClass=(root,cls)=>{
  if(root.className===cls)return root;
  for(const child of root.children){
    const found=findClass(child,cls);
    if(found)return found;
  }
};
const free=cls=>findClass($('witness-free'),'witness-'+cls);
const inCard=cls=>findClass($('challenge-witness'),'witness-'+cls);
app.lab.open('eca');
const baseline=app.lab.study.export();
$('lab-atlas-open').onclick();
jump(218);
$('atlas-witness').onclick();
assert.equal(app.lab.modal,'witness');
assert.equal($('witness-a').value,90);
assert.equal($('witness-b').value,218);
assert.equal(free('seed').children.length,9);
function checkKeys(strip){
  const seed=strip.children.map(b=>b.textContent).join('');
  for(const [from,key,to] of [[0,'ArrowLeft',0],[4,'ArrowRight',5],[5,'ArrowLeft',4],[4,'Home',0],[0,'End',8],[8,'ArrowRight',8]]){
    strip.onkeydown({key,target:strip.children[from],preventDefault:noop});
    assert.equal(box.document.activeElement,strip.children[to]);
  }
  assert.equal(strip.children.map(b=>b.textContent).join(''),seed);
}
checkKeys(free('seed'));
assert.match(free('verdict').textContent,/8 步内仍然相同/);
free('double').onclick();
assert.match(free('verdict').textContent,/来晚/);
assert.match(free('detail').textContent,/第 2 步.*111/);
$('witness-later').onclick();
assert.match(free('verdict').textContent,/最小证人.*2 格/);
assert.match(free('proof').textContent,/10 种/);
$('witness-first').onclick();
free('seed').children[3].onclick();
assert.match(free('verdict').textContent,/最小证人.*3 格/);
assert.match(free('detail').textContent,/第 1 步.*第 5 列.*111.*A → 0.*B → 1/);
free('seed').children[6].onclick();
assert.match(free('verdict').textContent,/4 格亮，还能更少/);
assert.match(free('detail').textContent,/第 5、6 列/);
free('clear').onclick();
assert.match(free('count').textContent,/0 格/);
free('hint').onclick();
assert.doesNotMatch(free('clue').textContent,/111/);
free('hint').onclick();
assert.match(free('clue').textContent,/111/);
free('hint').onclick();
assert.match(free('verdict').textContent,/演示/);
assert.equal(free('seed').children.map(cell=>cell.textContent).join(''),'000111000');
free('random').onclick();
assert.match(free('seed').children.map(cell=>cell.textContent).join(''),/^[01]{9}$/);
const pair=(a,b)=>{
  $('witness-a').value=a;$('witness-b').value=b;
  $('witness-pair').onsubmit({preventDefault:noop});
};
pair(30,30);
assert.match(free('verdict').textContent,/无证人/);
assert.equal(free('hint').hidden,true);
for(const invalid of ['',0.5,-1,256]){
  pair(invalid,218);
  assert.equal($('witness-error').hidden,false);
  assert.match(free('verdict').textContent,/无证人/);
}
pair(0,1);
free('clear').onclick();
assert.match(free('verdict').textContent,/最小证人.*0 格/);
assert.equal($('witness-error').hidden,true);
pair(90,218);
$('witness-atlas').onclick();
assert.equal($('atlas-number').value,218);
$('atlas-witness').onclick();
$('witness-challenge').onclick();
assert.equal(app.lab.modal,null);
assert.equal(app.challenges.session.id,'eca-witness');
assert.equal($('challenge-witness').hidden,true);
assert.equal($('challenge-result').hidden,true);
assert.equal($('challenge-clock').disabled,true);
assert.equal($('challenge-open-model').hidden,true);
const predict=n=>{$('challenge-guess-number').value=n;$('challenge-lock').onclick();};
predict(3);
assert.equal($('challenge-result').hidden,true,'锁定预测后先构造，暂不揭晓');
assert.equal($('challenge-score').textContent,'');
assert.equal($('challenge-witness').hidden,false);
checkKeys(inCard('seed'));
assert.equal($('challenge-canvas').hidden,true);
assert.equal($('challenge-transport').hidden,true);
assert.equal(JSON.parse($('challenge-json').value).guess,3);
inCard('double').onclick();
assert.equal($('challenge-result').hidden,true);
inCard('seed').children[3].onclick();
assert.equal($('challenge-result').hidden,false);
assert.match($('challenge-verdict').textContent,/精确命中/);
assert.match($('challenge-live-metric').textContent,/你的最小证人 000111000/);
inCard('single').onclick();
assert.match(inCard('verdict').textContent,/仍然相同/);
assert.match($('challenge-live-metric').textContent,/首次达成记录.*000111000/);
$('challenge-counter').onclick();
assert.equal(app.challenges.session.variant.key,'later');
assert.equal($('challenge-result').hidden,true);
assert.equal($('challenge-witness').hidden,true);
assert.equal($('challenge-canvas').hidden,false);
assert.equal(JSON.parse($('challenge-json').value).guess,null);
predict(3);
inCard('double').onclick();
assert.match($('challenge-score').textContent,/偏差 \+1/);
$('challenge-open-model').onclick();
assert.equal(app.lab.modal,'witness');
assert.equal($('witness-later').getAttribute('aria-pressed'),'true');
assert.match(free('verdict').textContent,/最小证人.*2 格/);
assert.equal(app.lab.study.export(),baseline);
$('lab-close').onclick();
app.challenges.open('eca-witness','empty');
predict(0);
assert.equal($('challenge-result').hidden,true,'不能自动把空种子当作已完成');
inCard('clear').onclick();
assert.equal($('challenge-result').hidden,false);
assert.match($('challenge-verdict').textContent,/精确命中/);
const relay=$('challenge-json').value;
app.challenges.selectCard('eca-witness','gap');
predict(1);
for(let i=0;i<3;i++)inCard('hint').onclick();
assert.match($('challenge-live-metric').textContent,/演示种子 000101000/);
assert.ok(app.challenges.previewImportText(relay));
$('challenge-import-accept').onclick();
assert.equal($('challenge-result').hidden,true);
assert.equal($('challenge-witness').hidden,true);
assert.match($('challenge-sender-box').textContent,/猜了 0 格/);
app.challenges.selectCard('eca-difference','default');
assert.equal($('challenge-transport').hidden,false);
assert.equal($('challenge-canvas').hidden,false);
assert.equal($('challenge-open-model').hidden,false);
$('challenge-close').onclick();
async function relayChecks(){
  const upload=file=>$('challenge-upload').onchange({target:{files:[file]}});
  const startRead=()=>{
    let resolve;
    const reading=upload({size:256,text:()=>new Promise(done=>{resolve=done;})});
    return async()=>{resolve(good);await reading;};
  };
  const {challenges}=app;
  challenges.open('life-split');
  predict(3);
  const original=challenges.session;
  for(const reject of [
    ()=>challenges.previewImportText('{broken'),
    ()=>upload({size:65537}),
    ()=>upload({size:10,text:async()=>{throw Error('无法读取文件');}}),
    ()=>$('challenge-paste').oninput()
  ]){
    assert.ok(challenges.previewImportText(good));
    await reject();
    assert.ok($('challenge-import-preview').hidden);
    assert.equal($('challenge-pending-text').textContent,'');
    $('challenge-import-accept').onclick();
    assert.equal(challenges.session,original);
    assert.equal(challenges.locked,true);
  }
  const finish=startRead();
  challenges.previewImportText(relay);
  await finish();
  $('challenge-import-accept').onclick();
  assert.equal(challenges.session.id,'eca-witness','慢文件不能替换较新的文本');
  for(const invalidate of [()=>$('challenge-import-cancel').onclick(),
    ()=>challenges.selectCard('fish-order','default'),()=>challenges.close()]){
    const complete=startRead();
    invalidate();await complete();
    assert.ok($('challenge-import-preview').hidden);
  }
  challenges.open();
  await upload({size:good.length,text:async()=>good});
  assert.equal($('challenge-import-preview').hidden,false);
  $('challenge-import-accept').onclick();
  assert.equal(challenges.session.id,'pendulum-split');
  challenges.close();
}
async function archiveChecks(){
  const {CA}=box.window;
  const upload=(id,data)=>$(id).onchange({target:{files:[typeof data==='string'?
    {size:Buffer.byteLength(data),text:async()=>data}:data]}});
  const board=app.session.export('旧棋盘'),recipe=new CA.Study('eca',{b:110}).export();
  const {lab,files}=app;
  lab.open('eca');
  lab.dialog('storage');
  $('lab-save').onclick();
  assert.equal($('lab-saved').children.length,1);
  assert.ok($('lab-saved').children[0].value.startsWith('oc_lab_v1:'));
  const original=lab.study;
  await upload('lab-upload',board);
  assert.equal(lab.recipes.pending.name,'旧棋盘');
  assert.equal(lab.study,original,'预览棋盘不替换配方');
  await upload('lab-upload','{broken');
  assert.equal(lab.recipes.pending,null);
  assert.match($('lab-note').textContent,/JSON/);
  await upload('lab-upload',recipe);
  assert.equal(lab.recipes.pending.study.config.b,110);
  let resolve;
  const late=upload('lab-upload',{size:1,text:()=>new Promise(done=>{resolve=done;})});
  lab.close();resolve(board);await late;
  assert.equal(lab.recipes.pending,null,'关闭后不恢复旧预览');
  lab.leave();
  $('files-toggle').onclick();
  $('save-experiment').onclick();
  assert.equal($('saved-experiments').children.length,1,'只列出棋盘存档');
  assert.ok($('saved-experiments').value.startsWith('ca_lab_v1:'));
  $('read-experiment').onclick();
  assert.equal(files.pending.current.generation,app.session.auto.generation);
  await upload('import-file',{size:CA.Experiment.MAX_BYTES+1});
  assert.equal(files.pending,null);
  assert.match($('file-note').textContent,/12 MiB/);
  const read=upload('import-file',{size:1,text:()=>new Promise(done=>{resolve=done;})});
  await upload('import-file',board);
  resolve(recipe);await read;
  assert.equal(files.pending.name,'旧棋盘');
  assert.equal(lab.active,false);
  await upload('import-file',recipe);
  assert.equal(files.pending,null);
  assert.equal(lab.modal,'storage');
  assert.equal(lab.recipes.pending.study.config.b,110);
  $('lab-accept').onclick();
  assert.equal(lab.study.config.b,110);
  await upload('plane-upload',{size:6*1024*1024+1});
  assert.match($('plane-note').textContent,/6 MiB/);
}
function sandChecks(){
  const {lab,challenges}=app;
  Object.assign(ctx,{createRadialGradient:()=>({addColorStop:noop}),drawImage:noop});
  lab.open('sand');
  assert.equal($('sand-ledger').hidden,false);
  const [a,b]=$('sand-rows').children;
  const numbers=row=>findClass(row,'sand-equation').children.filter(el=>el.className==='sand-term')
    .map(el=>Number(el.lastChild.textContent));
  const peaks=row=>findClass(row,'sand-marks').children.map(el=>Number(el.dataset.step));
  assert.deepEqual(numbers(a),[44402,0,36646,7756]);
  assert.deepEqual(numbers(b),[44402,0,32687,11715]);
  assert.deepEqual(peaks(a),[50,111]);
  assert.deepEqual(peaks(b),[16,77]);
  assert.equal(findClass(a,'sand-first').textContent,'首失 52');
  assert.equal(findClass(b,'sand-first').textContent,'首失 9');
  const end=lab.study.end;
  const peak=findClass(b,'sand-peak');
  peak.onclick();
  assert.equal(lab.study.t,16);
  assert.equal(lab.study.end,end,'回看保留重播缓存');
  assert.deepEqual(peaks(b),[16],'回看只显示游标以前和当前步的峰');
  assert.equal(findClass(a,'sand-first').disabled,true,'不能提前显示第 52 步的首失');
  assert.equal(findClass(b,'sand-peak')['aria-current'],'true');
  assert.equal($('lab-clock').value,16);
  assert.deepEqual(numbers(b),[44402,0,43997,405]);
  assert.equal(findClass(b,'sand-detail').firstElementChild.textContent,'倾倒 75213 次');
  assert.equal(findClass(b,'sand-loss').textContent,'本步流失 79 粒');
  assert.ok(Math.abs(parseFloat(findClass(b,'sand-bar').firstElementChild.style.width)-43997/44402*100)<1e-8);
  findClass(b,'sand-first').onclick();
  assert.equal(lab.study.t,9);
  $('field-seed').onclick();lab.fields.tap([[0,0]]);
  assert.equal(lab.study.t,10);
  assert.equal(numbers(b)[1],1);
  assert.equal(findClass(a,'sand-ticks').children.length,1);
  assert.match(findClass(a,'sand-rail')['aria-label'],/投沙生效步数 10$/);
  assert.equal(parseFloat(findClass(a,'sand-ticks').firstElementChild.style.left),100*10/360);
  assert.ok(peaks(b).every(t=>t<=10),'分支后清除旧的雪崩峰值');
  lab.seek(9);
  assert.equal(numbers(a)[1],0);
  assert.equal(findClass(a,'sand-ticks').children.length,0,'回看不显示下一步才生效的投沙');
  $('field-undo').onclick();
  assert.equal(findClass(a,'sand-ticks').children.length,0);
  assert.doesNotMatch(findClass(a,'sand-rail')['aria-label'],/投沙/);
  $('sand-boundary').onclick();
  assert.equal(lab.study.config.closed,true);
  assert.deepEqual(numbers(b),[44402,0,44402,0]);
  assert.equal(findClass(b,'sand-first').disabled,true);
  $('lab-b').onclick();
  assert.equal(a.hidden,true);
  assert.equal(b.hidden,false);
  $('sand-toggle').onclick();assert.equal($('sand-rows').hidden,true);
  assert.equal($('sand-toggle')['aria-expanded'],'false');
  const saved=lab.study.export(),labels=[];
  ctx.fillText=text=>labels.push(text);
  $('sand-challenge').onclick();
  assert.equal(challenges.session.id,'sand-loss');
  assert.equal($('challenge-tabs').children.length,15);
  assert.equal($('challenge-clock').disabled,true);
  assert.equal($('challenge-step-btn').disabled,true);
  assert.equal($('challenge-replay').disabled,true);
  assert.equal($('challenge-open-model').hidden,true);
  assert.equal($('challenge-live-metric').textContent,'');
  assert.ok(labels.includes('？ 粒'));
  assert.doesNotMatch(labels.join(' '),/4757|39645/);
  assert.doesNotMatch($('challenge-canvas')['aria-label'],/4757|39645/);
  assert.equal(JSON.parse($('challenge-json').value).guess,null);
  ctx.fillText=noop;
  predict(4757);
  assert.equal($('challenge-clock').value,8,'减少动态直达取样步');
  assert.match($('challenge-score').textContent,/精确命中/);
  assert.match($('challenge-live-metric').textContent,/存量 39645.*流失 4757/);
  $('challenge-clock').value=1;$('challenge-clock').oninput();
  assert.match($('challenge-live-metric').textContent,/本步流失 3 粒/);
  $('challenge-counter').onclick();
  assert.equal(challenges.locked,false);
  assert.equal($('challenge-score').textContent,'');
  assert.equal(lab.study.export(),saved,'切换挑战变体不改后台沙堆');
  assert.equal($('sand-rows').hidden,true);
  predict(0);
  assert.equal(challenges.session.variant.key,'counter');
  assert.match($('challenge-score').textContent,/累计流失 0 粒/);
  $('challenge-open-model').onclick();
  assert.equal(lab.study.config.closed,true);
  assert.equal(lab.study.t,8);
  assert.equal(lab.study.config.b,42);
  assert.equal($('sand-rows').hidden,false,'显式复现后展开账本核对');
  assert.equal($('sand-toggle')['aria-expanded'],'true');
  assert.deepEqual(numbers(b),[44402,0,44402,0]);
  $('sand-challenge').onclick();predict(4757);
  $('challenge-clock').value=2;$('challenge-clock').oninput();
  $('challenge-open-model').onclick();
  assert.equal(lab.study.t,8,'复现固定窗口，不跟随回看游标');
  assert.deepEqual(numbers(b),[44402,0,39645,4757]);
  $('sand-challenge').onclick();
  $('challenge-variant').value='inward';$('challenge-variant').onchange();
  motion.matches=false;
  const start=box.performance.now();
  predict(0);
  assert.equal($('challenge-clock').value,0);
  box.performance.now=()=>start+600;runFrames(start+600);
  assert.equal($('challenge-clock').value,4);
  box.performance.now=()=>start+1200;runFrames(start+1200);
  assert.equal($('challenge-clock').value,8,'零流失也应重播到第 8 步');
  motion.matches=true;
  $('challenge-open-model').onclick();
  assert.equal(lab.study.config.b,26);
  assert.equal(lab.study.config.closed,false);
  assert.deepEqual(numbers(b),[44402,0,44402,0]);
  lab.seek(9);
  assert.ok(numbers(b)[3]>0,'开放边界在观察窗口外仍会流失');
  assert.equal(findClass(b,'sand-first').textContent,'首失 9');
  lab.open('eca');
  assert.equal($('sand-ledger').hidden,true);
}
async function brainChecks(){
  const {lab,challenges}=app;
  const nav=$('lab-nav'),buttons=[$('lab-home'),...lab.selections.values()];
  nav.setAttribute('popover','auto');
  for(const b of buttons)b.clientWidth=100;
  for(const cols of [3,4]){
    box.window.getComputedStyle=()=>({getPropertyValue:key=>key==='--menu-cols'?String(cols):''});
    for(const [i,b] of buttons.entries()){
      const column=buttons.filter((_,j)=>j%cols===i%cols);
      for(const [key,step] of [['ArrowUp',-1],['ArrowDown',1]]){
        nav.onkeydown({key,target:b,preventDefault:noop,stopPropagation:noop});
        const dest=(column.indexOf(b)+step+column.length)%column.length;
        assert.equal(box.document.activeElement,column[dest],cols+' 列实验菜单上下键循环不跳列');
      }
    }
  }
  delete box.window.getComputedStyle;
  for(const b of buttons)delete b.clientWidth;
  nav.removeAttribute('popover');
  lab.open('brain');lab.layout('both');
  assert.equal($('brain-tools').hidden,false);
  assert.equal($('field-origin').hidden,true);
  assert.equal($('sand-ledger').hidden,true);
  assert.match($('lab-help').textContent,/不应期/);
  assert.equal(lab.study.t,22);
  assert.match($('lab-data-b').textContent,/开 116/);
  const choose=start=>{$('brain-pattern').value=start;$('brain-pattern').onchange();};
  choose('empty');
  assert.equal(lab.study.t,0);
  assert.equal($('brain-on')['aria-pressed'],'true');
  lab.fields.tap([[32,32],[32,33]]);
  $('brain-dying').onclick();lab.fields.tap([[31,32],[31,33]]);
  $('brain-off').onclick();lab.fields.tap([[32,32]]);
  assert.equal(lab.study.history.current[1].on,1);
  $('field-undo').onclick();assert.equal(lab.study.history.current[1].on,2);
  $('field-probe').onclick();lab.fields.tap([[31,32]]);
  assert.match($('lab-data-b').textContent,/濒死.*开邻 2.*下步关/);
  $('field-layers').children[1].onclick();
  assert.match($('lab-hint').textContent,/金色十字/);
  $('brain-boundary').onclick();
  assert.equal(lab.study.config.wrap,false);
  lab.seek(8);
  const before=lab.study.export();
  assert.equal(lab.study.history.current[1].cells[32*65+40],1);
  $('field-random').onclick();
  assert.equal(lab.study.t,0);assert.equal(lab.study.config.start,'random');
  assert.equal(lab.study.config.seed,43);assert.equal(lab.study.config.events.length,0);
  assert.ok(lab.study.history.current[1].on>0);
  $('lab-files').onclick();
  await $('lab-upload').onchange({target:{files:[{size:before.length,text:async()=>before}]}});
  assert.match($('lab-pending').textContent,/三态元胞.*第 8 步.*外侧恒关/);
  assert.equal(lab.study.config.start,'random');
  $('lab-accept').onclick();
  assert.equal(lab.study.export(),before);
  $('lab-value').value='3';$('lab-value').oninput();
  assert.equal(lab.study.history.current[1].on,0);
  const saved=lab.study.export(),labels=[];
  ctx.fillText=text=>labels.push(text);
  $('brain-challenge').onclick();
  assert.equal(challenges.session.id,'brain-wave');
  assert.equal($('challenge-open-model').hidden,true);
  assert.equal($('challenge-clock').disabled,true);
  assert.equal($('challenge-live-metric').textContent,'');
  assert.ok(labels.includes('？ 个开格'));
  assert.doesNotMatch(labels.join(' '),/28 个开格/);
  assert.doesNotMatch($('challenge-canvas')['aria-label'],/28/);
  assert.equal(JSON.parse($('challenge-json').value).guess,null);
  ctx.fillText=noop;
  predict(28);
  assert.equal($('challenge-clock').value,8);
  assert.match($('challenge-verdict').textContent,/精确命中/);
  assert.match($('challenge-live-metric').textContent,/开 28 格.*濒死 22 格/);
  $('challenge-counter').onclick();
  assert.equal(challenges.locked,false);
  assert.equal($('challenge-score').textContent,'');
  assert.equal(lab.study.export(),saved);
  motion.matches=false;
  predict(0);
  assert.equal($('challenge-clock').value,0);
  const start=box.performance.now();
  box.performance.now=()=>start+600;runFrames(start+600);
  assert.equal($('challenge-clock').value,4);
  motion.matches=true;runFrames(start+601);
  assert.equal($('challenge-clock').value,8,'开启减少动态后直接到关键帧');
  assert.match($('challenge-live-metric').textContent,/开 0 格.*濒死 2 格/);
  $('challenge-clock').value=7;$('challenge-clock').oninput();
  assert.match($('challenge-live-metric').textContent,/开 2 格/);
  $('challenge-open-model').onclick();
  assert.equal(lab.study.config.start,'triple');
  assert.equal(lab.study.t,8);
  assert.equal(lab.study.history.current[1].dying,2);
  lab.advance();assert.equal(lab.study.history.current[1].dying,0);
  lab.open('sand');
  assert.equal($('brain-tools').hidden,true);
  assert.equal($('field-origin').hidden,false);
  lab.open('eca');
}

// 用可控的音频时钟测试实验、挑战和切换场景时的声音生命周期。
async function soundChecks(){
  const {lab,challenges}=app,{CA}=box.window;
  const event={isTrusted:true},toggle=()=>$('fire-toggle').onclick(event);
  const hide=()=>{
    box.document.hidden=true;
    for(const fn of visibilityHandlers)fn();
    box.document.hidden=false;
  };
  const pageHide=()=>pageHideHandlers.forEach(fn=>fn());
  lab.open('fire');
  const player=lab.sound.player;
  assert.equal($('fire-tools').hidden,false);
  assert.equal($('fire-toggle').disabled,true);
  assert.match($('fire-status').textContent,/无音频/);
  await toggle();
  assert.equal(player.ctx,null);
  $('fire-opposite').onclick();
  assert.equal(lab.study.t,0);
  assert.match($('fire-bars')['aria-label'],/第 2、14 格.*120/);
  assert.equal($('fire-peak').textContent,'峰值 120 只');
  assert.match($('fire-reading').textContent,/B · 330 Hz/);
  const {Context,contexts}=require('./fire-audio-fixture')();
  box.window.AudioContext=Context;
  $('fire-together').onclick();
  assert.equal($('fire-peak').textContent,'峰值 240 只');
  assert.match($('fire-reading').textContent,/770 Hz/);
  $('fire-opposite').onclick();
  $('fire-volume').value='45';$('fire-volume').oninput();
  app.togglePlay();lab.advance();app.pause();lab.seek(0);
  assert.equal(contexts.length,0,'初始化、切换示例、调音量和运行都不应创建音频设备');
  await $('fire-toggle').onclick({isTrusted:false});assert.equal(contexts.length,0);
  await toggle();
  assert.equal($('fire-toggle')['aria-pressed'],'true');
  assert.equal($('fire-level').textContent,'45%');
  assert.equal(contexts[0].tones.length,2);
  assert.equal($('fire-preview').textContent,'停止试听');
  // 每次只允许推进一步，模拟慢设备在两个动画帧之间收到输入。
  const now=box.performance.now;
  let elapsed=0;
  box.performance.now=()=>elapsed+=10;
  lab.seek(48);
  assert.equal(lab.target,48);
  assert.equal($('fire-preview').disabled,true);
  assert.equal($('fire-export').disabled,true);
  $('fire-preview').onclick();
  assert.equal(lab.target,48,'试听不能取消尚未完成的定位');
  assert.equal(player.voices.size,0);
  await toggle();assert.equal(player.ctx,null,'重算中仍能静音');
  await toggle();assert.equal(contexts.length,1,'重算中不会为中间帧开声');
  box.performance.now=now;
  lab.tick(0);lab.draw();
  assert.equal(lab.study.t,48);
  assert.equal(lab.target,null);
  assert.equal($('fire-export').disabled,false);
  await toggle();
  assert.equal($('fire-preview').disabled,false);
  lab.seek(12);assert.equal(player.voices.size,0);
  app.togglePlay();lab.advance();lab.advance();
  assert.equal(lab.study.t,14);assert.equal(player.voices.size,1);
  app.togglePlay();
  assert.equal(player.voices.size,0,'暂停必须移除已排程短音');
  const before=lab.study.export();
  let saved;
  const download=CA.download;
  CA.download=(name,text,type)=>{saved={name,text,type};};
  $('fire-export').onclick();
  assert.equal(saved.name,'fire-beats-B-14.json');
  assert.equal(saved.type,'application/json');
  const data=JSON.parse(saved.text);
  assert.equal(data.events[14].flashes,120);
  assert.equal(JSON.stringify(data.recipe),before);
  lab.layout('a');$('fire-export').onclick();assert.equal(JSON.parse(saved.text).side,'A');
  lab.layout('both');$('fire-export').onclick();assert.equal(JSON.stringify(data),saved.text);
  CA.download=download;
  // 短循环的末步闪光已排到 35 ms 后，下一步回绕时它还没开始发声。
  const speed=app.speed;
  lab.setSpeed(60);
  lab.interval.mark(13);lab.interval.mark(14);
  app.togglePlay();
  for(let i=0;i<3;i++){
    player.ctx.currentTime=10+i/60;
    lab.advance();
  }
  assert.equal(lab.study.t,14);
  assert.equal(player.voices.size,2,'合法的区间回绕应保留已排程的末步闪光');
  const [a,b]=player.ctx.tones.slice(-2);
  assert.ok(Math.abs(b.at-a.at-2/60)<1e-9);
  app.pause();lab.interval.clear();lab.setSpeed(speed);
  assert.equal(player.voices.size,0);
  $('fire-preview').onclick();assert.ok(player.voices.size);
  const shortcut={...event,code:'KeyM',key:'m',target:{tagName:'BUTTON'},preventDefault:noop};
  const key=target=>handlers.keydown({...shortcut,target});
  key({tagName:'TEXTAREA'});assert.ok(player.ready);
  key({tagName:'INPUT',type:'range'});assert.equal(player.ctx,null);
  assert.equal(contexts.at(-1).closed,1);assert.equal(lab.study.export(),before);
  key({tagName:'CANVAS',isContentEditable:true});
  for(const prop of ['repeat','ctrlKey','altKey','metaKey','isComposing','defaultPrevented'])
    handlers.keydown({...shortcut,[prop]:true});
  assert.equal(player.ctx,null);
  key({tagName:'CANVAS'});await Promise.resolve();
  assert.ok(player.ready);
  app.togglePlay();hide();
  assert.equal(app.running,false);assert.equal(player.ctx,null);
  await toggle();pageHide();assert.equal(player.ctx,null);
  await toggle();lab.open('brain');
  assert.equal($('fire-tools').hidden,true);assert.equal(player.ctx,null);
  lab.open('fire');assert.equal(lab.study.export(),before);
  assert.equal($('fire-toggle')['aria-pressed'],'false');
  await toggle();$('fire-challenge').onclick();
  assert.equal(player.ctx,null);
  assert.equal(challenges.session.id,'fire-sync');
  assert.equal($('challenge-live-metric').textContent,'');
  assert.equal($('challenge-open-model').hidden,true);
  assert.doesNotMatch($('challenge-open-model').textContent,/56/);
  assert.doesNotMatch($('challenge-canvas')['aria-label'],/第 56 步/);
  const count=contexts.length;
  assert.equal($('challenge-listen').hidden,false);
  await $('challenge-listen').onclick(event);
  assert.equal(contexts.length,count+1);assert.equal(contexts.at(-1).tones.length,24);
  assert.equal(challenges.session.t,0);
  motion.matches=true;predict(56);
  assert.equal(contexts.at(-1).closed,1);assert.equal(contexts.length,count+1);
  assert.match($('challenge-verdict').textContent,/精确命中/);
  assert.match($('challenge-live-metric').textContent,/第 56 步.*0.948/);
  assert.match($('challenge-open-model').textContent,/复现第 56 步/);
  // 正常动效下主动试听应定格在当前步，不能让后续动画帧改掉读数。
  motion.matches=false;
  $('challenge-replay').onclick();
  const start=box.performance.now();
  box.performance.now=()=>start+616;runFrames(start+616);
  assert.equal(challenges.session.t,28);
  await $('challenge-listen').onclick(event);
  const heard=contexts.at(-1),frame=challenges.session.frame(28);
  assert.ok(heard.tones.length>0&&heard.tones.every(t=>t.hz===frame.hz));
  assert.match($('challenge-status').textContent,/揭晓已暂停/);
  box.performance.now=()=>start+1500;runFrames(start+1500);
  assert.equal(challenges.session.t,28);
  $('challenge-window').onkeydown({...shortcut,target:{tagName:'TEXTAREA'}});
  assert.equal(heard.closed,0);
  $('challenge-window').onkeydown({...shortcut,target:{tagName:'INPUT',type:'range'}});
  assert.equal(heard.closed,1);
  motion.matches=true;
  await $('challenge-listen').onclick(event);
  pageHide();assert.equal(contexts.at(-1).closed,1);
  $('challenge-counter').onclick();
  assert.equal(challenges.locked,false);
  assert.equal($('challenge-live-metric').textContent,'');
  await $('challenge-listen').onclick(event);
  assert.equal(contexts.at(-1).tones.length,2);hide();
  assert.equal(contexts.at(-1).closed,1);
  predict(0);
  assert.equal($('challenge-clock').value,120);
  assert.equal(JSON.parse($('challenge-json').value).guess,0);
  $('challenge-clock').value=10;$('challenge-clock').oninput();
  $('challenge-open-model').onclick();
  assert.equal(lab.study.t,120);assert.equal(lab.study.config.start,'opposite');
  assert.equal(player.ctx,null);
  await toggle();lab.leave();assert.equal(player.ctx,null);
  assert.ok(contexts.every(c=>c.closed===1&&c.tones.every(o=>!o.target)&&c.gains.every(g=>!g.target)));
  delete box.window.AudioContext;
  lab.open('eca');
}
// 使用可控计时队列跑真实的地图面板，覆盖原实验、异步文件及确认后的本地复算。
async function scanChecks(){
  const {CA}=box.window,{lab}=app,panel=lab.scan,queue=new Map();
  let seq=0,download;
  const originalDownload=CA.download;
  CA.download=(name,text,type)=>{download={name,text,type};};
  box.setTimeout=cb=>{queue.set(++seq,cb);return seq;};
  box.clearTimeout=id=>queue.delete(id);
  const tick=()=>{
    const [id,cb]=queue.entries().next().value;
    queue.delete(id);cb();
  };
  const drain=()=>{
    for(let i=0;i<30&&queue.size;i++)tick();
    assert.equal(queue.size,0);assert.equal(panel.run.running,false);
  };
  const upload=data=>{
    const file=typeof data==='string'?{size:Buffer.byteLength(data),text:async()=>data}:data;
    const input={value:'file.json',files:[file]};
    const reading=$('scan-upload').onchange({target:input});
    assert.equal(input.value,'');
    return reading;
  };
  const late=()=>{
    let resolve;
    const reading=upload({size:20,text:()=>new Promise(done=>{resolve=done;})});
    return async text=>{resolve(text);await reading;};
  };
  // 记录 PNG 合成时使用的格子和文字，实际像素与下载另由浏览器流程检查。
  const picture=()=>{
    const create=box.document.createElement,images=[],labels=[];
    let size,name;
    box.document.createElement=tag=>{
      const el=create(tag);
      if(tag==='canvas'){
        el.getContext=()=>({...ctx,drawImage:canvas=>images.push(canvas),fillText:text=>labels.push(text)});
        el.toDataURL=()=>{size=[el.width,el.height];return 'data:image/png,';};
      }else if(tag==='a')el.click=()=>{name=el.download;};
      return el;
    };
    try{$('scan-image').onclick();}finally{box.document.createElement=create;}
    assert.equal(name,'eca-scan.png');
    assert.deepEqual(size,[1920,1080]);
    assert.deepEqual(images,[...panel.cards].filter(c=>c.painted).map(c=>c.canvas));
    return labels;
  };
  lab.open('eca');lab.seek(9);
  const original=lab.study,before=original.export();
  const example=require('node:fs').readFileSync(path.join(__dirname,'fixtures','oc-scan-rd-b0.055-to-0.068-t120-seed42.json'),'utf8');
  $('lab-files').onclick();
  await $('lab-upload').onchange({target:{files:[{size:Buffer.byteLength(example),text:async()=>example}]}});
  assert.match($('lab-note').textContent,/参数地图.*导入地图/);
  assert.equal(lab.recipes.pending,null);
  $('lab-map-files').onclick();
  assert.equal(lab.modal,'map');
  assert.equal(panel.cards.length,15);
  tick();$('scan-json').onclick();
  const partial=download.text;
  assert.equal(download.type,'application/json');
  assert.match(download.name,/eca-b30-to-184-t9/);
  assert.equal(JSON.parse(partial).samples[1].status,'pending');
  drain();
  $('scan-json').onclick();
  const saved=download.text,run=panel.run;
  assert.ok(run.batch.every(r=>r.status==='done'));
  assert.ok(panel.cards.every(c=>!c.button.disabled&&c.painted));
  await upload(before);
  assert.match($('scan-note').textContent,/单格实验配方/);
  assert.equal(panel.pending,null);
  await upload(saved);
  assert.equal(panel.run,run);
  assert.equal($('scan-preview').hidden,false);
  assert.equal(box.document.activeElement,$('scan-pending'));
  $('scan-cancel').onclick();
  assert.equal(box.document.activeElement,$('scan-import'));
  assert.equal(panel.pending,null);
  assert.equal($('scan-preview').hidden,true);
  await upload(saved);await upload('{bad');
  assert.equal(panel.pending,null);
  assert.match($('scan-note').textContent,/无法解析/);
  await upload(JSON.stringify({...JSON.parse(saved),version:2}));
  assert.match($('scan-note').textContent,/版本/);
  let read=false;
  await upload({size:CA.Scan.maxBytes+1,text:()=>{read=true;}});
  assert.equal(read,false);
  assert.match($('scan-note').textContent,/512 KiB/);
  assert.equal(panel.run,run);assert.equal(lab.study,original);
  assert.equal(lab.study.export(),before);
  const stale=late();
  await upload(partial);await stale(saved);
  assert.equal($('scan-guess').hidden,true);
  assert.match($('scan-pending').textContent,/完成 1 \/ 15，未完成 14，失败 0/);
  $('scan-accept').onclick();
  assert.equal(box.document.activeElement,panel.cards[0].button);
  assert.equal(panel.run.export(),partial);
  assert.equal(queue.size,0);
  panel.cards[1].button.onclick();
  assert.equal($('scan-one').disabled,true);
  assert.equal($('scan-open').disabled,true);
  $('scan-all').onclick();drain();
  assert.match($('scan-result').textContent,/一致 1 .*跳过 14/);
  assert.equal(panel.run.export(),partial);
  assert.ok(picture().some(text=>text.includes('待计算')));
  await upload(example);
  assert.match($('scan-pending').textContent,/反应扩散.*0\.0550 至 0\.0680.*第 120 步.*覆盖率.*F 0\.0367、F 0\.0450、F 0\.0545/);
  $('scan-guess').onclick();
  assert.equal(panel.selected,null);
  assert.equal($('scan-lock').disabled,true);
  $('scan-skip').onclick();
  assert.equal(panel.run.export(),example);
  assert.equal(panel.blind,false);
  assert.equal(panel.selected,0);
  assert.equal($('scan-one').disabled,false);
  assert.match($('scan-detail').textContent,/第 1 格.*文件原值 1/);
  assert.equal($('scan-hist').hidden,false);
  assert.equal(queue.size,0,'跳过预测只揭示文件记录');
  assert.equal(lab.study.export(),before);
  const changed=JSON.parse(saved);changed.samples[8].value+=100;
  await upload(JSON.stringify(changed));$('scan-accept').onclick();
  panel.cards[8].button.onclick();$('scan-one').onclick();
  assert.match($('scan-state').textContent,/正在核对\s+0 \/ 1/);
  drain();
  assert.equal(panel.cards[8].button.dataset.state,'mismatch');
  assert.match(panel.cards[8].button['aria-label'],/不一致/);
  assert.match($('scan-detail').textContent,/原值 .*本机 .*差值 -100/);
  $('scan-all').onclick();tick();
  assert.match($('scan-state').textContent,/正在核对\s+1 \/ 15/);
  $('scan-stop').onclick();
  assert.equal(queue.size,0);
  assert.equal(panel.run.checks[1].status,'cancelled');
  $('scan-all').onclick();drain();
  assert.match($('scan-result').textContent,/一致 14 · 不一致 1/);
  panel.cards[1].button.onclick();
  assert.equal($('scan-find').hidden,false);
  $('scan-find').onclick();
  assert.equal(panel.selected,8);
  assert.equal(box.document.activeElement,panel.cards[8].button);
  assert.equal(panel.run.export(),JSON.stringify(changed));
  assert.ok(picture().includes(panel.cards[8].line.textContent+' · 不一致'));
  $('scan-csv').onclick();
  assert.equal(download.name,'eca-scan.csv');
  assert.equal(download.text,panel.run.csv());
  assert.equal(download.text.split('\r\n').length,16);
  await upload(JSON.stringify(changed));$('scan-guess').onclick();
  assert.ok(panel.blind);
  assert.ok(panel.cards.every(c=>c.stamp.textContent==='？'&&!c.painted&&!c.button.title.includes('一致')));
  assert.ok($('scan-hist').hidden&&$('scan-json').disabled&&$('scan-open').hidden);
  assert.ok($('scan-image').disabled&&$('scan-csv').disabled);
  assert.equal($('scan-lock').disabled,true);
  const values=run.batch.map(r=>r.value),best=values.lastIndexOf(Math.max(...values));
  panel.cards[best].button.onclick();
  assert.doesNotMatch($('scan-detail').textContent,/原值|本机/);
  $('scan-lock').onclick();tick();$('scan-stop').onclick();
  assert.match($('scan-verdict').textContent,/尚未全部成功/);
  assert.doesNotMatch($('scan-verdict').textContent,/猜中了|本机最高值/);
  $('scan-all').onclick();drain();
  assert.match($('scan-verdict').textContent,/猜中了.*11、13/,'并列最高格均可命中');
  assert.match($('scan-result').textContent,/不一致 1/,'判分取本机最高值，仍提示文件差异');
  assert.equal(panel.run.checks.length,15);
  assert.equal(lab.study.export(),before);
  await upload(saved);$('scan-guess').onclick();
  panel.cards[6].button.onclick();$('scan-skip').onclick();
  assert.equal(panel.selected,6);
  assert.equal(panel.prediction,null);
  assert.equal(box.document.activeElement,panel.cards[6].button);
  const later=late();
  $('lab-close').onclick();await later(saved);
  assert.equal(panel.pending,null);
  assert.equal(queue.size,0);
  $('lab-scan').onclick();
  const sand=new CA.Study('sand',{b:42,closed:true});sand.seek(3);
  const other=new CA.Scan(sand);other.start();other.step(Infinity);other.stop();
  await upload(other.export());$('scan-accept').onclick();
  assert.equal(queue.size,0,'确认导入停止原地图任务');
  assert.match($('lab-heading').textContent,/沙堆/);
  assert.equal(lab.study,original);
  assert.equal(original.export(),before);
  $('scan-one').onclick();drain();
  assert.equal(panel.run.checks[0].status,'match');
  $('scan-open').onclick();
  assert.equal(lab.modal,null);
  assert.equal(lab.study.export(),other.batch[0].recipe);
  assert.equal(lab.study.config.closed,true);
  // 奇数步首次返回为零，累计回返仍为正。核对地图的画面与点进格子后的统计口径。
  lab.open('random-walk');lab.seek(3);$('lab-scan').onclick();
  const previews=[],draw=CA.walkPlot.draw;
  for(const {canvas} of panel.cards)Object.assign(canvas,{clientWidth:98,clientHeight:60});
  CA.walkPlot.draw=(...args)=>{
    const label=draw(...args);previews.push(label);return label;
  };
  try{drain();}finally{CA.walkPlot.draw=draw;}
  assert.equal(previews.length,15);
  for(const [i,r] of panel.run.batch.entries()){
    assert.ok(r.value>0);
    assert.ok(previews[i].includes('· '+CA.randomWalk.percent(r.value)+'　精确'));
  }
  panel.cards[8].button.onclick();
  assert.equal(lab.study.export(),panel.run.batch[8].recipe);
  assert.equal($('walk-ever')['aria-pressed'],'true');
  assert.equal($('lab-data-b').textContent,previews[8]);
  $('lab-reset').onclick();
  lab.open('l-system');$('lab-scan').onclick();
  assert.match($('scan-info').textContent,/第 4 代 · B 侧端点距离/);
  const paint=CA.lsystemPlot.paint,frames=[];
  for(const {canvas} of panel.cards)Object.assign(canvas,{clientWidth:98,clientHeight:60});
  CA.lsystemPlot.paint=(box,p,side)=>{frames.push([side,p.distance]);return paint(box,p,side);};
  try{drain();}finally{CA.lsystemPlot.paint=paint;}
  assert.equal(frames.length,15);
  for(const [i,r] of panel.run.batch.entries())assert.deepEqual(frames[i],[1,r.value]);
  panel.cards[12].button.onclick();
  assert.equal(lab.study.export(),panel.run.batch[12].recipe);
  assert.equal(lab.study.t,4);
  assert.equal(lab.study.config.b,60);
  $('lab-reset').onclick();
  lab.open('network-bridge');
  $('net-preset').value='4';$('net-preset').onchange();$('net-shuffle').click();
  const network=lab.study.export();
  $('lab-scan').onclick();
  assert.match($('scan-info').textContent,/网络断边.*种子 43.*桥的条数/);
  const drawNetwork=CA.networkPlot.paint,graphs=[];
  CA.networkPlot.paint=(box,f,side,options)=>{
    graphs.push([f.graph.type,f.graph.seed,f.value]);
    return drawNetwork(box,f,side,options);
  };
  for(const {canvas} of panel.cards)Object.assign(canvas,{clientWidth:98,clientHeight:60});
  try{drain();}finally{CA.networkPlot.paint=drawNetwork;}
  assert.equal(graphs.length,15);
  for(const [i,r] of panel.run.batch.entries())assert.deepEqual(graphs[i],[i%5,43,r.value]);
  assert.equal(lab.study.export(),network);
  assert.match(panel.cards[14].button.title,/删 2 条.*随机图/);
  panel.cards[14].button.click();
  assert.equal(lab.study.export(),panel.run.batch[14].recipe);
  assert.match($('net-report-a').textContent,/10 点 · 12 边/);
  assert.match($('net-report-b').textContent,/10 点 · 10 边/);
  $('lab-reset').onclick();
  lab.open('eca');
  CA.download=originalDownload;
  delete box.setTimeout;delete box.clearTimeout;
}
// 模拟视区和脚本加载事件。执行真实封面代码，绘图数值另由 polish.test.js 验证。
async function coverChecks(){
  const {CA,MV}=box.window,frames=[],scripts=[],painted=[];
  const dialog=$('explore'),scroll=new Element(),feature=new Element();
  const sections=['all','lab','museum'].map(section=>{
    const b=new Element();b.dataset.section=section;return b;
  });
  dialog.querySelector=name=>name==='.portal-scroll'?scroll:feature;
  dialog.querySelectorAll=()=>sections;
  $('ribbon').parentElement=feature;
  for(const [id,button] of app.lab.selections)elements.set('lab-go-'+id,button);
  box.document.createElementNS=()=>new Element();
  box.matchMedia=()=>({matches:true,addEventListener:noop});
  let intersect;
  box.IntersectionObserver=class {
    constructor(cb,options){if(options?.root===scroll)intersect=cb;}
    observe(){} unobserve(){} disconnect(){}
  };
  box.requestAnimationFrame=fn=>frames.push(fn);
  if(!standalone)$('museum-covers').content={querySelectorAll:()=>covers.map(({src})=>({getAttribute:()=>src}))};
  box.document.head={append(script){
    scripts.push(script);
    if(standalone)vm.runInContext(script.textContent,box);
  }};
  MV.cover=(canvas,h)=>painted.push(h.key);
  let shortcut;
  const listen=box.document.addEventListener,opened=[];
  const source=$('museum-frame').contentWindow={postMessage:m=>{if(m.type==='mv:open')opened.push(m.key);}};
  const receive=data=>handlers.message({source,data});
  box.document.addEventListener=(name,fn)=>{if(name==='keydown')shortcut=fn;else listen(name,fn);};
  box.location=box.window.location={hash:'#search',protocol:'file:'};
  CA.mountMuseum(app);
  box.document.addEventListener=listen;
  assert.ok(dialog.open&&!$('find-panel').hidden&&$('return-scene').hidden);
  assert.equal(box.document.activeElement,$('find-any'));
  assert.equal($('find-list').children.length,57);
  assert.equal($('exhibits').children.length,0,'直达搜索时不创建图册');
  assert.equal(scripts.length,0);
  dialog.oncancel({preventDefault:noop});
  assert.equal($('exhibits').children.length,34);
  const halls=$('exhibits').children.map(b=>b.firstElementChild).filter(c=>c.item.h);
  assert.equal(halls.length,12);
  for(const word of ['角亏','平行移动','带箭走一圈','沿路带回一支箭']){
    const ids=halls.filter(c=>CA.catalog.matches(c.item,word)).map(c=>c.item.id);
    assert.deepEqual(ids,['m:city']);
  }
  assert.equal(Object.keys(MV.makers).length,0);
  assert.equal(scripts.length,0);
  function expose(...canvases){
    intersect(canvases.map(target=>({target:Object.assign(target,{isConnected:true}),isIntersecting:true})));
    for(const fn of frames.splice(0))fn();
  }
  $('find-any').onclick();
  expose(halls[0]);
  assert.equal(scripts.length,0,'在搜索中忽略延迟到达的封面回调');
  $('find-back').onclick();
  expose(halls[0],halls[1]);
  halls[0].isConnected=false;
  if(!standalone){
    assert.deepEqual(scripts.map(s=>s.src),covers.map(c=>c.src));
    for(const [i,script] of scripts.entries()){
      assert.equal(script.async,false);
      vm.runInContext(covers[i].code,box,{filename:script.src});
      script.onload();
    }
  }
  await new Promise(setImmediate);
  assert.ok(MV.halls.every(h=>typeof MV.makers[h.key]==='function'));
  assert.deepEqual(painted,[halls[1].item.h.key],'不再绘制移出目录的卡片');
  expose(halls[2]);
  await new Promise(setImmediate);
  assert.equal(scripts.length,standalone?1:covers.length,'并发或重复进入只加载一次');
  assert.deepEqual(painted,halls.slice(1,3).map(c=>c.item.h.key));
  require('./finder-smoke')({app,$,box,scroll,sections,shortcut,opened,receive,motion});
  // 下一组使用真实内嵌消息通道重新装挂，清空本组临时按钮。
  $('find-scopes').replaceChildren();
  $('categories').replaceChildren();
}
function arrowChecks(){
  const {museum,exercise}=require('./arrow-smoke');
  const options={entry,embedded:box.window.embeddedMuseum,Element};
  exercise(museum(options));
  const messages=[],hall=museum({...options,send:m=>messages.push(m)});
  const source=$('museum-frame').contentWindow={postMessage:data=>hall.receive(data)};
  const receive=()=>handlers.message({source,data:messages.shift()});
  box.location=box.window.location={hash:'#mathverse/arrow',protocol:'file:'};
  const before=app.lab.study.export();
  let shortcut;
  const listen=box.document.addEventListener;
  box.document.addEventListener=(name,fn)=>{if(name==='keydown')shortcut=fn;else listen(name,fn);};
  box.window.CA.mountMuseum(app);receive();
  box.document.addEventListener=listen;
  assert.ok($('museum-window').open&&hall.$('arrow-window').open);
  assert.equal(hall.slash(),false,'俯瞰图不截获 /');
  hall.$('arrow-close').onclick();
  for(const flags of [{isComposing:true},{repeat:true},{ctrlKey:true},{keyCode:229},{target:{matches:()=>true}}])
    assert.equal(hall.slash(flags),false);
  assert.equal(messages.length,0);
  assert.ok(hall.slash());receive();
  $('museum-window').onclose();
  assert.ok(!$('museum-window').open&&$('explore').open&&!$('find-panel').hidden);
  assert.equal(box.document.activeElement,$('find-any'));
  $('return-scene').onclick();
  assert.ok($('museum-window').open&&!$('explore').open);
  assert.equal(hall.heading.textContent,'双曲几何城市');
  hall.$('arrow-launch').onclick();
  hall.$('arrow-challenge').onclick({preventDefault:noop});receive();
  const {challenges}=app;
  assert.equal(challenges.session.id,'arrow-turn');
  assert.equal($('challenge-live-metric').textContent,'');
  assert.equal($('challenge-open-model').hidden,true);
  assert.doesNotMatch($('challenge-canvas')['aria-label'],/33[.]86|34°/);
  $('challenge-open-model').onclick();assert.ok($('challenge-window').open);
  motion.matches=true;
  for(const invalid of ['','-181','180.1','-33.86']){
    predict(invalid);
    assert.equal(challenges.locked,false);
    assert.equal($('challenge-live-metric').textContent,'');
  }
  $('challenge-cw').onclick();assert.equal(Number($('challenge-guess').value),-30);
  $('challenge-guess-number').value=34;$('challenge-guess-number').oninput();
  assert.equal($('challenge-ccw')['aria-pressed'],'true');
  $('challenge-cw').onclick();$('challenge-lock').onclick();
  assert.equal(challenges.session.t,120);
  assert.match($('challenge-verdict').textContent,/精确命中/);
  assert.match($('challenge-live-metric').textContent,/-33[.]86°/);
  const relay=$('challenge-json').value;
  assert.equal(JSON.parse(relay).guess,-34);
  assert.ok(challenges.previewImportText(relay));
  assert.ok(challenges.locked,'导入确认前不动本题');
  $('challenge-import-accept').onclick();
  assert.equal(challenges.locked,false);
  assert.match($('challenge-sender-box').textContent,/-34 度/);
  assert.equal($('challenge-live-metric').textContent,'');
  assert.equal(JSON.parse($('challenge-json').value).guess,null);
  $('challenge-counter').onclick();
  assert.equal($('challenge-summary').textContent,'');
  assert.equal($('challenge-live-metric').textContent,'');
  predict(34);
  assert.match($('challenge-live-metric').textContent,/\+33[.]86°/);
  $('challenge-counter').onclick();$('challenge-still').onclick();$('challenge-lock').onclick();
  assert.match($('challenge-verdict').textContent,/精确命中/);
  assert.match($('challenge-live-metric').textContent,/ 0[.]00°/);
  for(const [key,angle,route] of [
    ['square','-53.13°','A → B → C → D → A'],['high','-15.28°','A → B → C → A'],
    ['back','0.00°','A → B → A'],['reverse','+33.86°','A → C → B → A'],
    ['counter','0.00°','A → B → C → A'],['default','-33.86°','A → B → C → A']
  ]){
    $('challenge-variant').value=key;$('challenge-variant').onchange();
    predict(Math.round(parseFloat(angle)));
    assert.match($('challenge-verdict').textContent,/精确命中/);
    $('challenge-clock').value=20;$('challenge-clock').oninput();
    $('challenge-open-model').onclick();
    assert.ok(hall.$('arrow-window').open);
    assert.equal(hall.$('arrow-angle').textContent,angle);
    assert.equal(hall.$('arrow-leg').textContent,'回到 A');
    assert.equal(hall.$('arrow-route').textContent,route);
    assert.equal(hall.$('arrow-flat')['aria-pressed'],String(key==='counter'));
    assert.equal(hall.$('arrow-height-value').textContent,key==='high'?'2.0':'1.0');
    assert.equal(app.lab.study.export(),before);
    hall.$('arrow-challenge').onclick({preventDefault:noop});receive();
    assert.ok($('challenge-window').open&&!challenges.locked);
    assert.equal($('challenge-live-metric').textContent,'');
  }
  require('./arrow-smoke').roundTrips({hall,app,$,box,receive,shortcut,handlers,Element});
}

relayChecks().then(archiveChecks).then(sandChecks).then(brainChecks).then(soundChecks).then(scanChecks)
  .then(()=>require('./walk-smoke')({app,$,box,ctx,motion,predict,runFrames}))
  .then(()=>require('./followup-smoke')({app,$,box,ctx,motion,predict,runFrames,inCard}))
  .then(()=>require('./routes-smoke')(entry))
  .then(()=>require('./curation-smoke')(entry))
  .then(()=>require('./l-system-smoke')(entry))
  .then(()=>require('./prime-spiral-smoke')(entry))
  .then(()=>require('./network-smoke')(entry))
  .then(()=>require('./mobius-smoke')(entry))
  .then(()=>require('./scan-stability-smoke')(entry))
  .then(()=>require('./readout-smoke')(entry))
  .then(coverChecks).then(arrowChecks).then(()=>console.log('PASS DOM: index scripts, drawing, playback, zoom, rule switch, atlas, challenge relay, reduced motion, witness editor, prediction, archives, async import, sand ledger, avalanche markers, three-state brush, wave challenge, fire beats, audio cleanup, sync challenge, scan import, verification, prediction, lazy covers, parallel transport, city and challenge round trip, unified search and return')).catch(error=>{console.error(error);process.exitCode=1;});
