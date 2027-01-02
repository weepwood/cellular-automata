(function(){
 'use strict';
const halls=window.MV.halls.map((h,i)=>({...h,num:i+1}));
const exhibit=document.querySelector('nav a:last-child').getAttribute('href');
const $=s=>document.querySelector(s), presets=[[8,9,2,7,10,12],[6,5,7,3,4],[1,2,8,11],[10,11,12],halls.map(h=>h.num),[1,3,4,7]];
const task=$('#make-task'),workbench=task.getAttribute('href');
let chosen=presets[0].slice();
function el(tag,text,parent){
 const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;
}
function link(parent,h,text){
 const a=el('a',text,parent);a.href=exhibit+'#'+h.key;a.target='_blank';a.rel='noopener';return a;
}
for(const h of halls){
 const room=el('div','',$('.list'));room.className='room';room.id='room'+h.num;
 const photo=link(room,h,'');const img=el('canvas','',photo);
 img.width=480;img.height=270;
 window.MV.cover(img,h);
 photo.setAttribute('aria-label','试玩'+h.name);
 const walk=window.MV.worlds.includes(h.key);
 el('small',String(h.num).padStart(2,'0')+(walk?' · 3D 漫游':''),photo);
 const row=el('div','',room);link(row,h,h.name);
 const b=el('button','',row);b.onclick=()=>{const i=chosen.indexOf(h.num);if(i<0)chosen.push(h.num);else chosen.splice(i,1);custom();};
 el('p',h.question,room);
 const station=el('span','',room);station.className='station';
 if(walk){
  const card=link($('#highlights'),h,'');
  const preview=el('canvas','',card);
  preview.width=img.width;preview.height=img.height;
  preview.getContext('2d').drawImage(img,0,0);
  el('span',h.name,card);
 }
}
function custom(){ $('select').value='6';render(); }
const reminder=$('#feedback').textContent;
function changed(){ $('#feedback').textContent=reminder; }
$('#notes').oninput=changed;
function render(){
 changed();
 $('.counter').textContent=chosen.length+' / 12';
 for(const h of halls){
  const selected=chosen.includes(h.num),room=$('#room'+h.num),b=room.querySelector('button');
  const station=room.querySelector('.station');
  station.hidden=!selected;station.textContent=selected?'第 '+(chosen.indexOf(h.num)+1)+' 站':'';
  room.classList.toggle('in',selected);b.textContent=selected?'移出':'加入';b.setAttribute('aria-label',b.textContent+h.name);
 }
 const list=$('#sequence');list.replaceChildren();
 chosen.forEach((n,i)=>{
  const h=halls[n-1],row=el('div','',list);row.className='entry';
  el('span',String(i+1).padStart(2,'0'),row);
  const thumbnail=el('canvas','',row);
  thumbnail.width=96;thumbnail.height=60;thumbnail.setAttribute('aria-hidden','true');
  thumbnail.getContext('2d').drawImage($('#room'+n+' canvas'),0,0,96,60);
  link(row,h,h.name);
  for(const [symbol,name,d] of [['↑','上移',-1],['↓','下移',1],['×','移出',0]]){
   const b=el('button',symbol,row);b.setAttribute('aria-label',name+h.name);
   b.disabled=i+d<0||i+d>=chosen.length;
   b.onclick=()=>{
    chosen.splice(i,1);if(d)chosen.splice(i+d,0,n);custom();
    const next=list.children[Math.min(i+d,chosen.length-1)];
    if(next)next.querySelector('a').focus();else $('select').focus();
   };
  }
 });
 if(!chosen.length)el('p','路线为空，请在展馆卡片上点「加入」。',list);
 const url=chosen.map(n=>halls[n-1].key);
 $('#visit').setAttribute('aria-disabled',!chosen.length);$('#export').disabled=!chosen.length;
 if(chosen.length)$('#visit').href=exhibit+'?route='+url.join(',')+'#'+url[0];else $('#visit').removeAttribute('href');
 task.setAttribute('aria-disabled',!chosen.length);
 if(chosen.length)task.href=workbench+'/route/'+url.join(',');else task.removeAttribute('href');
}
$('select').onchange=e=>{chosen=presets[e.target.value].slice();render()};
$('#export').onclick=()=>{
 const items=chosen.map((n,i)=>{const h=halls[n-1];return '## '+(i+1)+'　'+h.name+'\n\n'+[h.question,h.hint,h.try].join('\n\n')});
 const doc=['# Mathverse · '+$('select').selectedOptions[0].textContent,'[按路线参观]('+$('#visit').getAttribute('href')+')',...items,'## 策展笔记',$('#notes').value.trim()].join('\n\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([doc],{type:'text/markdown;charset=utf-8'}));a.download='Mathverse-我的策展方案.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
 $('#feedback').textContent='已生成路线与笔记。把导出的文件与 '+exhibit+' 放在同一目录即可回访。';
};
document.querySelectorAll('article a').forEach(a=>{
 if(a.getAttribute('href')?.startsWith('#'))return;
 a.target='_blank';a.rel='noopener';
});
document.querySelectorAll('article h2').forEach((h,i)=>{h.parentElement.id='part'+i;el('a',h.textContent,$('#toc')).href='#part'+i});
function show(){
 const book=location.hash==='#plan'||location.hash.startsWith('#part');
 $('#editor').hidden=book;$('#book').hidden=!book;
 $('#planLink').classList.toggle('sel',book);$('#editorLink').classList.toggle('sel',!book);
 document.querySelectorAll('#toc a').forEach(a=>{
  if(a.hash===location.hash)a.setAttribute('aria-current','location');
  else a.removeAttribute('aria-current');
 });
 const node=document.getElementById(location.hash.slice(1));if(node)node.scrollIntoView();else window.scrollTo(0,0);
}
window.onhashchange=show;render();show();
})();
