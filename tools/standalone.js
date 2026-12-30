'use strict';
// 用已构建的站点制作无需服务器的单文件，保持正式入口和 #grid 正常进入棋盘。
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(process.argv[2]||'dist');
const output=process.argv[3];
if(!output) throw Error('用法 node tools/standalone.js dist 输出文件.html');
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const {commit}=JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8'));
if(!html.includes('name="build-commit" content="'+commit+'"'))throw Error('构建标识不一致');
for(const [type,pattern] of [
  ['style',/<link rel="stylesheet" href="(styles\/[\w./-]+\.css)">/g],
  ['script',/<script src="(src\/[\w./-]+\.js)"><\/script>/g]
]) {
  html=html.replace(pattern,(_,file)=>{
    const code=fs.readFileSync(path.join(root,file),'utf8');
    if(code.toLowerCase().includes('</'+type))throw Error(file+' 含有内联结束标记');
    return '<'+type+'>\n'+code+'</'+type+'>';
  });
}
if(html.includes('<script src=')||html.includes('rel="stylesheet"'))throw Error('存在未打包资源');
// Escape the nested page as text. It is parsed only when the visitor opens the museum.
const museum=require('./mathverse')('index.html',false,root).replace(/<a id="planner".*?<\/a>/,'');
const encoded=JSON.stringify(museum).replace(/</g,'\\u003c');
html=html.replace('</head>',()=>'<script>window.embeddedMuseum='+encoded+'</script></head>');
fs.writeFileSync(output,html.replace('<body>','<body data-initial="lorenz">'),{flag:'wx'});
console.log(output,commit);
