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

test('单文件实际内联脚本可依次加载，挑战与嵌入博物馆可用，重复输出拒绝覆盖',t=>{
  const {site,out,read}=fixture(t);
  assert.equal(standalone(site,out),commit);
  assert.throws(()=>standalone(site,out),{code:'EEXIST'});
  const main=fs.readFileSync(out,'utf8');
  function load(html,source){
    assert.doesNotMatch(html,/<script\b[^>]*\bsrc\s*=|<link\b[^>]*stylesheet/i);
    const box=vm.createContext({window:{addEventListener(){}},document:{getElementById(){},querySelector(){}}});
    const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    const count=[...read(source).matchAll(/<script src=/g)].length;
    assert.equal(scripts.length,count+Number(source==='index.html'));
    for(const [,code] of scripts){
      const script=new vm.Script(code);
      // 展馆最后的 Visit 在浏览器中绑定页面，纯模型在这里直接运行。
      if(source==='mathverse.html'&&code===scripts.at(-1)[1])continue;
      script.runInContext(box);
    }
    return box.window;
  }
  const lab=load(main,'index.html');
  assert.equal(lab.CA.models.size,15);
  assert.equal(lab.CA.Challenge.cards.length,6);
  assert.equal(lab.CA.Challenge.create('eca-witness','later').evaluate().answer,2);
  assert.doesNotMatch(lab.embeddedMuseum,/mathverse-plan\.html/);
  const museum=load(lab.embeddedMuseum,'mathverse.html');
  assert.equal(museum.MV.halls.length,12);
  assert.equal(typeof museum.MV.Artwork.read,'function');
  assert.equal(typeof museum.MV.bindJourney,'function');
});

test('错误资源、内联结束标记和不同提交的嵌入页不能生成看似完整的单文件',t=>{
  const {site,out,read}=fixture(t);
  assert.throws(()=>inline('<script defer src="extra.js"></script>'),/未打包/);
  assert.throws(()=>inline('<link href="extra.css" rel="stylesheet">'),/未打包/);
  assert.throws(()=>inline('<script src="src/code.js"></script>',()=>'</ScRiPt>'),/结束标记/);
  const page='mathverse.html';
  fs.writeFileSync(path.join(site,page),read(page).replace(commit,'b'.repeat(40)));
  assert.throws(()=>standalone(site,out),/构建标识/);
  assert.equal(fs.existsSync(out),false);
});

test('源码版本、发布说明、手册与本地文档链接同步',()=>{
  const source=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const version=JSON.parse(source('package.json')).version;
  const lock=JSON.parse(source('package-lock.json'));
  assert.equal(lock.version,version);
  assert.equal(lock.packages[''].version,version);
  assert.ok(source('index.html').includes('v'+version+'</title>'));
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
  for(const url of urls.filter(u=>u.startsWith('https://')))assert.ok(result.includes('href="'+url+'"'));
});
