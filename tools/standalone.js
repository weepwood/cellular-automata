'use strict';
// 用已构建的站点制作无需服务器的单文件，保留探索首页和 #grid 棋盘入口。
const fs=require('node:fs');
const path=require('node:path');
const inline=require('./inline');
const packMuseum=require('./mathverse');

function standalone(root,output){
  const read=file=>fs.readFileSync(path.join(root,file),'utf8');
  const {commit}=JSON.parse(read('version.json'));
  const check=html=>{
    if(!/^[0-9a-f]{40}$/i.test(commit)||!html.includes('name="build-commit" content="'+commit+'"'))
      throw Error('构建标识不一致');
  };
  let html=read('index.html');
  check(html);
  html=inline(html,read);
  const museum=packMuseum('index.html',false,root).replace(/<a id="planner".*?<\/a>/,'');
  check(museum);
  if(museum.includes('mathverse-plan.html'))throw Error('单文件不能依赖外部策展页');
  // 转义嵌套文档，直到打开博物馆才由 iframe 解析。
  const encoded=JSON.stringify(museum).replace(/</g,'\\u003c');
  html=html.replace('</head>',()=>'<script>window.embeddedMuseum='+encoded+'</script></head>');
  fs.writeFileSync(output,html,{flag:'wx'});
  return commit;
}

if(require.main===module){
  const root=path.resolve(process.argv[2]||'dist'),output=process.argv[3];
  if(!output)throw Error('用法 node tools/standalone.js dist 输出文件.html');
  console.log(output,standalone(root,output));
}
module.exports=standalone;
