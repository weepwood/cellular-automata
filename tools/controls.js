'use strict';
// 实验切换菜单在各视口均由同一个按钮展开。
module.exports=(page,method='click')=>async id=>{
  if(id.startsWith('lab-go-')||id==='lab-list'||id==='lab-home'){
    if(!await page.locator('#lab-nav').isVisible())await page[method]('#pick-study');
  }
  const target=page.locator('#'+id);
  const menu=await target.evaluate(el=>el.closest('.more-menu')?.id);
  if(menu&&!await page.locator('#'+menu).isVisible())await page[method]('#'+menu.replace('-menu','-more'));
  await page[method]('#'+id);
};
