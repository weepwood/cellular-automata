/** 文件传输和存储操作。格式校验、预览、确认与安装由各入口负责。 */
(function(CA){
  'use strict';

  function takeFile(input){
    const file=input.files?.[0];
    input.value=''; // 允许再次选择同一文件
    return file;
  }

  // 每个面板持有自己的读取序号。关闭或新输入后，迟到的成功和失败都失效。
  function reader(maxBytes,tooLarge){
    let sequence=0;
    return {
      cancel(){sequence++;},
      async read(file,receive,fail){
        const ticket=++sequence;
        try{
          if(file.size>maxBytes)throw Error(tooLarge);
          const text=await file.text();
          if(ticket===sequence)receive(text);
        }catch(error){
          if(ticket===sequence)fail(error);
        }
      }
    };
  }

  function keys(prefix){
    const result=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key?.startsWith(prefix))result.push(key);
    }
    return result.sort().reverse();
  }
  function write(key,text,message){
    localStorage.setItem(key,text);
    if(localStorage.getItem(key)!==text)throw Error(message);
  }
  function download(name,content,type){
    const link=document.createElement('a');
    const uri=URL.createObjectURL(new Blob([content],{type}));
    try{
      link.href=uri;
      link.download=name;
      link.click();
    }finally{
      setTimeout(()=>URL.revokeObjectURL(uri),30000);
    }
  }

  CA.fileIO={takeFile,reader,keys,write};
  CA.download=download;
})(window.CA=window.CA||{});
