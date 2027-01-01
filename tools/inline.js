'use strict';

// 三个入口共用标准资源标签。未识别的外链必须中止打包，避免残缺的离线文件。
module.exports=function inline(html,read){
  for(const [tag,re] of [
    ['style',/<link rel="stylesheet" href="(styles\/[\w./-]+\.css)">/g],
    ['script',/<script src="(src\/[\w./-]+\.js)"><\/script>/g]
  ]){
    html=html.replace(re,(_,file)=>{
      const body=read(file);
      if(body.toLowerCase().includes('</'+tag))throw Error(file+' 含有内联结束标记');
      return '<'+tag+'>\n'+body+'\n</'+tag+'>';
    });
  }
  if(/<script\b[^>]*\bsrc\s*=|<link\b[^>]*\bstylesheet\b/i.test(html))throw Error('存在未打包资源');
  return html;
};
