/** 实验台和展馆共用的行内核算层。折叠时只更新标题，不生成流水。 */
(function(CA){
  'use strict';
  const pageSize=4;
  function node(parent,tag,cls,text){
    const item=document.createElement(tag);
    item.className='readout-'+cls;
    if(tag==='button')item.type='button';
    if(text!==undefined)item.textContent=text;
    parent.append(item);
    return item;
  }
  CA.mountReadout=(prefix,pause,{launcher,returnTo}={})=>{
    const get=suffix=>document.getElementById(prefix+'-readout'+suffix);
    const root=get(''),toggle=get('-toggle'),body=get('-body'),label=get('-label');
    const summary=node(body,'div','summary'),sides=node(summary,'div','sides');
    const choices=['A','B'].map((name,i)=>{
      const button=node(sides,'button','side',name+' 侧');
      // 比较两侧同一步或同一相位格时保留当前行和页码。
      button.onclick=()=>{pause();side=i;render(selected);};
      return button;
    });
    const status=node(summary,'strong','status'),formula=node(summary,'p','formula');
    const plot=node(summary,'div','plot'),canvas=node(plot,'canvas','graph'),legend=node(plot,'p','legend');
    canvas.width=900;canvas.height=180;
    canvas.setAttribute('aria-hidden','true');
    const actions=node(plot,'div','actions'),before=node(actions,'button','before'),hit=node(actions,'button','hit');
    const control=node(actions,'button','control'),note=node(summary,'p','note');
    const table=node(body,'div','table'),header=node(table,'div','columns'),list=node(table,'div','rows');
    const empty=node(table,'p','empty'),pager=node(table,'div','pager');
    const prev=node(pager,'button','prev','上一组'),position=node(pager,'select','position');
    const next=node(pager,'button','next','下一组');
    position.setAttribute('aria-label','跳到明细范围，不改变主时间轴');
    const detail=node(body,'div','detail');
    detail.id=prefix+'-readout-detail';
    const exact=node(body,'details','exact');
    node(exact,'summary','caption','复算本帧 · 原始数值');
    const values=node(exact,'pre','values');
    list.setAttribute('role','group');
    list.setAttribute('aria-label','选择一项展开核算，上下键切换，Home 和 End 跳到首末项');
    let kind,read,report,selected=0,side=1,compare=false,origin;
    before.onclick=()=>choose(report.hit-1);
    hit.onclick=()=>choose(report.hit);
    control.onclick=()=>{pause();compare=!compare;render();};
    function close(nextSide=side){
      side=nextSide;
      toggle.setAttribute('aria-expanded','false');
      if(launcher)root.hidden=true;
      body.hidden=true;
      if(report?.graph)canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
      report=null;compare=false;plot.hidden=true;list.replaceChildren();detail.textContent='';
      exact.open=false;exact.hidden=true;values.textContent='';
      position.replaceChildren();
      for(const el of [formula,note,status,legend,before,hit,control])el.textContent='';
    }
    function choose(index){
      pause();
      selected=Math.max(0,Math.min(report.length-1,index));
      showRows(true);
    }
    function showRows(activate=false){
      const {length,columns,item}=report;
      if(report.graph)report.graph(canvas,selected);
      const focused=list.contains?.(document.activeElement);
      const start=Math.floor(selected/pageSize)*pageSize,end=Math.min(length,start+pageSize);
      const buttons=[];
      for(let i=start;i<end;i++){
        const {cells,explain,mark,raw}=item(i);
        const button=document.createElement('button');
        button.type='button';button.className='readout-row';
        button.setAttribute('aria-pressed',String(i===selected));
        button.setAttribute('aria-label',(mark?mark+'，':'')+cells.map((v,k)=>columns[k]+' '+v).join('，'));
        if(mark)button.dataset.mark=mark;
        button.tabIndex=i===selected?0:-1;
        for(const value of cells)node(button,'span','cell',value);
        if(i===selected){
          detail.textContent=explain;
          exact.hidden=!raw;values.textContent=raw||'';
          button.setAttribute('aria-describedby',detail.id);
        }
        button.onclick=()=>choose(i);
        buttons.push(button);
      }
      list.replaceChildren(...buttons);
      pager.hidden=length<=pageSize;
      prev.disabled=start===0;next.disabled=end>=length;
      position.value=String(start);
      detail.hidden=!length;
      if(!length)detail.textContent='';
      if(activate||focused)(length?list.children[selected%pageSize]:toggle).focus({preventScroll:!activate});
    }
    function render(keepRow){
      report=read(side,compare);
      const {columns,length}=report;
      const last=Math.max(0,length-1);
      selected=Math.min(keepRow??report.selected??last,last);
      for(const [i,b] of choices.entries())b.setAttribute('aria-pressed',String(i===side));
      status.textContent=report.status;
      status.dataset.state=report.ok?'ok':'check';
      formula.textContent=report.formula;note.textContent=report.note;
      plot.hidden=!report.graph;
      if(report.graph){
        legend.textContent=report.legend;
        const found=report.hit!=null;
        hit.hidden=!found;
        before.hidden=!found||report.hit===0;
        if(found){
          const t=report.firstStep+report.hit;
          before.textContent=before.hidden?'':'前一帧 · '+(t-1);
          hit.textContent=(report.hit===0?'起点 · ':'首次 · ')+t;
        }else before.textContent=hit.textContent='';
        control.hidden=!report.control;
        control.textContent=report.control||'';
        control.setAttribute('aria-pressed',String(compare));
      }
      header.hidden=!length;
      header.replaceChildren();
      for(const name of columns)node(header,'span','cell',name);
      table.style.setProperty('--columns',columns.length);
      empty.hidden=!!length;empty.textContent=report.empty||'';
      // 以实际步数或格号命名。回看时及时移除缓存尾部的选项。
      const stride=report.stride||1,groups=length>pageSize?Math.ceil(length/pageSize):0;
      const offset=report.firstStep??stride;
      if(position.children.length!==groups||origin!==offset){
        origin=offset;
        position.replaceChildren();
        for(let i=0;i<groups;i++){
          const start=i*pageSize;
          const option=node(position,'option','group');
          option.value=String(start);
          option.textContent=(offset+start*stride)+'–'+(offset+(start+pageSize-1)*stride);
        }
      }
      if(groups){
        const first=offset+(groups-1)*pageSize*stride,last=offset+(length-1)*stride;
        position.lastChild.textContent=first===last?String(last):first+'–'+last;
      }
      showRows();
    }
    position.onchange=()=>choose(Number(position.value));
    prev.onclick=()=>choose(selected-pageSize);
    next.onclick=()=>choose(selected+pageSize);
    list.onkeydown=e=>{
      if(window.OCKeys.blocked(e)||!report)return;
      const target={ArrowUp:selected-1,ArrowDown:selected+1,Home:0,End:report.length-1,
        PageUp:selected-pageSize,PageDown:selected+pageSize};
      if(!Object.hasOwn(target,e.key))return;
      e.preventDefault();choose(target[e.key]);
    };
    toggle.onclick=()=>{
      if(!body.hidden){close();returnTo?.focus();return;}
      pause();render();
      root.hidden=false;
      body.hidden=false;
      toggle.setAttribute('aria-expanded','true');
      root.scrollIntoView({block:'nearest'});
    };
    if(launcher)launcher.onclick=()=>{
      if(body.hidden)toggle.click();
      toggle.focus();
    };
    function escape(e){
      if(body.hidden||e.key!=='Escape'||window.OCKeys.blocked(e))return;
      e.preventDefault();close();(returnTo||toggle).focus();
      return true;
    }
    root.onkeydown=escape;
    // 改游标时重新定位到当前项；单纯改变窗口尺寸时保留选中行和键盘焦点。
    let previous;
    function update(id,caption,cursor,load,visible){
      if(kind!==id){
        close();kind=id;side=1;previous=null;
        if(launcher)launcher.hidden=!id;
        else root.hidden=!id;
        root.dataset.kind=id||'';
        if(!id)label.textContent='';
      }
      if(!id){read=null;return;}
      if(label.textContent!==caption)label.textContent=caption;
      read=load;
      sides.hidden=visible!=='both';
      if(visible==='a'||visible==='b')side=visible==='a'?0:1;
      if(!body.hidden){
        if(!previous||previous.cursor!==cursor)render();
        else if(previous.visible!==visible)render(selected);
      }
      previous={cursor,visible};
    }
    return {update,close,escape,get side(){return body.hidden?null:side;}};
  };
})(window.CA);
