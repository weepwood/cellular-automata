/** 新手路线只记录连续完成的站数。站点引用目录入口，不复制实验配方或判分。 */
(function(CA){
  'use strict';
  const list=[
    {id:'growth',name:'看生长',intro:'一格亮点，怎样长成一片三角形？',
      steps:[
        {entry:'eca',name:'一维元胞',action:'time',side:'a',hint:'拖动下方时间轴，看 A 侧的规则 90 怎样从正中一格逐行长出三角形。'},
        {entry:'c:eca-difference',name:'一位之差',hint:'只改一条邻域规则，猜指定那一行有多少格不同，锁定预测。'},
        {entry:'t:atlas',name:'规则图鉴',action:'overlay',rule:122,hint:'点「叠合 A」，看看规则 122 的哪些亮格和规则 90 重合。'}
      ],
      summary:'从同一个亮点出发，只有遇到被改动的邻域，两幅图才会分开。某一行重合，也不能证明两条规则相同。',
      search:'找证人',suggestion:'试着用尽量少的亮格让两条规则分开。'},
    {id:'change',name:'猜变化',intro:'沙堆摊平了，沙粒去了哪里？',
      steps:[
        {entry:'sand',name:'沙堆崩落',action:'time',side:'b',hint:'拖动下方时间轴，看看 B 侧的沙纹怎样从落点向边缘扩散。'},
        {entry:'c:sand-loss',name:'雪崩去了哪里',hint:'猜 B 侧前 8 步有多少粒沙越过边界，锁定预测。'},
        {entry:'sand',name:'守恒账本',action:'ledger',side:'b',hint:'展开「守恒账本」，核对当前实验 B 侧的初始量加投入是否等于存量加流失。'}
      ],
      summary:'沙粒在场内可以反复移动，只有越过开放边界才会流失。换个落点，账本两边依然相等。',
      search:'雪崩去了哪里',suggestion:'再做一次沙堆挑战，试试封闭边界下的追问。'},
    {id:'space',name:'走空间',intro:'绕一圈回来，箭头还指向原处吗？',
      steps:[
        {entry:'m:city',name:'双曲几何城市',action:'map',hint:'点「俯瞰全景」或按 V，看看街面上的直路在地图上怎样延伸。'},
        {entry:'c:arrow-turn',name:'沿路带回一支箭',hint:'猜回到 A 点时箭头转了几度，按顺时针为负、逆时针为正锁定预测。'},
        {entry:'t:arrow',name:'带箭走一圈',action:'loop',hint:'点「直接闭合」，比较回到 A 点时转角的绝对值与三角形角亏。'}
      ],
      summary:'沿双曲三角形平行移动，回到出发点时箭头会偏转。标准三角形的转角绝对值等于角亏，反向走会改变转角的符号。',
      search:'带箭走一圈',suggestion:'切到欧氏对照，再走一次同样的路线。'}
  ];
  const find=id=>list.find(route=>route.id===id);
  function fromHash(hash){
    if(hash==='#routes')return '';
    if(!hash.startsWith('#routes/'))return null;
    return find(hash.slice(8))?.id||'';
  }

  // 空值表示未开始，0 表示已进第一站。读写被拒时，仅在本页保留该路线的进度。
  function progress(storage=()=>localStorage){
    const memory=new Map(),prefix='oc-first-routes:v1:';
    function read(id){
      const route=find(id);
      if(!route)throw Error('未知新手路线。');
      let value=memory.get(id);
      if(value===undefined){
        try{value=storage().getItem(prefix+id);}
        catch{value=null;memory.set(id,null);}
      }
      const started=typeof value==='string'&&/^(0|[1-9]\d*)$/.test(value)&&Number(value)<=route.steps.length;
      const count=started?Number(value):0;
      return {route,started,count,complete:count===route.steps.length,temporary:memory.has(id)};
    }
    function save(id,count){
      const value=count===null?null:String(count);
      try{
        const local=storage(),key=prefix+id;
        if(value===null)local.removeItem(key);
        else local.setItem(key,value);
        if(local.getItem(key)!==value)throw Error('未保存路线进度。');
        memory.delete(id);
      }catch{memory.set(id,value);}
      return read(id);
    }
    return {
      read,
      start(id){
        const state=read(id);
        return state.started?state:save(id,0);
      },
      finish(id,index){
        const state=read(id);
        if(!state.started||state.complete||state.count!==index)return state;
        return save(id,index+1);
      },
      reset(id){read(id);return save(id,null);}
    };
  }
  CA.firstRoutes={list,fromHash,progress};
})(window.CA=window.CA||{});
