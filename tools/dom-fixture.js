'use strict';
// 与 DOM 冒烟及启动测量共用。Canvas 只记录绘图调用，布局和浏览器绘制需另测。
const assert=require('node:assert/strict'),vm=require('node:vm');
module.exports=function fixture(html){
  const noop = () => {};
  const gradient=()=>({addColorStop:noop});
  const ctx = {fillRect:noop,strokeRect:noop,clearRect:noop,beginPath:noop,closePath:noop,moveTo:noop,lineTo:noop,
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:noop,bezierCurveTo:noop,clip:noop,
    createPattern:()=>({setTransform:noop}),rect:noop,roundRect:noop,
    createLinearGradient:gradient,createRadialGradient:gradient,rotate:noop,drawImage:noop,ellipse:noop,quadraticCurveTo:noop,
    arc:noop,stroke:noop,fill:noop,save:noop,restore:noop,translate:noop,scale:noop,setLineDash:noop,fillText:noop,setTransform:noop};
  class Element {
    constructor() {
      this.children = [];
      this.value = '';
      this.dataset = {};
      this.style = {setProperty:noop};
      this.classList = {toggle:noop,add:noop};
    }
    append(...items) { this.children.push(...items); }
    prepend(...items) { this.children.unshift(...items); }
    get lastChild() { return this.children.at(-1); }
    remove() {}
    click() { if(!this.disabled)this.onclick?.(); }
    add(item) { this.append(item); }
    addEventListener() {}
    get firstElementChild() { return this.children[0]; }
    get valueAsNumber() { return Number(this.value); }
    getAttribute(key) { return this[key]; }
    hasAttribute(key) { return Object.hasOwn(this,key); }
    querySelector(name) { return name==='small' ? this.firstElementChild : null; }
    showModal() { this.open=true; }
    close() { this.open=false; }
    replaceChildren(...items) { this.children = items; }
    setAttribute(key, value) { this[key] = value; }
    removeAttribute(key) { delete this[key]; }
    getContext() { return ctx; }
    getBoundingClientRect() { return {left:0, top:0, width:800, height:500}; }
    setPointerCapture() {}
    focus() { box.document.activeElement=this; }
    scrollIntoView() {}
  }
  const elements = new Map();
  for (const [,id] of html.matchAll(/\bid="([^"]+)"/g)) {
    assert.ok(!elements.has(id), 'duplicate id ' + id);
    elements.set(id, new Element());
  }
  const $ = id => {
    assert.ok(elements.has(id), 'missing #' + id);
    return elements.get(id);
  };
  $('speed').value = '12';
  const handlers = {};
  const visibilityHandlers=[],pageHideHandlers=[];
  let rafSeq=0;
  const rafs=new Map();
  const runFrames=ts=>{const batch=[...rafs.values()];rafs.clear();for(const cb of batch)cb(ts);};
  let boardReads=0;
  const localFiles=new Map([['ca_lab_v1:sample',JSON.stringify({name:'测试棋盘',current:{generation:12}})]]);
  const box = vm.createContext({
    performance:{now:()=>0},
    document: {body:new Element(),getElementById:$, createElement:()=>new Element(),
      addEventListener(type,fn){if(type==='visibilitychange')visibilityHandlers.push(fn);}},
    window: {devicePixelRatio:2, matchMedia:()=>({matches:false,addEventListener:noop}),
      addEventListener:(name,fn)=>{handlers[name]=fn;if(name==='pagehide')pageHideHandlers.push(fn);}},
    Option: class { constructor(text, value) { this.text=text; this.value=value; } },
    Path2D: class { moveTo(){} lineTo(){} arc(){} closePath(){} },
    DOMMatrix: class { translate(){return this;} scale(){return this;} },
    ResizeObserver: class { observe() {} },
    localStorage: {
      get length(){return localFiles.size;},
      key:i=>[...localFiles.keys()][i],
      setItem:(key,value)=>localFiles.set(key,value),
      removeItem:key=>localFiles.delete(key),
      getItem:key=>{if(key.startsWith('ca_lab_v1:'))boardReads++;return localFiles.get(key)??null;}
    },
    requestAnimationFrame: cb => {const id=++rafSeq;rafs.set(id,cb);return id;},
    cancelAnimationFrame: id=>rafs.delete(id),
  });
  return {noop,ctx,Element,elements,$,handlers,visibilityHandlers,pageHideHandlers,runFrames,
    boardReads:()=>boardReads,localFiles,box};
};

// 启动测量和路线上下文共用完整首页的最小父子关系。
module.exports.explore=function explore(html){
  const scene=module.exports(html),{box,Element,$}=scene;
  const dialog=$('explore'),scroll=new Element(),feature=new Element();
  dialog.querySelector=name=>name==='.portal-scroll'?scroll:feature;
  dialog.querySelectorAll=()=>[];
  $('ribbon').parentElement=feature;
  $('lab-name').parentElement=new Element();
  $('pick-study').append(new Element());
  box.document.getElementById=id=>id.startsWith('lab-go-')?$('lab-nav').children.find(b=>b.id===id):$(id);
  box.document.createElementNS=()=>new Element();
  box.location=box.window.location={hash:'',protocol:'file:'};
  box.matchMedia=box.window.matchMedia=query=>({matches:/min-width:\s*980px/.test(query),addEventListener(){}});
  // 不触发异步相交或动画。首屏指标到同步创建目录为止，不包括延迟加载的封面。
  box.IntersectionObserver=class {observe(){} disconnect(){}};
  return {...scene,scroll};
};

// 直达实验或挑战卡，保留多组画布监听器。事件坐标、CSS 尺寸和 2 倍像素画布分别模拟。
module.exports.labStart=function(html,scripts){
  return function start(hash,narrow=false){
    const page=module.exports.explore(html),{box,$,handlers,Element}=page;
    box.location.hash=hash;
    box.window.innerWidth=narrow?390:1440;
    box.window.innerHeight=844;
    box.matchMedia=box.window.matchMedia=q=>({matches:q.includes('prefers-reduced-motion')||
      (q.includes('max-width: 540')&&narrow)||(q.includes('min-width: 980')&&!narrow),addEventListener(){}});
    const body=new Element();
    $('challenge-window').querySelector=()=>body;
    for(const key of ['a','b']){
      $('lab-side-'+key).append(new Element());
      const canvas=$('lab-canvas-'+key),listeners={};
      Object.assign(canvas,{clientWidth:key==='a'?480:440,clientHeight:300});
      canvas.addEventListener=(type,fn)=>(listeners[type]??=[]).push(fn);
      canvas.send=(type,data={})=>{
        const event={button:0,pointerId:1,target:canvas,preventDefault(){this.defaultPrevented=true;},...data};
        for(const fn of listeners[type]||[])fn(event);
        if(type==='keydown')handlers.keydown(event);
        return event.defaultPrevented;
      };
    }
    for(const script of scripts)script.runInContext(box);
    handlers.DOMContentLoaded();
    return {...page,app:box.window.app};
  };
};
