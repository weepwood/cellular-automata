'use strict';
// Let the same media query used by the toolbar settle after viewport changes.
module.exports=(page,method='click')=>async id=>{
  if(id.startsWith('lab-go-')||id==='lab-list'||id==='lab-home'){
    await page.waitForFunction(()=>document.getElementById('lab-nav').hasAttribute('popover')===
      matchMedia('(min-width:980px) and (min-height:615px)').matches);
    if(!await page.locator('#lab-nav').isVisible())await page[method]('#pick-study');
  }
  await page[method]('#'+id);
};
