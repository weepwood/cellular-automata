'use strict';
// 用已构建的站点制作无需服务器的单文件，保留探索首页和 #grid 棋盘入口。
const fs=require('node:fs');
const path=require('node:path');
const inline=require('./inline');
const packMuseum=require('./mathverse');
const literal=value=>JSON.stringify(value).replace(/</g,'\\u003c');

function standalone(root,output){
  const read=file=>fs.readFileSync(path.join(root,file),'utf8');
  const {commit}=JSON.parse(read('version.json'));
  const check=html=>{
    if(!/^[0-9a-f]{40}$/i.test(commit)||!html.includes('name="build-commit" content="'+commit+'"'))
      throw Error('构建标识不一致');
  };
  let html=read('index.html');
  check(html);
  const museum=packMuseum('index.html',false,root).replace(/<a id="planner".*?<\/a>/,'');
  check(museum);
  if(museum.includes('mathverse-plan.html'))throw Error('单文件不能依赖外部策展页');

  // 内联脚本没有 defer 语义。还原到页面末尾，确保对话框等节点已经存在。
  const deferred=/<script src="(src\/[\w./-]+\.js)" defer><\/script>/;
  const template=/<template id="museum-covers"><script src="(src\/[\w./-]+\.js)"><\/script><\/template>/;
  const main=html.match(deferred)?.[1],coverFile=html.match(template)?.[1];
  if(main&&coverFile){
    // 单文件中封面与展馆共用一份代码。只有看到封面时才在父页面执行。
    const covers=read(coverFile),parts=museum.split(covers);
    if(parts.length!==2)throw Error('嵌入页缺少唯一的共享封面脚本');
    const setup='window.embeddedCovers='+literal(covers)+';window.embeddedMuseum='+
      literal(parts[0])+'+window.embeddedCovers+'+literal(parts[1]);
    html=html.replace(deferred,'').replace(template,()=>
      '<script>'+setup+'</script>\n<script src="'+main+'"></script>');
  }else{
    if(main||coverFile||html.includes('id="museum-covers"'))throw Error('封面与入口脚本不完整');
    // 兼容旧版未合并的构建目录
    html=html.replace('</head>',()=>'<script>window.embeddedMuseum='+literal(museum)+'</script></head>');
  }
  html=inline(html,read);
  fs.writeFileSync(output,html,{flag:'wx'});
  return commit;
}
if(require.main===module){
  const root=path.resolve(process.argv[2]||'dist'),output=process.argv[3];
  if(!output)throw Error('用法 node tools/standalone.js dist 输出文件.html');
  console.log(output,standalone(root,output));
}
module.exports=standalone;
