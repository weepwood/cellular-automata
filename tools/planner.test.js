'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const os=require('node:os');
const build=require('./build');

function page(read,search=''){
  const nodes=new Map();
  let download;
  class Element {
    constructor(tag){this.tag=tag;this.children=[];this.classList={toggle(){},add(){}};this.value='';}
    append(...children){this.children.push(...children);}
    prepend(child){this.children.unshift(child);}
    replaceChildren(){this.children=[];}
    setAttribute(key,value){this[key]=String(value);}
    getAttribute(key){return this[key];}
    removeAttribute(key){delete this[key];}
    set id(id){nodes.set('#'+id,this);}
    getContext(){return {drawImage(){}};}
    style={setProperty(){}};
    get valueAsNumber(){return Number(this.value);}
    get lastChild(){return this.children.at(-1);}
    get selectedOptions(){return [{textContent:this.value==='6'?'自选路线':'预设路线'}];}
    querySelector(key){
      for(const child of this.children){
        if(child.tag===key||'.'+child.className===key)return child;
        const found=child.querySelector?.(key);
        if(found)return found;
      }
    }
    focus(){}
    close(){}
    click(){if(!this.disabled)this.onclick?.();}
    addEventListener(){}
  }
  const $=key=>{
    if(!nodes.has(key))nodes.set(key,new Element(key));
    return nodes.get(key);
  };
  $('#next').append(new Element('span'),new Element('strong'));
  $('#trace').append(new Element('span'));
  const document={
    body:$('body'),getElementById:id=>id&&$('#'+id),querySelector:key=>{
      const match=/^(#room\d+) canvas$/.exec(key);
      return match?$(match[1]).querySelector('canvas'):$(key);
    },querySelectorAll:()=>[],createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),addEventListener(){}
  };
  const box=vm.createContext({
    window:{scrollTo(){},addEventListener(){}},document,location:{hash:'',search},URLSearchParams,Blob,
    URL:{createObjectURL:blob=>{download=blob;return 'blob:plan';}},
    matchMedia:()=>({matches:true}),ResizeObserver:class {observe(){}},
    performance:{now:()=>0},devicePixelRatio:1,requestAnimationFrame(){},setTimeout(){}
  });
  const load=file=>vm.runInContext(read(file),box,{filename:file});
  return {$,box,load,download:()=>download.text()};
}

for(const built of [false,true])test((built?'构建目录':'源码')+' · 工作台预设、重排、空状态与单站导出，经真实展馆入口重读路线',async t=>{
  let root=path.join(__dirname,'..');
  if(built){
    root=fs.mkdtempSync(path.join(os.tmpdir(),'oc-route-'));
    t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
    build(root,'a'.repeat(40));
  }
  const read=file=>fs.readFileSync(path.join(root,file),'utf8');
  const {$,box,load,download}=page(read);
  $('nav a:last-child').href='mathverse.html';
  $('#make-task').href=read('mathverse-plan.html').match(/id="make-task" href="([^"]+)"/)[1];
  $('#feedback').textContent='改动保留在当前页面';
  for(const [,file] of read('mathverse-plan.html').matchAll(/<script src="([^"]+)"/g)){
    if(file.endsWith('/Planner.js'))box.window.MV.cover=()=>{};
    load(file);
  }
  const route=()=>new URL($('#visit').href,'file:///offline/').searchParams.get('route');
  for(let i=0;i<6;i++){
    $('select').onchange({target:{value:i}});
    assert.equal(box.window.MV.route(route()).length,$('#sequence').children.length);
  }
  $('select').onchange({target:{value:3}});
  $('#sequence').children[1].children.find(b=>b['aria-label']==='上移共振剧场').click();
  assert.equal(route(),'sync,waves,post');
  assert.equal($('#make-task').href,'index.html#tasks/route/sync,waves,post');
  for(const n of [10,11,12])$('#room'+n).querySelector('button').click();
  assert.equal($('#visit').href,undefined);
  assert.equal($('#make-task').href,undefined);
  assert.equal($('#export').disabled,true);
  assert.match($('#sequence').children[0].textContent,/路线为空/);
  $('#room1').querySelector('button').click();
  assert.equal($('#export').disabled,false);
  assert.equal($('#visit').href,'mathverse.html?route=forest#forest');
  assert.equal($('#make-task').href,'index.html#tasks/route/forest');
  $('#notes').value='观察分枝';
  $('#export').click();
  const markdown=await download();
  assert.ok(markdown.includes('('+$('#visit').href+')'));
  assert.match(markdown,/自选路线[\s\S]*分形森林[\s\S]*观察分枝/);
  assert.match($('#feedback').textContent,/已生成/);
  $('#notes').oninput();
  assert.doesNotMatch($('#feedback').textContent,/已生成/);

  for(const [keys,name,only] of [[route(),'分形森林',true],['sync,waves,post','共振剧场',false]]){
    const visit=page(read,'?route='+keys);
    for(const [,file] of read('mathverse.html').matchAll(/<script src="([^"]+)"/g))visit.load(file);
    assert.equal(visit.$('h1').textContent,name);
    assert.equal(visit.$('#next').disabled,only);
    assert.equal(visit.$('#previous').disabled,only);
    visit.$('#next').click();
    assert.equal(visit.$('h1').textContent,only?name:'干涉海');
    visit.$('#previous').click();
    assert.equal(visit.$('h1').textContent,name);
  }
});
