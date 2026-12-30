'use strict';
// Standalone desktop prototype. Keep the main lab as a sibling to preserve its file origin.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');

function pack(lab='index.html',planner=false,source=root){
  const read=file=>fs.readFileSync(path.join(source,file),'utf8');
  if(!/^[\p{L}\p{N}·_. -]+\.html$/u.test(lab))throw Error('请提供实验台的 HTML 文件名');
  let html=read(planner?'mathverse-plan.html':'mathverse.html');
  for(const [tag,re] of [
    ['style',/<link rel="stylesheet" href="(styles\/[\w./-]+\.css)">/g],
    ['script',/<script src="(src\/[\w./-]+\.js)"><\/script>/g]
  ]){
    html=html.replace(re,(_,file)=>{
      const body=read(file);
      if(body.toLowerCase().includes('</'+tag))throw Error(file+' 含有结束标记');
      return '<'+tag+'>\n'+body+'\n</'+tag+'>';
    });
  }
  if(/<script src=|rel="stylesheet"/.test(html))throw Error('存在未打包的依赖');
  if(planner){
    const {execFileSync}=require('node:child_process');
    const doc=execFileSync('pandoc',['--from','gfm','--to','html5','--section-divs','docs/Mathverse.md'],
      {cwd:root,encoding:'utf8'}).replaceAll('../mathverse.html#',lab+'#');
    return html.replace(/<article>[\s\S]*?<\/article>/,()=>'<article>'+doc+'</article>')
      .replace('href="mathverse.html"',()=>'href="'+lab+'"');
  }
  return html.replace('href="index.html#grid"',()=> 'href="'+lab+'#grid"');
}
if(require.main===module){
  const [, ,out,lab,planner]=process.argv;
  if(!out)throw Error('用法 node tools/mathverse.js 输出文件.html [同目录实验台.html] [策展工作台.html]');
  if(planner&&path.dirname(path.resolve(planner))!==path.dirname(path.resolve(out)))throw Error('两个输出文件需在同一目录');
  if(planner&&path.resolve(planner)===path.resolve(out))throw Error('两个输出文件不能同名');
  const page=pack(lab);
  const companion=planner&&pack(path.basename(out),true);
  if(planner&&fs.existsSync(planner))throw Error('策展工作台输出已存在');
  fs.writeFileSync(out,page,{flag:'wx'});
  if(planner)fs.writeFileSync(planner,companion,{flag:'wx'});
}
module.exports=pack;
