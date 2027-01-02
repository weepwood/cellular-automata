'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const vm=require('node:vm');
const build=require('./build');
const standalone=require('./standalone');
const inline=require('./inline');
const {inspect,measure}=require('./startup');

const commit='a'.repeat(40);
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'oc-release-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const site=path.join(dir,'站点'),out=path.join(dir,'离线实验台.html');
  build(site,commit);
  return {site,out,read:file=>fs.readFileSync(path.join(site,file),'utf8')};
}

test('三页及所有相对依赖均随站点打包，提交号一致，手册与源码一致，不混入其他目录',t=>{
  const {site,read}=fixture(t);
  assert.throws(()=>build(site,commit),/空的输出目录/);
  assert.deepEqual(JSON.parse(read('version.json')),{commit});
  const files=new Set(['version.json']);
  for(const page of ['index.html','mathverse.html','mathverse-plan.html']){
    const html=read(page);
    files.add(page);
    assert.match(html,new RegExp('name="build-commit" content="'+commit+'"'));
    for(const [,url] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)){
      const file=url.split(/[?#]/)[0];
      if(!file)continue;
      assert.ok(/^(?:src\/|styles\/|docs\/|[\w-]+\.html$)/.test(file),url);
      assert.ok(fs.statSync(path.join(site,file)).isFile(),url);
      files.add(file);
    }
  }
  assert.equal(read('docs/Mathverse.md'),fs.readFileSync(path.join(__dirname,'../docs/Mathverse.md'),'utf8'));
  const actual=fs.readdirSync(site,{recursive:true}).filter(f=>fs.statSync(path.join(site,f)).isFile());
  assert.deepEqual(actual.map(f=>f.split(path.sep).join('/')).sort(),[...files].sort());
});

test('核算层与展馆原有的悬浮读数使用不同样式，折叠按钮关联各自的明细',t=>{
  const {read}=fixture(t);
  for(const [page,key] of [['index','lab'],['mathverse','arrow']]){
    const html=read(page+'.html'),css=read('styles/'+page+'.css');
    assert.ok(html.includes('id="'+key+'-readout" class="readout-panel"'));
    assert.ok(html.includes('aria-expanded="false" aria-controls="'+key+'-readout-body"'));
    assert.ok(html.includes('id="'+key+'-readout-body" class="readout-body" hidden'));
    assert.match(css,/\.readout-panel\s*\{/);
    if(key==='arrow'){
      // 展馆的 .readout 绝对定位且忽略指针事件，不能同时用在对话框内。
      assert.match(html,/<main>[\s\S]*class="readout"[\s\S]*<\/main>/);
      assert.doesNotMatch(html.split('id="arrow-window"')[1],/class="[^"]*\breadout(?=\s|")/);
    }
  }
});

test('主入口只引用一份样式和一份 defer 脚本，三页依赖与源码顺序相同，封面独立共享',t=>{
  const {site}=fixture(t);
  for(const page of ['index.html','mathverse.html','mathverse-plan.html']){
    const source=inspect(path.join(__dirname,'..',page));
    const built=inspect(path.join(site,page));
    const content=(items,join)=>items.map(item=>item.code).join(join);
    const js=items=>content(items,'\n;\n');
    assert.ok(js(source.boot)===js(built.boot),page+' 脚本不符');
    assert.ok(content(source.css,'\n')===content(built.css,'\n'),page+' 样式不符');
    assert.equal(built.css.length,1);
    if(page==='index.html'){
      assert.equal(source.stats.beforeExplore,0);
      assert.equal(built.stats.beforeExplore,0);
      assert.equal(built.stats.initialRequests,3);
      assert.equal(built.boot.length,1);
      assert.ok(built.boot[0].defer);
      assert.equal(built.covers.length,1);
      assert.equal(built.covers[0].src,'src/covers.js');
      assert.ok(js(source.covers)===js(built.covers));
      assert.ok(source.covers.length>0);
      assert.ok(built.stats.initialBytes<source.stats.initialBytes);
    }else{
      assert.deepEqual(built.boot.slice(0,2).map(s=>s.src),['src/foundation.js','src/covers.js']);
      assert.equal(built.boot.at(-1).src,source.boot.at(-1).src);
    }
  }
});

test('单文件实际内联脚本可依次加载，挑战与嵌入博物馆可用，重复输出拒绝覆盖',t=>{
  const {site,out,read}=fixture(t);
  assert.equal(standalone(site,out),commit);
  assert.throws(()=>standalone(site,out),{code:'EEXIST'});
  const main=fs.readFileSync(out,'utf8');
  function load(html,source){
    assert.doesNotMatch(html,/<script\b[^>]*\bsrc\s*=|<link\b[^>]*stylesheet/i);
    const box=vm.createContext({window:{addEventListener(){}},document:{getElementById(){},querySelector(){}}});
    const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    const {boot}=inspect(path.join(site,source));
    assert.equal(scripts.length,boot.length+Number(source==='index.html'));
    const inlined=scripts.slice(-boot.length);
    assert.ok(boot.every(({code},i)=>inlined[i][1]==='\n'+code+'\n'));
    for(const [,code] of scripts){
      const script=new vm.Script(code);
      // 展馆最后的 Visit 在浏览器中绑定页面，纯模型在这里直接运行。
      if(source==='mathverse.html'&&code===scripts.at(-1)[1])continue;
      script.runInContext(box);
    }
    return box.window;
  }
  const lab=load(main,'index.html');
  const {stats}=inspect(out);
  assert.equal(stats.beforeExplore,0);
  assert.equal(stats.initialRequests,1);
  assert.ok(lab.embeddedCovers===read('src/covers.js'));
  const encoded=JSON.stringify(lab.embeddedCovers).replace(/</g,'\\u003c');
  assert.equal(main.split(encoded).length,2,'单文件只保存一次封面代码');
  assert.equal(lab.embeddedMuseum.split(lab.embeddedCovers).length,2);
  assert.deepEqual(Object.keys(lab.MV.makers),[],'封面尚未执行');
  assert.equal(lab.CA.models.size,21);
  assert.equal(lab.CA.Challenge.cards.length,15);
  assert.equal(typeof lab.CA.lsystemPlot.paint,'function');
  assert.equal(lab.CA.Challenge.create('mobius-cut').evaluate().answer,1);
  assert.equal(lab.CA.Challenge.create('mobius-cut','turns').evaluate().answer,4);
  assert.equal(lab.CA.Challenge.followUp('mobius-cut').frame(120).linking,1);
  assert.equal(lab.CA.mobius.frame(1,'third','cut',120).value,2);
  assert.equal(lab.CA.network.analyze(lab.CA.network.preset(0)).value,0);
  assert.equal(lab.CA.Challenge.create('network-cut').evaluate().answer,2);
  assert.equal(lab.CA.Challenge.followUp('network-cut','default').evaluate().answer,0);
  assert.equal(lab.CA.primeSpiral.count(10000),1229);
  assert.equal(lab.CA.Challenge.create('prime-count').evaluate().answer,25);
  assert.match(lab.CA.Challenge.followUp('prime-count','euler').evaluate().explain,/1681/);
  const grammar=lab.CA.Challenge.create('l-system-count');
  assert.equal(grammar.evaluate().answer,256);
  assert.equal(lab.CA.Challenge.followUp('l-system-count','closed').evaluate().answer,105);
  const experiment=lab.CA.Study.read(grammar.recipe);
  experiment.study.seek(experiment.step);
  assert.equal(experiment.step,4);
  assert.ok(Math.abs(experiment.study.frames[1][4].distance-81)<1e-9);
  assert.equal(lab.CA.firstRoutes.list.length,3);
  assert.equal(typeof lab.CA.mountReadout,'function');
  assert.equal(typeof lab.CA.mountLabReadout,'function');
  assert.equal(typeof lab.MV.transport.contributions,'function');
  assert.deepEqual(Object.keys(lab.CA.readouts).sort(),['fire','lorenz','pendulum','sand','walk']);
  assert.ok(main.includes('id="lab-readout-toggle"'));
  assert.equal(typeof lab.CA.mountRoutes,'function');
  for(const {id} of lab.CA.firstRoutes.list){
    assert.ok(main.includes('href="#routes/'+id+'"'));
    assert.equal(lab.CA.firstRoutes.fromHash('#routes/'+id),id);
  }
  assert.equal(lab.CA.randomWalk.exact(1,4).home,6n);
  const walk=lab.CA.Challenge.create('walk-return');
  assert.equal(walk.evaluate().answer,2);
  const invitation=lab.CA.Challenge.serialize({cardId:'walk-return',variantKey:'home',senderGuess:6,followUp:true});
  const pair=lab.CA.Challenge.read(invitation);
  assert.equal(pair.followUp,true);
  assert.equal(lab.CA.Challenge.followUp(pair.cardId,pair.variantKey).evaluate().answer,2);
  assert.equal(lab.CA.Challenge.followUp('sand-loss').evaluate().answer,0);
  assert.equal(lab.CA.Challenge.followUp('arrow-turn').evaluate().answer,34);
  const restoredWalk=lab.CA.Study.read(walk.recipe);
  assert.equal(restoredWalk.step,4);
  restoredWalk.study.seek(4);
  assert.equal(restoredWalk.study.config.dimension,1);
  assert.equal(typeof lab.CA.walkPlot.draw,'function');
  const fire=lab.CA.Challenge.create('fire-sync','counter');
  assert.equal(fire.evaluate().answer,0);
  const restoredFire=lab.CA.Study.read(fire.recipe);
  restoredFire.study.seek(restoredFire.step);
  const beats=lab.CA.fireBeats.table(restoredFire.study,1);
  assert.equal(beats.events.length,121);
  assert.deepEqual(beats.events.at(-1),fire.frame(120));
  assert.equal(lab.CA.fireBeats.circle(beats.events[0]).length,2);
  assert.equal(new lab.CA.FirePlayer().ctx,null);
  assert.equal(lab.CA.Challenge.create('sand-loss').evaluate().answer,4757);
  const brain=lab.CA.Challenge.create('brain-wave');
  assert.equal(brain.evaluate().answer,28);
  const replay=lab.CA.Study.read(brain.recipe);
  replay.study.seek(replay.step);
  assert.deepEqual(replay.study.history.current[1].cells,brain.frame(8).cells);
  const source=new lab.CA.Study('eca');
  source.seek(9);
  const scan=new lab.CA.Scan(source);
  scan.start();
  while(scan.running)scan.step(Infinity);
  const restored=lab.CA.Scan.read(scan.export());
  assert.equal(restored.verify(),true);
  while(restored.running)restored.step(Infinity);
  assert.equal(restored.checks.length,15);
  assert.ok(restored.checks.every(c=>c.status==='match'));
  assert.equal(restored.export(),scan.export());
  assert.equal(lab.CA.Challenge.create('eca-witness','later').evaluate().answer,2);
  assert.doesNotMatch(lab.embeddedMuseum,/mathverse-plan\.html/);
  const museum=load(lab.embeddedMuseum,'mathverse.html');
  assert.equal(museum.MV.halls.length,12);
  assert.equal(typeof museum.CA.mountReadout,'function');
  assert.match(lab.embeddedMuseum,/id="arrow-readout-toggle"/);
  assert.equal(typeof museum.MV.arrowPanel,'function');
  assert.equal(typeof museum.MV.drawTransport,'function');
  assert.match(lab.embeddedMuseum,/id="arrow-launch"/);
  for(const variant of lab.CA.Challenge.cards[9].variants){
    const card=lab.CA.Challenge.create('arrow-turn',variant.key);
    const T=museum.MV.transport,path=T.make(T.preset(variant.key));
    assert.ok(T.contributions(path,path.at(1)).closureError<1e-10);
    assert.equal(path.at(1).angle,card.frame(card.horizon).angle);
    assert.equal(Math.round(T.degrees(path.turn)),card.evaluate().answer);
  }
  assert.ok(museum.MV.halls.every(h=>typeof museum.MV.makers[h.key]==='function'));
  assert.equal(typeof museum.MV.Artwork.read,'function');
  assert.equal(typeof museum.MV.bindJourney,'function');
});

test('错误资源、内联结束标记和不同提交的嵌入页不能生成看似完整的单文件',t=>{
  const {site,out,read}=fixture(t);
  assert.throws(()=>inline('<script defer src="extra.js"></script>'),/未打包/);
  assert.throws(()=>inline('<link href="extra.css" rel="stylesheet">'),/未打包/);
  assert.throws(()=>inline('<script src="src/code.js"></script>',()=>'</ScRiPt>'),/结束标记/);
  const index=read('index.html');
  fs.writeFileSync(path.join(site,'index.html'),index.replace(/<template[\s\S]*?<\/template>/,''));
  assert.throws(()=>standalone(site,out),/封面与入口脚本不完整/);
  fs.writeFileSync(path.join(site,'index.html'),index);
  const page='mathverse.html';
  fs.writeFileSync(path.join(site,page),read(page).replace(commit,'b'.repeat(40)));
  assert.throws(()=>standalone(site,out),/构建标识/);
  assert.equal(fs.existsSync(out),false);
});

test('目录与单文件均能采集目录初始化和连续搜索耗时',t=>{
  const {site,out}=fixture(t);
  standalone(site,out);
  for(const file of [site,out]){
    const result=measure(inspect(file),0,true);
    assert.ok(result.gallery>=result.total);
    assert.ok(result.openSearch>=0&&result.threeInputs>=0);
  }
});

test('源码版本、发布说明、手册与本地文档链接同步',()=>{
  const source=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const version=JSON.parse(source('package.json')).version;
  const lock=JSON.parse(source('package-lock.json'));
  assert.equal(lock.version,version);
  assert.equal(lock.packages[''].version,version);
  for(const page of ['index.html','mathverse.html','mathverse-plan.html'])
    assert.ok(source(page).includes('v'+version+'</title>'),page);
  for(const file of ['README.md','docs/Mathverse.md','docs/CHANGELOG.md','docs/roadmap.md','docs/polish-plan.md']){
    const doc=source(file);
    assert.ok(doc.includes('v'+version),file);
    for(const [,url] of doc.matchAll(/\]\(([^)]+)\)/g)){
      const target=url.split(/[?#]/)[0];
      if(!target||target.includes('://'))continue;
      assert.ok(fs.existsSync(path.resolve(__dirname,'..',path.dirname(file),target)),file+' → '+url);
    }
  }
});

test('第二阶段 13 项路线各有一个版本、验收状态和对应的变更记录',()=>{
  const read=name=>fs.readFileSync(path.join(__dirname,'../docs',name+'.md'),'utf8');
  const roadmap=read('roadmap'),changes=read('CHANGELOG');
  const section=roadmap.split('### 交付与版本对照')[1].split('### 广度')[0];
  const rows=section.split('\n').filter(line=>line.startsWith('| v')).map(line=>
    line.split('|').slice(1,-1).map(cell=>cell.trim()));
  const ids=['交 1','交 2','广 1','深 1','交 3','深 2','广 2','深 3','广 3','广 4','广 5','深 4','交 4'];
  assert.deepEqual(rows.map(row=>row[1]),ids);
  const versions=Array.from(changes.matchAll(/^## (v[\d.]+) ·/gm),m=>m[1]);
  assert.deepEqual(rows.map(row=>row[0]),versions.slice(versions.indexOf('v0.42.0'),versions.indexOf('v0.31.0')+1).reverse());
  for(const [version,id,entry,status] of rows){
    assert.ok(entry&&status,id);
    assert.ok(roadmap.split('\n').some(line=>line.startsWith('| '+id+' · ')&&line.includes(version)),id+' '+version);
  }
});

test('独立展馆的返回入口和带箭挑战都指向指定的实验台文件',()=>{
  const pack=require('./mathverse');
  const html=pack('主实验台.html');
  assert.match(html,/id="lab" href="主实验台\.html#grid"/);
  assert.match(html,/id="ls-launch" href="主实验台\.html#l-system"/);
  assert.match(html,/id="mb-launch" href="主实验台\.html#mobius"/);
  assert.match(html,/id="net-launch" href="主实验台\.html#network-bridge\/post"/);
  assert.match(html,/id="arrow-challenge" href="主实验台\.html#challenges\/arrow-turn"/);
  assert.doesNotMatch(html,/href="index\.html#/);
});

test('独立策展手册逐条改写站内链接，保留路线、片段与站外参考',()=>{
  const {manualLinks}=require('./mathverse');
  const doc=fs.readFileSync(path.join(__dirname,'../docs/Mathverse.md'),'utf8');
  const urls=[...doc.matchAll(/\]\(([^)]+)\)/g)].map(m=>m[1]);
  const html=urls.map(u=>'<a href="'+u+'">查看</a>').join('\n');
  const result=manualLinks(html,'十二馆.html','主实验台.html');
  assert.doesNotMatch(result,/href="\.\.\//);
  assert.ok(result.includes('href="十二馆.html?route=forest,maze,city,loop#forest"'));
  assert.equal((result.match(/href="十二馆.html#/g)||[]).length,urls.filter(u=>u.startsWith('../mathverse.html#')).length);
  assert.ok(result.includes('href="#route"'));
  assert.ok(result.includes('href="主实验台.html"'));
  assert.ok(result.includes('href="主实验台.html#search"'));
  assert.ok(result.includes('href="主实验台.html#mobius"'));
  for(const url of urls.filter(u=>u.startsWith('https://')))assert.ok(result.includes('href="'+url+'"'));
});

test('第三阶段的入口总账覆盖统一目录，并为每个实验、棋盘和展馆保留单独的打磨项',()=>{
  const root=path.join(__dirname,'..');
  const plan=fs.readFileSync(path.join(root,'docs/roadmap.md'),'utf8').split('## 第三阶段\n')[1];
  const polishing=plan.split('### B 逐项打磨')[1].split('### C 新主题候选')[0];
  const context=vm.createContext({window:{addEventListener(){}},document:{getElementById(){},querySelector(){}}});
  for(const script of inspect(root).boot)vm.runInContext(script.code,context);
  const {CA,MV}=context.window;
  const {all,gallery}=CA.catalog.entries(CA.models,MV,CA.Challenge.cards);
  const tools={'t:atlas':'eca/atlas','t:witness':'eca/witness','t:arrow':'mathverse/arrow','t:journey':'journey','q:editor':'tasks'};
  for(const {id,name} of all){
    const hash=tools[id]||id.replace(/^c:/,'challenges/').replace(/^m:/,'mathverse/').replace(/^q:/,'tasks/');
    const link='['+name+'](../index.html#'+hash+')';
    assert.ok(plan.includes(link),link);
    if(gallery.some(item=>item.id===id)){
      const rows=polishing.split('\n').filter(line=>line.startsWith('| '+link));
      assert.equal(rows.length,1,link);
      assert.ok(rows[0].split('|').slice(2,-1).every(value=>value.trim()),link);
    }
  }
});
