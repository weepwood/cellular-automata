/** 主页面与内嵌展馆各自处理本页键盘事件。组合输入、浏览器快捷键和已消费的事件留给原控件。 */
(function(){
  'use strict';
  const composing=e=>e.isComposing||e.keyCode===229;
  const blocked=e=>e.defaultPrevented||composing(e)||e.altKey||e.ctrlKey||e.metaKey;
  const editing=el=>el?.isContentEditable||['INPUT','SELECT','TEXTAREA'].includes(el?.tagName)||
    el?.matches?.('input,select,textarea');
  window.OCKeys={blocked,editing};
})();
