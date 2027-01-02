'use strict';
// Standalone desktop prototype. Keep the main lab as a sibling to preserve its file origin.
const fs=require('node:fs'),path=require('node:path');
const inline=require('./inline');
const root=path.resolve(__dirname,'..');

// 独立策展页与展馆放在同一目录，保留手册中的路线查询与馆名片段。
function manualLinks(doc,museum,workbench){
  return doc.replaceAll('href="../mathverse.html','href="'+museum)
    .replaceAll('href="../index.html"','href="'+workbench+'"')
    .replaceAll('href="../index.html#','href="'+workbench+'#')
    .replaceAll('href="../mathverse-plan.html"','href="#route"');
}

function pack(lab='index.html',planner=false,source=root,workbench='index.html'){
  const read=file=>fs.readFileSync(path.join(source,file),'utf8');
  if(![lab,workbench].every(name=>/^[\p{L}\p{N}·_. -]+\.html$/u.test(name)))throw Error('请提供实验台的 HTML 文件名');
  let html=read(planner?'mathverse-plan.html':'mathverse.html');
  html=inline(html,read);
  if(planner){
    const {execFileSync}=require('node:child_process');
    const doc=manualLinks(execFileSync('pandoc',['--from','gfm','--to','html5','--section-divs','docs/Mathverse.md'],
      {cwd:root,encoding:'utf8'}),lab,workbench);
    return html.replace('href="index.html#tasks"','href="'+workbench+'#tasks"')
      .replace(/<article>[\s\S]*?<\/article>/,()=>'<article>'+doc+'</article>')
      .replace('href="mathverse.html"',()=>'href="'+lab+'"');
  }
  return html.replaceAll('href="index.html#','href="'+lab+'#');
}
if(require.main===module){
  const [, ,out,lab,planner]=process.argv;
  if(!out)throw Error('用法 node tools/mathverse.js 输出文件.html [同目录实验台.html] [策展工作台.html]');
  if(planner&&path.dirname(path.resolve(planner))!==path.dirname(path.resolve(out)))throw Error('两个输出文件需在同一目录');
  if(planner&&path.resolve(planner)===path.resolve(out))throw Error('两个输出文件不能同名');
  const page=pack(lab);
  const companion=planner&&pack(path.basename(out),true,root,lab);
  if(planner&&fs.existsSync(planner))throw Error('策展工作台输出已存在');
  fs.writeFileSync(out,page,{flag:'wx'});
  if(planner)fs.writeFileSync(planner,companion,{flag:'wx'});
}
module.exports=pack;
module.exports.manualLinks=manualLinks;
