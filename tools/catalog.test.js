'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');

global.window={};
require('../src/lab/Catalog.js');
const catalog=window.CA.catalog;

function sourceFiles(dir){
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?sourceFiles(path.join(dir,e.name)):[path.join(dir,e.name)]);
}

test('目录中的实验顺序与源码模型注册完全对应，主题分组无悬空 ID',()=>{
  const valid=new Set(['grid',...catalog.labOrder]);
  assert.equal(catalog.labOrder.length,new Set(catalog.labOrder).size);
  const found=new Set();
  for(const file of sourceFiles(path.join(root,'src'))){
    const code=fs.readFileSync(file,'utf8');
    for(const m of code.matchAll(/\b(?:models\.set|register)\(\s*['"]([\w-]+)['"]/g))found.add(m[1]);
  }
  assert.deepEqual([...found].sort(),[...catalog.labOrder].sort());
  const themed=new Set();
  for(const {ids} of catalog.categories)for(const id of ids){
    assert.ok(valid.has(id),'未知实验 ID: '+id);
    if(id!=='grid')themed.add(id);
  }
  assert.deepEqual([...themed].sort(),[...catalog.labOrder].sort(),'每个实验都应至少归入一个主题分组');
  assert.ok(Object.keys(catalog.exploreTopics).length>=4);
});

test('index.html 脚本与样式表均可被构建/单文件工具收集，且依赖顺序正确',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const tags=[...html.matchAll(/<script\b[^>]*><\/script>/g)].map(m=>m[0]);
  const scripts=tags.map(tag=>{
    const m=tag.match(/^<script src="(src\/[\w./-]+\.js)"><\/script>$/);
    assert.ok(m,'脚本标签必须使用可被单文件工具识别的标准格式: '+tag);
    return m[1];
  });
  assert.equal(scripts.length,tags.length,'不允许出现无 src 的内联脚本或漏配脚本');
  assert.equal(scripts.length,new Set(scripts).size,'脚本不得重复引入');
  for(const src of scripts)assert.ok(fs.existsSync(path.join(root,src)),'缺少脚本文件: '+src);

  const cssTags=[...html.matchAll(/<link\b[^>]*>/g)].map(m=>m[0]).filter(t=>t.includes('rel="stylesheet"'));
  for(const tag of cssTags){
    const m=tag.match(/^<link rel="stylesheet" href="(styles\/[\w./-]+\.css)">$/);
    assert.ok(m,'样式标签必须使用标准格式: '+tag);
    assert.ok(fs.existsSync(path.join(root,m[1])));
  }

  const {boot,covers}=require('./startup').inspect(root);
  assert.equal(boot.length+covers.length,scripts.length);
  const order=Object.fromEntries(boot.map(({src},i)=>[src,i]));
  const before=(a,b)=>assert.ok(order[a]<order[b],`${a} 必须在 ${b} 之前加载`);
  before('src/core/Grid.js','src/core/Automaton.js');
  before('src/rules/registry.js','src/rules/LifeGameRule.js');
  for(const view of ['ui/Files','ui/Gallery','ui/PlaneView','lab/Recipes','lab/ScanPanel','ui/ChallengeView']){
    before('src/ui/FileIO.js','src/'+view+'.js');
  }
  for(const view of ['lab/RuleAtlasPanel','ui/WitnessBoard','ui/ChallengeView']){
    before('src/lab/Plots.js','src/'+view+'.js');
  }
  before('src/lab/Experiments.js','src/lab/LSystem.js');
  before('src/lab/LSystem.js','src/lab/LSystemView.js');
  before('src/lab/Plots.js','src/lab/LSystemView.js');
  before('src/lab/LSystem.js','src/lab/Challenge.js');
  before('src/lab/LSystemView.js','src/ui/ChallengeView.js');
  before('src/lab/LSystemView.js','src/lab/LabView.js');
  before('src/lab/Experiments.js','src/lab/RandomWalk.js');
  before('src/lab/RandomWalk.js','src/lab/WalkView.js');
  before('src/lab/Plots.js','src/lab/WalkView.js');
  before('src/lab/WalkView.js','src/lab/LabView.js');
  before('src/lab/Experiments.js','src/lab/Scan.js');
  before('src/lab/Scan.js','src/lab/ScanPanel.js');
  before('src/lab/ScanPanel.js','src/lab/LabView.js');
  before('src/lab/Experiments.js','src/fields/History.js');
  before('src/lab/Experiments.js','src/lab/Catalog.js');
  before('src/experiments/Comparison.js','src/lab/RuleAtlas.js');
  before('src/lab/Experiments.js','src/lab/RuleAtlas.js');
  before('src/lab/RuleAtlas.js','src/lab/RuleAtlasPanel.js');
  before('src/lab/RuleAtlas.js','src/lab/Witness.js');
  before('src/lab/Witness.js','src/lab/Challenge.js');
  before('src/lab/Witness.js','src/ui/WitnessBoard.js');
  before('src/ui/WitnessBoard.js','src/lab/LabView.js');
  before('src/ui/WitnessBoard.js','src/ui/ChallengeView.js');
  before('src/lab/RuleAtlas.js','src/lab/Challenge.js');
  before('src/lab/RuleAtlasPanel.js','src/lab/LabView.js');
  before('src/lab/Catalog.js','src/fields/Studio.js');
  before('src/lab/Catalog.js','src/lab/LabView.js');
  before('src/lab/Catalog.js','src/ui/Explore.js');
  before('src/chaos/Systems.js','src/lab/Challenge.js');
  before('src/fields/Sand.js','src/lab/Challenge.js');
  before('src/fields/SandLedger.js','src/fields/FieldView.js');
  before('src/fields/History.js','src/fields/Brain.js');
  before('src/fields/Brain.js','src/fields/BrainView.js');
  before('src/fields/BrainView.js','src/fields/Surfaces.js');
  before('src/fields/BrainView.js','src/ui/ChallengeView.js');
  before('src/fields/Pulses.js','src/ui/ChallengeView.js');
  before('src/fields/Fireflies.js','src/fields/FireBeats.js');
  before('src/fields/FireBeats.js','src/lab/Challenge.js');
  before('src/fields/FirePlayer.js','src/fields/FireSound.js');
  before('src/fields/FireSound.js','src/ui/ChallengeView.js');
  before('src/lab/Challenge.js','src/ui/ChallengeView.js');
  before('src/ui/ChallengeView.js','src/ui/App.js');
  before('src/mathverse/Core.js','src/mathverse/Guide.js');
  before('src/mathverse/Core.js','src/mathverse/Transport.js');
  before('src/mathverse/Transport.js','src/mathverse/ArrowDiagram.js');
  before('src/mathverse/Transport.js','src/lab/Challenge.js');
  before('src/mathverse/ArrowDiagram.js','src/ui/ChallengeView.js');
  before('src/mathverse/Guide.js','src/ui/Explore.js');
  before('src/lab/Experiments.js','src/lab/Network.js');
  before('src/lab/Network.js','src/lab/NetworkView.js');
  before('src/lab/NetworkView.js','src/lab/LabView.js');
  before('src/lab/Network.js','src/lab/Challenge.js');
  before('src/lab/Experiments.js','src/lab/Mobius.js');
  before('src/lab/Mobius.js','src/lab/MobiusPlot.js');
  before('src/lab/MobiusPlot.js','src/lab/MobiusView.js');
  before('src/lab/MobiusView.js','src/lab/LabView.js');
  before('src/lab/Mobius.js','src/lab/Challenge.js');
  before('src/lab/MobiusPlot.js','src/ui/ChallengeView.js');
  before('src/lab/Experiments.js','src/lab/PrimeSpiral.js');
  before('src/lab/PrimeSpiral.js','src/lab/PrimeSpiralView.js');
  before('src/lab/PrimeSpiralView.js','src/lab/LabView.js');
  before('src/lab/PrimeSpiral.js','src/lab/Challenge.js');
  before('src/lab/Catalog.js','src/ui/Finder.js');
  before('src/ui/Finder.js','src/ui/Explore.js');
  before('src/lab/Routes.js','src/ui/RouteView.js');
  before('src/ui/RouteView.js','src/ui/Explore.js');
  before('src/ui/FileIO.js','src/ui/TaskView.js');
  before('src/lab/Curation.js','src/ui/TaskView.js');
  before('src/ui/TaskView.js','src/ui/Explore.js');
  before('src/fields/FireBeats.js','src/lab/Readouts.js');
  before('src/chaos/Systems.js','src/lab/ChaosReadouts.js');
  before('src/lab/Readouts.js','src/lab/ChaosReadouts.js');
  before('src/lab/ChaosReadouts.js','src/lab/ChaosPanel.js');
  before('src/lab/ChaosPanel.js','src/lab/ReadoutPanel.js');
  before('src/ui/ReadoutView.js','src/lab/ReadoutPanel.js');
  before('src/lab/ReadoutPanel.js','src/lab/LabView.js');
  before('src/ui/Explore.js','src/ui/Museum.js');
  assert.equal(boot.at(-1).src,'src/ui/App.js');

  require('../src/fields/Studio.js');
  assert.equal(window.CA.studio.order,window.CA.catalog.labOrder,'Studio 直接复用目录配置数组');

  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size,'页面不允许重复 DOM id');
});

test('搜索覆盖手册中的规则、模型别名、Unicode 连字符和图鉴术语',()=>{
  const items=['grid',...catalog.labOrder].map(id=>({id,tags:catalog.exploreTags[id]||''}));
  for(const [q,id] of [['HighLife','grid'],['兰顿蚂蚁','grid'],[' 三磁体摆 ','magnet'],['gray–SCOTT','rd'],
    ['Gray-Scott','rd'],['DLA','dla'],['同图异规','eca'],['找证人','eca'],['九格','eca'],
    ["Brian's Brain",'brain'],['Brian’s Brain','brain'],['会熄灭的波','brain'],['不应期','brain'],['滑翔机','brain'],
    ['听见同步','fire'],['反相双峰','fire'],['节拍','fire'],['雪崩','sand'],['雪崩去了哪里','sand'],['守恒账本','sand'],['边界流失','sand']]){
    assert.deepEqual(items.filter(e=>catalog.matches(e,q)).map(e=>e.id),[id]);
  }
  assert.equal(items.filter(e=>catalog.matches(e,'')).length,22);
  assert.equal(items.filter(e=>catalog.matches(e,'无此实验')).length,0);
  assert.equal(catalog.matches({name:'小世界邮局',id:'m:post'},'邮局'),true);
  assert.ok(catalog.exploreTopics.chaos[1](items.find(e=>e.id==='map')));
});

function directory(){
  const vm=require('node:vm'),box=vm.createContext({window:{addEventListener(){}}});
  for(const {src,code} of require('./startup').inspect(root).boot)vm.runInContext(code,box,{filename:src});
  const {CA,MV}=box.window;
  return {...catalog.entries(CA.models,MV,CA.Challenge.cards),CA,MV};
}

test('直达搜索包含每个实验、展馆、挑战、四个工具与四个任务入口，不改变图册顺序或预先求解',()=>{
  const {gallery,all,CA,MV}=directory();
  for(const route of CA.firstRoutes.list){
    for(const step of route.steps)assert.ok(all.some(item=>item.id===step.entry),step.entry);
    assert.ok(catalog.search(all,route.search).length,route.search);
  }
  assert.equal(gallery.length,34);
  const [topic,include]=catalog.exploreTopics.chance;
  assert.equal(topic,'概率与随机');
  const chanceIds=gallery.filter(include).map(item=>item.id).sort();
  assert.deepEqual(chanceIds,['dla','prime-spiral','random-walk']);
  assert.deepEqual(catalog.categories.find(c=>c.label===topic).ids.slice().sort(),chanceIds);
  assert.deepEqual(gallery.slice(0,catalog.explorePriority.length).map(e=>e.id),catalog.explorePriority);
  assert.deepEqual(all.slice(0,gallery.length),gallery);
  assert.equal(all.length,57);
  assert.equal(new Set(all.map(e=>e.id)).size,all.length);
  assert.equal(new Set(all.map(e=>e.id.replace(':','-'))).size,all.length);
  for(const [type,n] of Object.entries({lab:22,museum:12,challenge:15,tool:4,task:4}))
    assert.equal(all.filter(e=>e.type===type).length,n);
  for(const item of all)assert.equal(catalog.search(all,item.name)[0].id,item.id,item.name);
  const cards=all.filter(i=>i.type==='challenge');
  assert.deepEqual(catalog.search(all,'追问').map(i=>i.id),cards.map(i=>i.id));
  assert.deepEqual(catalog.search(all,'再问一步 随机游走').map(i=>i.id),['c:walk-return']);
  for(const [i,item] of cards.entries()){
    const card=CA.Challenge.cards[i];
    assert.equal(item.id,'c:'+card.id);
    assert.equal(item.text,card.question);
    assert.deepEqual(Object.keys(item).sort(),['group','id','name','tags','text','type']);
  }
  assert.equal(Object.keys(MV.makers).length,0);
  assert.deepEqual(catalog.search(all,'  '),all);
});

test('直达搜索跨字段匹配、全半角与标点归一化、准确题名优先、同分顺序稳定',()=>{
  const {all}=directory(),before=all.slice();
  const ids=q=>catalog.search(all,q).map(item=>item.id);
  for(const [query,expected] of [
    ['策展任务',['q:editor','q:pendulum','q:order','q:paper']],['示范 双摆',['q:pendulum']],
    ['  ＧＲＡＹ－ＳＣＯＴＴ  ',['rd']],['gray–Scott 豹纹',['rd']],
    ['BRIAN’S  Brain',['brain','c:brain-wave']],['规则图鉴',['t:atlas','eca','c:eca-difference']],
    ['剪开莫比乌斯带',['mobius']],['偏心 挑战',['c:mobius-cut']],['Mobius strip',['mobius']],
    ['Möbius',['m:loop','mobius','c:mobius-cut']],['纸带 １／３',['mobius','c:mobius-cut']],
    ['拔掉哪条边会断网',['network-bridge']],['割边 挑战',['c:network-cut']],['Tarjan',['network-bridge']],
    ['九点网格',['network-bridge']],['双三角',['network-bridge','c:network-cut']],['开口环 挑战',['c:network-cut']],
    ['乌拉姆螺旋',['prime-spiral','c:prime-count']],['质数螺旋',['prime-spiral']],
    ['同余类',['prime-spiral']],['Ulam spiral',['prime-spiral']],['埃氏筛',['prime-spiral']],
    ['欧拉多项式 挑战',['c:prime-count']],['Euler 实验台',['prime-spiral']],['等量随机',['prime-spiral']],
    ['数论',['prime-spiral','c:prime-count']],
    ['科赫',['l-system','c:l-system-count']],['文法 挑战',['c:l-system-count']],
    ['Lindenmayer',['l-system']],['海龟绘图',['l-system']],['龙曲线',['l-system']],
    ['随机游走',['random-walk','dla','c:walk-return']],['波利亚',['random-walk']],
    ['random walk',['random-walk']],['第４步 首次返回',['c:walk-return']],
    ['回家 挑战',['c:walk-return']],['概率 实验台',['random-walk']],
    ['听见同步',['c:fire-sync','fire']],['同步',['fire','c:fire-sync','m:sync']],
    ['沿路带回一支箭',['c:arrow-turn','m:city','t:arrow']],
    ['平行移动　双曲',['m:city','c:arrow-turn','t:arrow']],['角亏 挑战',['c:arrow-turn']],
    ['双曲城市',['m:city','c:arrow-turn','t:arrow']],['双曲 展馆 平行移动',['m:city']],
    ['九格 工具',['t:witness']],['四维 展馆',['m:cube']],['３Ｄ 漫游',['m:forest','m:maze','m:city','m:loop']],
    ['图论 网络',['network-bridge','m:post','c:network-cut']],['同图异规',['eca','t:atlas']],['\\.*[',[]],
    ['<img src=x>',[]],['双曲 鱼群',[]]
  ])assert.deepEqual(ids(query),expected,query);
  assert.deepEqual(all,before);
});
