'use strict';

// 源码仍逐个加载经典脚本。这里只处理发布目录，按 HTML 顺序合并，不改写模块内部。
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const scriptTag=/<script src="(src\/[\w./-]+\.js)"><\/script>/g;
const styleTag=/<link rel="stylesheet" href="(styles\/[\w./-]+\.css)">/g;
const coversTemplate=/<template id="museum-covers">([\s\S]*?)<\/template>/;
const scripts=html=>Array.from(html.matchAll(scriptTag),m=>m[1]);
const tag=file=>'<script src="'+file+'"></script>';

function build(target,sha){
  if(!/^[0-9a-f]{40}$/i.test(sha))throw Error('Invalid commit ID');
  if(fs.existsSync(target)&&fs.readdirSync(target).length)throw Error('请选择空的输出目录，避免混入上一版文件。');
  const outputs=new Map();
  function add(file,body){
    if(outputs.has(file)&&outputs.get(file)!==body)throw Error(file+' 的共享依赖顺序不一致');
    outputs.set(file,body);
    return file;
  }
  function bundle(file,files){
    if(!files.length)throw Error(file+' 的依赖为空');
    const css=file.endsWith('.css');
    const contents=files.map(name=>{
      const code=read(name);
      if(css&&/@import\b|url\s*\(/i.test(code))throw Error(name+' 含有需要单独处理的资源引用');
      return code;
    });
    return add(file,contents.join(css?'\n':'\n;\n'));
  }

  const entry=read('index.html');
  const template=entry.match(coversTemplate)?.[1]||'';
  if(template.replace(scriptTag,'').trim())throw Error('展馆封面清单含有未识别的资源标签');
  const covers=scripts(template);
  const coverFile=bundle('src/covers.js',covers);
  for(const name of ['index','mathverse','mathverse-plan']){
    const page=name+'.html';
    const html=read(page).replace(coversTemplate,'');
    const styles=Array.from(html.matchAll(styleTag),m=>m[1]);
    const css=bundle('styles/'+name+'.css',styles);
    const files=scripts(html);
    let head='',tail='';
    if(name==='index'){
      const main=bundle('src/index.js',files);
      head='<script src="'+main+'" defer></script>';
      tail='<template id="museum-covers">'+tag(coverFile)+'</template>';
    }else{
      const first=files.indexOf(covers[0]);
      if(first<0||!covers.every((file,i)=>files[first+i]===file))throw Error(page+' 与主入口封面依赖不一致');
      // 展馆和策展共用基础、场景两个包。最后一个入口保留独立的 DOM 绑定。
      const base=bundle('src/foundation.js',files.slice(0,first));
      const extra=files.slice(first+covers.length,-1);
      tail=tag(base)+tag(coverFile);
      if(extra.length)tail+=tag(bundle('src/'+name+'.js',extra));
      const last=files.at(-1);
      tail+=tag(add(last,read(last)));
    }
    const stripped=html.replace(scriptTag,'').replace(styleTag,'');
    if(/<script\b|<link\b[^>]*stylesheet/i.test(stripped))throw Error(page+' 含有未识别的资源标签');
    const built=stripped.replace('<head>','<head>\n  <meta name="build-commit" content="'+sha+'">')
      .replace('</head>','  <link rel="stylesheet" href="'+css+'">\n  '+head+'\n</head>')
      .replace('</body>',tail+'\n</body>');
    for(const [,file] of built.matchAll(/href="(docs\/[\w./-]+)"/g))add(file,read(file));
    add(page,built);
  }
  add('version.json',JSON.stringify({commit:sha})+'\n');
  for(const [file,body] of outputs){
    const dest=path.join(target,file);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,body,{flag:'wx'});
  }
}

if(require.main===module){
  const target=path.resolve(process.argv[2]||path.join(root,'dist'));
  const sha=process.env.COMMIT_REF||process.env.GITHUB_SHA||
    execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  build(target,sha);
  console.log('Static preview:',target,sha);
}
module.exports=build;
