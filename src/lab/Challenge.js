/** 先猜后看挑战卡：纯模型、确定性推演、判分与接力 JSON 校验。不访问 DOM 或本地存储。 */
(function(CA){
  'use strict';
  const FORMAT='oc-challenge',VERSION=1,MAX_TEXT=16384,MAX_NOTE=120;
  const DIAGONAL_SEED=[[5,6],[6,6],[7,6],[6,5],[7,4]];
  const check=ok=>{if(!ok)throw Error('挑战文件格式、版本或字段无效。');};
  const keys=['card','format','guess','note','variant','version'];

  function validGuess(card,g,variant) {
    const min=variant&&card.variantMin?card.variantMin(variant):card.min;
    const max=variant&&card.variantMax?card.variantMax(variant):card.max;
    return typeof g==='number'&&Number.isFinite(g)&&g>=min&&g<=max&&
      (card.step===1?Number.isInteger(g):Math.abs(g/card.step-Math.round(g/card.step))<1e-6);
  }

  function evolvePair(id,cfg,horizon) {
    const spec=CA.models.get(id);
    const params=[cfg.a??spec.a,cfg.b];
    if(spec.validate)spec.validate(cfg);
    const series=params.map((p,i)=>[spec.init(cfg,p,i)]);
    for(let t=1;t<=horizon;t++) {
      for(let i=0;i<2;i++) {
        const f=series[i][t-1];
        series[i].push(spec.next(f,params[i],cfg,t,i,[]));
      }
    }
    return series;
  }

  function lifeSession(card,variant) {
    const [w,h]=variant.six?[9,9]:[13,13];
    const make=rule=>{
      const a=new CA.Automaton(w,h,CA.RuleRegistry.create('life',{rule,wrap:false}));
      const cells=variant.six?[[3,3],[4,3],[5,3],[3,5],[4,5],[5,5]]:DIAGONAL_SEED;
      for(const [x,y] of cells)a.grid.set(x,y,1);
      return a;
    };
    const A=make(variant.ruleA),B=make(variant.ruleB),frames=[];
    for(let t=0;t<=card.horizon;t++) {
      if(t){A.step();B.step();}
      const da=A.grid.data.slice(),db=B.grid.data.slice(),mask=new Uint8Array(w*h);
      let popA=0,popB=0,diff=0;
      for(let i=0;i<w*h;i++){popA+=da[i];popB+=db[i];mask[i]=da[i]^db[i];diff+=mask[i];}
      frames.push({a:da,b:db,mask,popA,popB,diff,w,h});
    }
    const first=frames.findIndex(f=>f.diff>0),answer=first>0?first:0;
    return {
      ...baseSession(card,variant),
      w,h,frames,
      frame:t=>frames[Math.max(0,Math.min(card.horizon,Math.trunc(t)))],
      evaluate() {
        const at=answer>0?frames[answer]:frames[card.horizon];
        return {
          answer,
          answerText:answer?`第 ${answer} 代`:'0（12 代内未分叉）',
          summary:answer?`两侧在第 ${answer} 代首次出现不同，此时共有 ${at.diff} 格不同（A 活格 ${at.popA}，B 活格 ${at.popB}）。`:`两侧到第 12 代仍逐格一致（活格均为 ${at.popA}）。`,
          explain:answer?`HighLife 只比生命游戏多了 B6：六个活邻居会出生。前几代共同的局部结构先触发 B6 时，B 侧多出中心细胞，随后两幅图各自演化。`:`决定这次结果的不是混沌，而是规则输入完全相同：A 与 B 使用同一条 B/S 规则，相同初态在确定性规则下必然步步一致。`,
          boundary:'“首次分叉代数”只对这组初态、边界和规则对成立；换一组初态或改成环绕边界，答案可能改变。'
        };
      }
    };
  }

  // 未命中时回到观察窗末端。只把配方交给实验台，不写入接力文件。
  function replayAt(card,cfg,answer){
    const recipe=JSON.parse(new CA.Study(card.modelId,cfg).export());
    return JSON.stringify({...recipe,step:answer||card.horizon});
  }
  function pendulumSession(card,variant) {
    const cfg={...CA.models.get('pendulum').defaults,a:120,b:variant.b,start:'fold',events:[]};
    const [A,B]=evolvePair('pendulum',cfg,card.horizon);
    const {joints,energy,distance}=CA.chaos;
    const frames=A.map((f,t)=>{
      const qa=f.q,qb=B[t].q,pa=joints(qa).slice(2),pb=joints(qb).slice(2);
      return {qa,qb,tipA:pa,tipB:pb,distance:distance(pa,pb),drift:energy(qb)-B[t].base};
    });
    const found=frames.findIndex((f,t)=>t>0&&f.distance>0.5),answer=found>0?found:0;
    return {
      ...baseSession(card,variant),recipe:replayAt(card,cfg,answer),
      frames,
      frame(t) {
        const i=Math.max(0,Math.min(card.horizon,Math.trunc(t))),start=Math.max(0,i-80);
        return {...frames[i],trailA:frames.slice(start,i+1).map(f=>f.tipA),trailB:frames.slice(start,i+1).map(f=>f.tipB)};
      },
      evaluate() {
        const sec=n=>(n*0.04).toFixed(2)+' 秒';
        return {
          answer,
          answerText:answer?`第 ${answer} 步（${sec(answer)}）`:'0（12 秒内未分离）',
          summary:answer?`首摆初角差 ${(variant.b-120).toFixed(2)}°，末端间距在第 ${answer} 步（${sec(answer)}）首次超过 0.5 m。`:`两侧初角完全相同，300 步（12 秒）内间距始终为 0。`,
          explain:answer?`第 ${answer-1} 步间距 ${frames[answer-1].distance.toFixed(6)} m，下一步 ${frames[answer].distance.toFixed(6)} m。此时 B 侧能量只漂移了 ${frames[answer].drift.toExponential(3)} J。初角的微差可以放大，机械能仍近似守恒。`:
            '同一初角、同一方程使轨迹逐步重合。即使积分有能量漂移，两侧也会一起漂移。',
          boundary:'每 0.04 秒采样一次，每步 16 次积分。一次超过 0.5 m 不能证明混沌。可在实验台「读数溯源」逐步对照能量和间距。'
        };
      }
    };
  }

  function fishSession(card,variant) {
    const spec=CA.models.get('fish'),cfg={...spec.defaults,b:115,seed:variant.seed,formation:'ring'};
    const [A,B]=evolvePair('fish',cfg,card.horizon);
    return {
      ...baseSession(card,variant),
      count:cfg.count,
      frame(t) {
        const i=Math.max(0,Math.min(card.horizon,Math.trunc(t)));
        return {a:A[i],b:B[i]};
      },
      evaluate() {
        const b=B[card.horizon],a=A[card.horizon],answer=Math.round(b.P*100);
        return {
          answer,
          sampleStep:card.horizon,
          answerText:`${answer}%（P ≈ ${b.P.toFixed(3)}）`,
          summary:`第 120 步，B 侧对齐半径 115、种子 ${variant.seed}：同向度 P = ${b.P.toFixed(3)}，环游度 M = ${b.M.toFixed(3)}；A 侧基准（对齐半径 22）P = ${a.P.toFixed(3)}、M = ${a.M.toFixed(3)}。`,
          explain:`对齐半径拉大到 115 后，鱼群不再只是“绕圈”，而是可能转成同向游动。但环形起点和随机种子仍会影响结局：同一参数换种子，环游可能重新占上风。`,
          boundary:'P 衡量方向一致，M 衡量绕群心旋转的一致程度；两项都高或都低都不代表唯一“秩序”。一次种子结果不能当作普遍定律。'
        };
      }
    };
  }

  function lorenzSession(card,variant) {
    const spec=CA.models.get('lorenz'),cfg={...spec.defaults,a:24,b:variant.b,start:variant.start,events:[]};
    const [,B]=evolvePair('lorenz',cfg,card.horizon);
    const frames=B.map(f=>({q:f.q,twin:f.twin,distance:CA.chaos.distance(f.q,f.twin)}));
    const found=frames.findIndex((f,t)=>t>0&&f.distance>1),answer=found>0?found:0;
    const polyB=frames.map(f=>[f.q[0],f.q[2]]),polyTwin=frames.map(f=>[f.twin[0],f.twin[2]]);
    return {
      ...baseSession(card,variant),recipe:replayAt(card,cfg,answer),
      frames,
      frame(t) {
        const i=Math.max(0,Math.min(card.horizon,Math.trunc(t)));
        return {...frames[i],polyB:polyB.slice(0,i+1),polyTwin:polyTwin.slice(0,i+1)};
      },
      evaluate() {
        const sec=n=>(n/10).toFixed(1)+' 时间单位';
        return {
          answer,
          answerText:answer?`第 ${answer} 步（${sec(answer)}）`:'0（40 时间单位内未超过 1）',
          summary:answer?`ρ = ${variant.b}，从${variant.start==='west'?'左翼':'近原点'}出发，三维间距在第 ${answer} 步首次超过 1。`:
            `ρ = ${variant.b}，400 步内近邻间距始终不超过 1，末步为 ${frames[400].distance.toExponential(3)}。`,
          explain:answer?`第 ${answer-1} 步间距 ${frames[answer-1].distance.toFixed(6)}，下一步 ${frames[answer].distance.toFixed(6)}。判定用同侧两条轨道的 x、y、z，投影会漏掉 y 方向的差异。`:
            '初值相差 0.0001 也可能靠拢。这里的非零平衡点稳定，有限观察窗只能说明这段时间没有越阈。',
          boundary:'每 0.1 采样一次。到实验台「读数溯源」将积分步长减半，核对相同时刻的距离。一次越阈不能证明混沌。'
        };
      }
    };
  }

  function ecaVariant(key,label,b,at) {
    const {base,bits}=CA.ruleAtlas;
    const bit=Math.log2(base^b),pattern=bits(bit);
    const summary=`A = ${base}，B = ${b} · 只改 ${pattern} 的输出（${(base>>bit)&1} → ${(b>>bit)&1}）· 预测第 ${at} 步`;
    return {key,label,b,at,pattern,summary};
  }

  function ecaSession(card,variant) {
    const {b,at}=variant;
    const {rows,first}=CA.ruleAtlas.compare(b,card.horizon);
    return {
      ...baseSession(card,variant),
      frame:t=>rows[Math.max(0,Math.min(card.horizon,Math.trunc(t)))],
      evaluate() {
        const answer=rows[at].diff;
        const history=first?`第 ${first.t} 步首次出现差异。`:`从初态到第 ${at} 步，两侧逐行相同。`;
        let explain;
        if(b===218)explain='规则 90 只在左右格不同时点亮。从中心单点出发，亮格在奇数列与偶数列之间交替，永远不会有相邻的亮格。改动 111 的输出没有机会生效。';
        else if(b===88)explain='规则 88 关闭了 001 的输出。孤立亮格左边不再出生，只有右边的 100 会点亮。它一路向右，恰好和规则 90 最右侧的亮格重合。';
        else if(!answer)explain='规则 122 会填上 101 中间的空格，但下一行的输出只取决于眼前的三格。先前的差异可能被抹去。现在单步前进，看两侧如何处理相同的一排 101。';
        else explain='规则 90 在左右格不同时点亮。遇到 101 时，两个亮邻居相互抵消，规则 122 却会点亮中间格。回看前一步，数一数相邻两盏亮灯之间的空隙。';
        return {
          answer,sampleStep:at,answerText:`第 ${at} 步有 ${answer} 格不同`,
          summary:`规则 90 与 ${b} 只改了 ${variant.pattern} 的输出。${history}第 ${at} 步的 257 个位置中，有 ${answer} 格不同。`,
          explain,
          boundary:'这里只比较指定的那一行。单行重合不代表过去或将来都相同，单点起步的整幅图相同也不能证明两条规则等价。'
        };
      }
    };
  }

  function witnessVariant(key,b,limit){
    const a=CA.ruleAtlas.base;
    return {key,a,b,limit,label:`${a} 与 ${b} · ${limit===1?'首步':'8 步内'}`,
      summary:`A = ${a}，B = ${b} · ${limit===1?'第 1 步就要出现差异':'第 1 到 8 步中出现过差异即可'}`};
  }

  function witnessSession(card,variant){
    const {a,b,limit}=variant;
    const task=CA.Witness.task(a,b,limit);
    const {first,count,rows}=task.best;
    return {
      ...baseSession(card,variant),task,
      frame:t=>rows[Math.max(0,Math.min(card.horizon,Math.trunc(t)))],
      evaluate(){
        const rule=`邻域 ${first.neighborhood} 让 A 输出 ${first.a}、B 输出 ${first.b}。`;
        return {
          answer:count,sampleStep:first.t,answerText:`最少 ${count} 个亮格`,
          summary:`规则 ${a} 和 ${b} 只在一处不同。${rule}`,
          explain:limit===1?
            '首步的输入直接来自种子。要摆出这个邻域，至少需要其中的所有亮格，其余位置全暗就够了。':
            '相邻两个亮格能在下一行长出 111，第二步就能触发差异。一个亮格只会交替点亮奇数列和偶数列，永远凑不齐 111。空盘也不会变化。',
          boundary:'这里比较的是九格、固定零边界下的初始亮格数。第一步分歧与允许等待几步，最少用量可能不同。'
        };
      }
    };
  }

  function sandSession(card,variant){
    // 与实验台走同一条 Study 路径。只留 B 侧高度图和账本，题目没有额外投沙。
    const study=new CA.Study('sand',{b:variant.b,closed:variant.closed});
    const frames=[];
    for(let t=0;t<=card.horizon;t++){
      study.seek(t);
      const {h,center}=study.history.current[1];
      frames.push({...study.frames[1][t],h,center});
    }
    const end=frames[card.horizon],first=frames.findIndex(f=>f.stepLost>0);
    return {
      ...baseSession(card,variant),
      frame:t=>frames[Math.max(0,Math.min(card.horizon,Math.trunc(t)))],
      recipe:study.export(),
      evaluate(){
        const answer=end.lost;
        const explain=variant.closed?
          '封闭边界把向外分出的沙留在原格。每格至多放 3 粒才稳定，全场最多容纳 30,603 粒而不倾倒。这次有 44,402 粒，既不会流失，也无法停止倾倒。':
          first>0?`第 ${first} 步开始流失。沙粒在场内可以反复移动，只有跨出边界才会减少存量。试试把落点向中心移，再观察第一次流失。`:
          '边界开放，但前 8 步还没有沙粒越界。把配方带回实验台再前进一步，检查存量会不会改变。';
        return {
          answer,sampleStep:card.horizon,answerText:`累计流失 ${answer} 粒`,
          summary:`第 ${card.horizon} 步，B 侧存量从 ${end.initial} 粒变为 ${end.total} 粒。初始 ${end.initial} + 投入 ${end.added} = 存量 ${end.total} + 流失 ${end.lost}。`,
          explain,
          boundary:'每步最多同步倾倒 12 轮。题目只数前 8 步累计越界的沙粒，后续仍可能倾倒。'
        };
      }
    };
  }

  function brainSession(card,variant){
    const study=new CA.Study('brain',{start:variant.start,b:variant.b});
    const frames=[];
    for(let t=0;t<=card.horizon;t++){
      study.seek(t);
      const {cells,on,dying}=study.history.current[1];
      frames.push({cells,on,dying});
    }
    return {
      ...baseSession(card,variant),
      frame:t=>frames[Math.max(0,Math.min(card.horizon,Math.trunc(t)))],
      recipe:study.export(),
      evaluate(){
        const {on,dying}=frames[card.horizon];
        return {
          answer:on,sampleStep:card.horizon,answerText:on+' 个开格',
          summary:'第 8 步，B 侧有 '+on+' 个开格、'+dying+' 个濒死格。初态至第 8 步的开格数依次为 '+frames.map(f=>f.on).join(' → ')+'。',
          explain:variant.explain,
          boundary:'只数当前开格。全场 65 × 65 格，边界环绕。波每步最多向外传播一格，前 8 步还没有碰到边界。'
        };
      }
    };
  }

  function fireSession(card,variant){
    const study=new CA.Study('fire',{seed:42,start:variant.start,b:variant.b});
    const frames=[];
    for(let t=0;t<=card.horizon;t++){
      study.seek(t);
      frames.push(CA.fireBeats.sample(study.history.current[1],t));
    }
    // 判定使用模型的原始集中度，不能用图上舍入后的数字反推首次达标步。
    const first=study.history.current[1].first;
    study.seek(first??card.horizon);
    return {
      ...baseSession(card,variant),
      frame:t=>frames[Math.max(0,Math.min(card.horizon,Math.trunc(t)))],
      recipe:study.export(),
      evaluate(){
        const reached=first!==null;
        const answerText=reached?'第 '+first+' 步':'观察期内未同步';
        const summary=reached?
          '从第 '+(first-1)+' 步的 '+frames[first-1].order.toFixed(3)+' 到第 '+first+' 步的 '+frames[first].order.toFixed(3)+'，首次达到 0.90。':
          '前 '+card.horizon+' 步内，集中度最高只有 '+Math.max(...frames.map(f=>f.order)).toFixed(3)+'，没有达到 0.90。';
        return {answer:first??0,answerText,summary,explain:variant.explain,
          boundary:'只记录首次达标。一次同步不保证永久同步，120 步内未达标也不能推断永远不会同步。'};
      }
    };
  }

  function arrowSession(card,variant){
    const T=window.MV.transport,options=T.preset(variant.key),path=T.make(options);
    return {
      ...baseSession(card,variant),options,path,
      frame:t=>path.at(t/card.horizon),
      evaluate(){
        const turn=path.at(1).angle,answer=Math.round(T.degrees(turn));
        const direction=answer<0?'顺时针':answer>0?'逆时针':'方向不变';
        const summary=path.angles.length?
          '内角和 '+T.angleText(path.sum)+'，角亏 '+T.angleText(path.defect)+'，面积 '+path.area.toFixed(4)+'。':
          '两次经过同一条弧，方向相反。折返不围成多边形，面积为零。';
        return {answer,sampleStep:card.horizon,answerText:T.angleText(turn,true)+'（'+direction+'，按 '+(answer>0?'+':'')+answer+'° 判分）',
          summary,explain:variant.explain,
          boundary:'按带符号的整度数判分。这里比较的是同一点的出发和返回方向，转弯时不让箭跟着转。'};
      }
    };
  }

  function walkSession(card,variant){
    const {event,at}=variant,paths=CA.randomWalk.fourSteps();
    // 每格始终对应一条完整的四步路径，前缀相同时也各算一条。
    const frames=Array.from({length:card.horizon+1},(_,t)=>{
      const routes=paths.map(({positions,first})=>({
        points:positions.slice(0,t+1),
        hit:event==='home'?positions[t]===0:event==='ever'?first!==null&&first<=t:first===t
      }));
      return {routes,count:routes.filter(r=>r.hit).length};
    });
    const study=new CA.Study('random-walk',{dimension:1});
    study.seek(at);
    return {
      ...baseSession(card,variant),recipe:study.export(),
      frame:t=>frames[Math.max(0,Math.min(card.horizon,Math.trunc(t)))],
      evaluate(){
        const answer=frames[at].count;
        return {answer,sampleStep:at,answerText:answer+' 条',
          summary:'第 '+at+' 步，'+variant.measure+'的路径占 '+answer+'/16，概率为 '+CA.randomWalk.percent(answer/16)+'。',
          explain:variant.explain,
          boundary:(at===3?'实验台按 8 条三步路径计数。每条再走一步都有左右两种走法，所以卡片上是 16 条，'+(answer/2)+'/8 和 '+answer+'/16 表示同一概率。':
            '每格是一条完整的四步路径，回看时相同的开头也分别计数。')+
            '回到实验台请核对精确概率，随机抽样的频率会波动。'};
      }
    };
  }

  function grammarSession(card,variant){
    const {at,angle,axiom,event}=variant,lines=event==='count',unit=variant.unit??card.unit;
    const L=CA.lsystem,g={...L.preset('koch'),axiom,angle};
    const study=new CA.Study('l-system',L.config({...g,angle:60},g));
    // 预览只生成公理。首次请求某一代时才展开它，回看不改变判分时刻。
    const frame=t=>{
      const step=Math.max(0,Math.min(card.horizon,Math.trunc(t)));
      if(step>study.end)study.seek(step);
      return study.frames[1][step];
    };
    return {
      ...baseSession({...card,unit},variant),frame,
      recipe:JSON.stringify({...JSON.parse(study.export()),step:at}),
      evaluate(){
        const p=frame(at),answer=lines?p.count:Math.round(p.distance);
        const explain=lines?'每个 F 同时改成四个 F。转向符号不画线，因此第 '+at+' 代有 4 的 '+at+' 次方段。':
          axiom==='F'?'四段沿原方向的投影共 1 + ½ + ½ + 1 = 3 个新步长，两侧的垂直分量抵消。新步长恰好是原来的三分之一，所以两端不动。':
          angle===60?'连续两次右转共 120°。三条等长的边方向相隔 120°，位移向量相加为零。':
          '连续两次右转共 90°。第一边和第三边抵消，中间一边的净位移留下来。每次改写的位移倍率为 (2 + 2 cos 45°) / 3。';
        return {answer,sampleStep:at,answerText:answer+' '+unit,
          summary:'第 '+at+' 代，'+(lines?'逐个数画线符号，得到 '+p.count+' 段。':
            '端点距离约为 '+p.distance.toFixed(4)+' 单位，'+(p.closed?'回到起点。':'终点和起点分开。')),
          explain,boundary:lines?'线段重合仍分别计数。段数取决于画线字母的数量。':
            '量的是起点到终点的直线距离。用未舍入的坐标判断闭合，按最接近的整数判分。'};
      }
    };
  }

  function mobiusSession(card,v){
    const M=CA.mobius,count=v.event==='count';
    const study=new CA.Study('mobius',{a:v.b===0?1:0,b:v.b,cut:v.cut});
    const frame=t=>{
      study.seek(Math.min(card.horizon,Math.max(0,Math.trunc(t))));
      return study.frames[1][study.t];
    };
    const min=card.variantMin(v),max=card.variantMax(v),unit=v.unit??card.unit;
    return {
      ...baseSession({...card,min,max,unit,zeroLabel:'填 '+min+' 到 '+max+' 的整数。'+
        (count?'沿纸面能连续走到的部分算一条。':'180° 算一次半扭，360° 算两次。')},v),
      frame,recipe:JSON.stringify({...JSON.parse(study.export()),step:card.horizon}),
      evaluate(){
        const f=frame(card.horizon),answer=count?f.value:f.parts[0].halfTurns;
        const explain=v.cut==='third'?'第一次经过接缝，1/3 对上 2/3。再走一圈才闭合，外侧的两段接成长带，中间留下较窄的莫比乌斯带。':
          v.b%2?'接缝让两半交换位置。顺着其中一半走，经过另一半才回到起点。长带的两条边互绕两次，合两整扭。':
          f.linking?'整扭让两半各自接回原处，却让两条中心线互绕一次。它们互锁，仍有两个连通分量。':
          '接缝把每一行接回自己。中线两边各成一个圆环，可以拿开。';
        return {answer,answerText:answer+' '+unit,sampleStep:card.horizon,
          summary:M.result(f)+'。共 '+f.edges.length+' 条边界。',explain,
          boundary:'本题沿同一条剪线走到闭合。双侧带按自身两条边的链接数计整扭，带与带的互锁另外计。'};
      }
    };
  }

  function networkSession(card,v){
    const options=[[1,2],[3,4],[5,6]],which=v.event==='which',distance=v.event==='distance';
    const [u,w]=which?[3,4]:v.at===1?[1,2]:[4,5];
    const study=new CA.Study('network-bridge',{a:v.b,b:v.b,edits:[{side:1,type:'cut',u,v:w}]});
    const before=study.frames[1][0].graph;
    const frame=t=>{study.seek(t>=1?1:0);return study.frames[1][study.t];};
    const max=card.variantMax(v);
    return {
      ...baseSession({...card,unit:v.unit,max,zeroLabel:which?'填选项编号。0 表示三个选项都不会断网。':
        distance?'按边数计，填 0 到 5 的整数。':'填 1 表示会断网，填 0 表示仍然连通。'},v),
      before,cut:[u,w],frame,options,
      recipe:JSON.stringify({...JSON.parse(study.export()),step:1}),
      evaluate(){
        const a=frame(0),b=frame(1),split=b.components>a.components;
        const answer=which?options.findIndex(([x,y])=>a.bridges.some(([i,j])=>x===i&&y===j))+1:
          distance?b.distance:Number(split);
        const answerText=which?(answer?'选项 '+answer+' · '+options[answer-1].join('–'):'0 · 都不会断网'):
          distance?answer+' 步':split?'1 · 会断网':'0 · 仍然连通';
        const summary='删去 '+u+'–'+w+' 后，连通分量从 '+a.components+' 变为 '+b.components+
          '，不可达点对从 '+a.unreachable+' 变为 '+b.unreachable+'。';
        const explain=split?'这条边是桥。删除后分成 '+b.groups.map(xs=>'['+xs.join('、')+']').join(' 和 ')+
          (which?'。另外两条候选边各在一个三角形上，删去仍能绕行。':'。'):
          (which?'两侧三角形中的边都有绕路，3–4 也有 3 → 2 → 5 → 4 这条替代路径。':
          '仍可沿 '+b.path.join(' → ')+' 通行，最短距离为 '+b.distance+' 步。');
        return {answer,answerText,sampleStep:1,summary,explain,
          boundary:'桥的判断看删边后分量是否增加。路径变长和两点失去联系是不同的结果。'};
      }
    };
  }

  // 预测范围只取决于题面给出的集合大小，盲猜和接力导入都不需要判素。
  function primeTotal({event,limit}){
    if(event==='all')return limit;
    if(event==='euler')return limit+1;
    return CA.primeSpiral.diagonal(limit,1,event).values.length;
  }
  function primeSession(card,variant){
    const S=CA.primeSpiral,{event,limit}=variant,polynomial=event==='euler';
    const upper=polynomial?S.euler(limit):limit,horizon=S.layer(upper),max=primeTotal(variant);
    const line=event==='all'?'off':event;
    const config={upper,focus:polynomial?upper:1,line,mode:'residue',b:6,residue:1};
    const study=new CA.Study('prime-spiral',config);
    const frame=t=>{
      const n=S.through(upper,Math.min(horizon,Math.max(0,Math.trunc(t))));
      const values=polynomial?S.terms(n):line==='off'?null:S.diagonal(n,1,line).values;
      return {n,values,count:values?values.filter(S.isPrime).length:S.count(n),total:values?.length??n};
    };
    return {
      ...baseSession({...card,horizon,max,zeroLabel:'填 0 到 '+max+' 的整数。密度为质数个数除以所选总数。'},variant),frame,config:study.config,
      recipe:JSON.stringify({...JSON.parse(study.export()),step:horizon}),
      evaluate(){
        const {values,count:answer,total}=frame(horizon);
        const failed=polynomial&&values.findIndex(k=>!S.isPrime(k));
        const explain=polynomial?(failed<0?'逐个检验 n = 0 到 '+limit+'，每个函数值都通过了质数检验。':
          '第一个合数在 n = '+failed+'。'+failed+'² + '+failed+' + 41 = '+values[failed]+' = '+S.factors(values[failed]).parts.join(' × ')+'。'):
          values?'沿这条对角线从左到右，质数为 '+values.filter(S.isPrime).join('、')+'。分母包含中心的 1。':
          '从 2 开始，依次把每个质数从平方起的倍数划去。1 不计，剩下的数都是质数。';
        return {answer,answerText:answer+' 个',sampleStep:horizon,
          summary:'共 '+total+' 个数，其中 '+answer+' 个质数，密度 '+(100*answer/total).toFixed(2)+'%。',explain,
          boundary:polynomial?'逐项验证只能说明已检查的范围。函数值按整数定位，未必在同一条对角线上。':
            '这里只统计给定范围，斜线上一段密集不能说明整条线都是质数。'};
      }
    };
  }

  function baseSession(card,variant) {
    return {
      id:card.id,card,variant,horizon:card.horizon,t:0,
      seek(t){this.t=Math.max(0,Math.min(card.horizon,Math.trunc(Number(t)||0)));return this.t;},
      // 数量、百分比在指定时刻取样。只有“何时发生”类题目才把答案用作步数。
      revealStep(){
        const {answer,sampleStep}=this.evaluate();
        return sampleStep??(answer||this.horizon);
      },
      score(guess) {
        const {answer,answerText,sampleStep}=this.evaluate();
        if(!validGuess(card,guess))throw Error('预测值超出允许范围或步长不正确。');
        // 事件题的 0 表示观察期内未触发，不能当成第 0 步参与时间差比较。
        const {unit,tolerance:tol}=card;
        if(sampleStep===undefined&&(guess===0)!==(answer===0)){
          const verdict=answer===0?'你预期它会发生，但这次没有发生':'你认为它不会发生，但它确实发生了';
          const prediction=guess===0?'观察期内未发生':`第 ${guess} ${unit}`;
          return {guess,answer,error:null,abs:null,verdict,
            text:`你的预测 ${prediction} · 实测 ${answerText}（${verdict}）`};
        }
        if(sampleStep===undefined&&answer===0){
          return {guess,answer,error:0,abs:0,verdict:'精确命中',
            text:`你的预测 0（观察期内未发生） · 实测 ${answerText}（精确命中）`};
        }
        const error=guess-answer,abs=Math.abs(error);
        let verdict;
        if(abs===0)verdict='精确命中';
        else if(card.id==='arrow-turn'&&guess*answer<0)verdict='转角方向相反';
        else if(card.id==='arrow-turn'&&answer===0&&abs>tol)verdict='回到起点时方向不变';
        else if(card.id==='eca-witness')verdict=error>0?'比最小值多估了 '+abs+' 格':'比最小值少估了 '+abs+' 格';
        else if(abs<=tol)verdict='非常接近';
        else if(abs<=tol*4)verdict='方向有感，数值偏了一点';
        else verdict='直觉与实测相差较远，正好看看原因';
        return {guess,answer,error,abs,verdict,
          text:`你的预测 ${guess} ${unit} · 实测 ${answerText} · 偏差 ${error>0?'+':''}${Number(error.toFixed(4))} ${unit}（${verdict}）`};
      },
    };
  }

  const cards=[
    {
      id:'life-split',modelId:null,name:'规则分歧',tag:'元胞棋盘 · B/S 规则',unit:'代',
      question:'同一颗种子，哪一代开始走向不同？',
      prompt:'A 使用生命游戏 B3/S23。B 按本局设置使用生命游戏或 HighLife（B36/S23）。两侧初态完全相同，棋盘固定边界。猜首次出现至少一格不同的代数。',
      min:0,max:12,step:1,tolerance:1,horizon:12,zeroLabel:'0 = 12 代内不分叉',
      variants:[
        {key:'default',label:'五格斜角种子',ruleA:'B3/S23',ruleB:'B36/S23',summary:'13 × 13 固定边界 · 从上到下 001 / 010 / 111 · A = B3/S23，B = B36/S23'},
        {key:'six',label:'六邻居经典对照',six:true,ruleA:'B3/S23',ruleB:'B36/S23',summary:'9 × 9 固定边界 · 上下两组三连格 · A = B3/S23，B = B36/S23'},
        {key:'counter',label:'反例：把 B 改回同一规则',ruleA:'B3/S23',ruleB:'B3/S23',summary:'与默认相同的五格种子，但这次 A 与 B 都是 B3/S23'}
      ]
    },
    {
      id:'pendulum-split',modelId:'pendulum',name:'混沌摆分离',tag:'混沌动力学 · 初值敏感性',unit:'步',
      question:'初角差缩小十倍，分离会慢十倍吗？',
      prompt:'A 首摆初角固定 120°，B 侧初角按变体给出；次摆初角均为 −10°，两杆长各 1 m。预测 B 末端与 A 末端间距首次超过 0.5 m 的步数（1 步 = 0.04 秒）。',
      min:0,max:300,step:1,tolerance:12,horizon:300,zeroLabel:'0 = 300 步（12 秒）内未超过 0.5 m',
      variants:[
        {key:'default',label:'初角差 0.1°',b:120.1,summary:'A = 120°，B = 120.1°（初角差 0.1°）· 次摆均为 −10°'},
        {key:'closer',label:'初角差缩小到 0.01°',b:120.01,summary:'A = 120°，B = 120.01°（初角差缩小十倍至 0.01°）'},
        {key:'counter',label:'反例：初角差为 0°',b:120,summary:'A 与 B 首摆初角都是 120°，初角差 0°'}
      ]
    },
    {
      id:'fish-order',modelId:'fish',name:'鱼群的秩序指标',tag:'群体运动 · P 与 M',unit:'%',
      question:'同向度 P 很高，鱼群就是绕圈吗？',
      prompt:'两组鱼从同一枚随机种子的环形队列出发，A 对齐半径固定 22，B 对齐半径扩大到 115。预测第 120 步 B 侧同向度 P 的整数百分比（0–100）。',
      min:0,max:100,step:1,tolerance:5,horizon:120,zeroLabel:'P × 100 四舍五入后判分。0% 表示 P 小于 0.005',
      variants:[
        {key:'default',label:'种子 42',seed:42,summary:'B 对齐半径 115 · 种子 42 · 76 条鱼，环形起点'},
        {key:'counter',label:'反例：只把种子换成 33',seed:33,summary:'B 对齐半径 115 · 种子 33 · 76 条鱼，环形起点'},
        {key:'mid',label:'第三枚种子：7 号',seed:7,summary:'B 对齐半径仍为 115，随机种子 7'}
      ]
    },
    {
      id:'lorenz-threshold',modelId:'lorenz',name:'蝴蝶何时分家',tag:'洛伦兹吸引子 · 微差放大',unit:'步',
      question:'只差万分之一的起点，何时不再贴着走？',
      prompt:'在 B 组内部，同时积分两条洛伦兹轨道：起点 x 坐标只差 0.0001。预测它们的三维间距首次超过 1 是在第几步（1 步 = 0.1 时间单位）。',
      min:0,max:400,step:1,tolerance:20,horizon:400,zeroLabel:'0 = 400 步（40 时间单位）内未超过 1',
      variants:[
        {key:'default',label:'ρ = 28，近原点出发',b:28,start:'near',summary:'ρ = 28 · 初始点 (1, 1, 1) · 两轨 x 初值相差 0.0001'},
        {key:'west',label:'换起点：从左翼出发',b:28,start:'west',summary:'ρ = 28 不变，只把初始点移到左翼 (-9, -10, 21)'},
        {key:'counter',label:'反例：ρ 降到 16',b:16,start:'near',summary:'起点仍近原点，ρ 从 28 改为 16'}
      ]
    },
    {
      id:'eca-difference',modelId:'eca',name:'一位之差',tag:'一维元胞 · 规则图鉴',unit:'格',
      question:'只改一位，分开的图案还会重合吗？',
      prompt:'257 格中只有中心点亮，边界外恒为 0。A 用规则 90，左右格不同时点亮。B 只翻转一种三格邻域的输出。猜指定那一步有多少格不同，只数当行。',
      min:0,max:65,step:1,tolerance:2,horizon:32,zeroLabel:'0 = 当行完全重合 · 32 步至多影响中央 65 格',
      variants:[
        ecaVariant('default','规则 122 · 第 32 步',122,32),
        ecaVariant('earlier','退一步 · 第 31 步',122,31),
        ecaVariant('edge','改动 001 · 第 32 步',88,32),
        ecaVariant('counter','反例 · 改动 111 · 第 32 步',218,32)
      ]
    },
    {
      id:'eca-witness',modelId:'eca',name:'找证人',tag:'一维元胞 · 隐形开关',unit:'格',
      question:'最少点亮几个格子，才能让两条规则露出差别？',
      prompt:'两侧共用九格种子，盘外恒为 0。让两侧在规定时限内至少一格不同，这颗种子就是证人。先猜最少的初始亮格数，锁定后亲手构造。',
      min:0,max:9,step:1,tolerance:0,horizon:CA.Witness.horizon,zeroLabel:'0 = 全暗的种子就能区分两条规则',
      variants:[
        witnessVariant('default',218,1),witnessVariant('later',218,8),
        witnessVariant('gap',122,1),witnessVariant('single',94,1),witnessVariant('empty',91,1)
      ]
    },
    {
      id:'sand-loss',modelId:'sand',name:'雪崩去了哪里',tag:'沙堆崩落 · 守恒账本',unit:'粒',
      question:'这场雪崩的前 8 步，有多少粒沙越过边界？',
      prompt:'101 × 101 格，每格铺 2 粒，再在 B 侧指定落点堆上 24,000 粒。每 4 粒向四邻各分 1 粒。每步最多倾倒 12 轮，中途不加沙。猜第 8 步结束时累计流失的粒数。',
      min:0,max:44402,step:1,tolerance:100,horizon:8,zeroLabel:'0 表示没有流失。输入整数粒数，存量减少多少就流失多少。',
      variants:[
        {key:'default',label:'近边界 · 开放',b:42,closed:false,summary:'B 向右移 42 格，距右边缘 8 格。越界的沙离开场地。'},
        {key:'counter',label:'反例 · 封闭边界',b:42,closed:true,summary:'B 向右移 42 格，落点不变。边缘向外分出的沙留在原格。'},
        {key:'inward',label:'向中心移 · 开放',b:26,closed:false,summary:'B 向右移 26 格，距右边缘 24 格。越界的沙离开场地。'},
        {key:'closer',label:'更靠边 · 开放',b:44,closed:false,summary:'B 向右移 44 格，距右边缘 6 格。越界的沙离开场地。'}
      ]
    },
    {
      id:'brain-wave',modelId:'brain',name:'会熄灭的波',tag:'三态元胞 · Brian’s Brain',unit:'格',
      question:'第 8 步，波前还有多少个开格？',
      prompt:'只看 B 侧。每步同时更新，关格恰好凑齐指定数量的开邻才会开，八邻含斜角。开格变濒死，濒死格有一步不应期，下一步必关。只数实心青格。',
      min:0,max:323,step:1,tolerance:1,horizon:8,zeroLabel:'0 表示当前没有开格。8 步内最多波及 17 × 19 格。',
      variants:[
        {key:'default',label:'双格波前 · 经典',start:'wave',b:2,summary:'中央两格竖排开启，其余全关。出生需要恰好 2 个开邻。',
          explain:'双格的左右各有两个共同邻居，首步向两侧点亮四格。开过的格子进入不应期，波前不断向外分叉。'},
        {key:'counter',label:'反例 · 多开一格',start:'triple',b:2,summary:'只在双格上方再开一格，变成竖排三格。仍需恰好 2 个开邻。',
          explain:'多开一格反而让中间两侧的关格各有 3 个开邻，错过出生条件。第 7 步只剩两个开格，第 8 步它们进入不应期，第 9 步全关。'},
        {key:'glider',label:'滑翔机 · 加入不应期',start:'glider',b:2,summary:'竖排两个开格，左侧紧贴两个濒死格。仍需恰好 2 个开邻。',
          explain:'背后的两个濒死格即使有两个开邻也只能关，前面的两格同时开启。这四格组成的滑翔机每步向右平移一格。'},
        {key:'one',label:'变体 · 单邻出生',start:'wave',b:1,summary:'恢复竖排两个开格，改为恰好 1 个开邻才出生。',
          explain:'两格的共同邻居现在都无法开启。波从两端向外扩散，形成了另一组分叉。'}
      ]
    },
    {
      id:'fire-sync',modelId:'fire',name:'听见同步',tag:'萤火同步 · 相位分布',unit:'步',
      question:'B 侧第一次同步在第几步？',
      prompt:'看 240 只萤火虫的相位条，也可以听一圈。相位越集中，音越高。猜前 120 步内集中度首次达到 0.90 的步数，没达到就填 0。',
      min:0,max:120,step:1,tolerance:3,horizon:120,zeroLabel:'0 表示在 120 步内没有达到 0.90。所有题目使用种子 42。',
      variants:[
        {key:'default',label:'随机相位 · 共振',start:'apart',b:.85,summary:'相位随机，脉冲强度 0.85。邻居上一步的闪光会推进自己的相位。',
          explain:'分散的小群逐渐合拍。相位条聚成一簇时，平均方向变得清晰，短音也随之升高。'},
        {key:'counter',label:'反例 · 反相双峰',start:'opposite',b:0,summary:'两组各 120 只，起初相差半圈。关闭耦合，各自按固有周期闪光。',
          explain:'两组各有清楚的节拍，但方向相反，平均时几乎相抵。低集中度也可能来自两个有序的群体。'},
        {key:'coupled',label:'双峰 · 打开耦合',start:'opposite',b:.85,summary:'保持相同的两个相位峰，只把脉冲强度从 0 改为 0.85。',
          explain:'领先的一组闪光后，另一组受邻居推动迅速赶上。相同的初态可以有完全不同的后续演化。'},
        {key:'strong',label:'随机相位 · 强耦合',start:'apart',b:1.6,summary:'回到随机相位，保持空间布局和固有周期，把脉冲强度提高到 1.60。',
          explain:'这一组里，早期闪光引发的推进足以让许多邻居相继越过阈值，迅速形成一簇。'}
      ]
    },
    {
      id:'arrow-turn',name:'沿路带回一支箭',tag:'双曲城市 · 平行移动',unit:'度',
      question:'回到 A 时，箭头转了几度？',
      prompt:'箭头起初朝右。沿每条边保持它与前进切线的夹角，过拐角时箭不跟着转。猜回到 A 时的方向和转角大小，四舍五入到整数度。',
      min:-180,max:180,step:1,tolerance:3,horizon:120,
      zeroLabel:'顺时针填负数，逆时针填正数，方向不变填 0。可点方向按钮换符号。',
      variants:[
        {key:'default',label:'双曲 · 标准三角形',summary:'曲率 −1。沿 A(−1,1) → B(1,1) → C(0,3) → A 逆时针走。',
          explain:'双曲平面上逆时针围住一片区域，箭头会顺时针偏转。转角绝对值与三角形角亏相等。'},
        {key:'reverse',label:'双曲 · 反向走',summary:'同一三角形，改走 A(−1,1) → C(0,3) → B(1,1) → A。',
          explain:'沿 A → C → B → A 顺时针走，箭头在每条弧上跟随切线转动。三段累加后，箭头偏向出发方向的逆时针一侧。'},
        {key:'counter',label:'对照 · 欧氏平面',summary:'在欧氏平面沿直线走 A(−1,1) → B(1,1) → C(0,3) → A，顶点和走向与标准三角形相同。',
          explain:'每条直线上的箭都保持原方向，拐角也不旋转。这里曲率为零，围住面积也不会产生净转角。'},
        {key:'square',label:'双曲 · 四边形',summary:'依次经过 A(−1,1)、B(1,1)、C(1,3)、D(−1,3)，再回 A。',
          explain:'沿对角线可以分成两个三角形。四边形的角亏是 360° 减去内角和，等于两个三角形的角亏之和。'},
        {key:'high',label:'双曲 · 上移一格',summary:'保持坐标宽高，把标准三角形上移到 A(−1,2)、B(1,2)、C(0,4)，仍逆时针走。',
          explain:'上半平面越高，同样的坐标间距对应的双曲距离越短。围住的双曲面积和角亏都减小。'},
        {key:'back',label:'双曲 · 原路折返',summary:'从 A(−1,1) 沿测地线到 B(1,1)，再沿同一条弧走回 A。',
          explain:'返程恰好撤销去程的平行移动。箭头在折返点保持方向，和人的转身无关。'}
      ]
    },
    {
      id:'walk-return',modelId:'random-walk',name:'第四步才回家',tag:'随机游走 · 回返概率',unit:'条',
      question:'同样的 16 条路径，换一个回家的条件会数出几条？',
      prompt:'从 0 出发，每步独立地向左或向右走一格，概率各为一半。列出所有 16 条四步路径。按本题条件计数，每条最多算一次。出发时在家不算返回。',
      min:0,max:16,step:1,tolerance:0,horizon:4,zeroLabel:'填 0 到 16 的整数。0 表示没有路径符合条件。',
      variants:[
        {key:'default',label:'第 4 步 · 首次回家',event:'first',at:4,measure:'本步首次回家',
          summary:'第 4 步才第一次回到 0。更早回过家的路径不算。',
          explain:'前两步必须同向，否则已经回过家。接下来两步只能一起反向。逐条看，只有 ←←→→ 和 →→←← 符合。'},
        {key:'home',label:'第 4 步 · 此刻在原点',event:'home',at:4,measure:'此刻在原点',
          summary:'只看第 4 步的位置是否为 0，之前有没有回过家都可以。',
          explain:'要回到 0，四步中必须恰有两步向右。从四个位置中选两个放右箭头，共有 4 × 3 ÷ 2 = 6 种。'},
        {key:'ever',label:'前 4 步 · 至少回来一次',event:'ever',at:4,measure:'至今回过家',
          summary:'第 1 到 4 步中至少一次回到 0。之后再离开也算。',
          explain:'前两步反向，后两步随意，有 8 条。前两步同向的路径里，只有连续两步折返才来得及回家，再加 2 条。'},
        {key:'counter',label:'反例 · 第 3 步首次回家',event:'first',at:3,measure:'本步首次回家',
          summary:'仍然数这 16 条四步路径，只看第 3 步能否第一次回到 0。',
          explain:'走一步就切换一次奇偶性。第 3 步的位置必为奇数，不可能是 0。二维、三维的坐标和也遵守这个规律。'}
      ]
    },
    {
      id:'l-system-count',modelId:'l-system',name:'折线的两端',tag:'L 系统 · 分形文法',unit:'段',
      question:'反复改写后，有多少段，或两端相距多远？',
      prompt:'公理是第 0 代。每代把所有 F 同时替换成 F+F--F+F，步长从 81 开始，每代除以 3。F 向前画线，+ 左转，− 右转。按选中的题目预测。',
      min:0,max:1000,step:1,tolerance:0,horizon:4,zeroLabel:'填 0 到 1000 的整数。端点距离四舍五入到整数，重合时填 0。',
      variants:[
        {key:'default',label:'科赫 · 第 4 代段数',axiom:'F',angle:60,at:4,event:'count',summary:'公理 F，转角 60°。第 4 代共画了多少段？'},
        {key:'earlier',label:'科赫 · 第 3 代段数',axiom:'F',angle:60,at:3,event:'count',summary:'公理 F，转角 60°。第 3 代共画了多少段？'},
        {key:'distance',label:'科赫 · 第 4 代端距',axiom:'F',angle:60,at:4,event:'distance',unit:'单位',summary:'公理 F，转角 60°。第 4 代两端的直线距离是多少？'},
        {key:'closed',label:'三边雪花 · 60°',axiom:'F--F--F',angle:60,at:2,event:'distance',unit:'单位',summary:'公理 F--F--F，每个 − 右转 60°。第 2 代两端相距多远？'},
        {key:'counter',label:'反例 · 只改转角',axiom:'F--F--F',angle:45,at:2,event:'distance',unit:'单位',summary:'公理 F--F--F，每个 − 右转 45°。第 2 代两端相距多远？'}
      ]
    },
    {
      id:'prime-count',modelId:'prime-spiral',name:'斜线上的质数',tag:'乌拉姆螺旋 · 数论',unit:'个',
      question:'给定一组整数，其中有多少个质数？',
      prompt:'中心为 1，向右写 2，逆时针逐圈展开。按题目数出质数个数，包含范围的两个端点。选对角线时，数穿过中心的整条线。',
      min:0,max:121,variantMax:primeTotal,step:1,tolerance:0,horizon:20,zeroLabel:'预测不能超过所选整数的总数。',
      variants:[
        {key:'default',label:'1 到 100',event:'all',limit:100,summary:'从 1 到 100，质数有几个？'},
        {key:'square',label:'1 到 121',event:'all',limit:121,summary:'写满 11 × 11 方阵，1 到 121 有几个质数？'},
        {key:'rise',label:'↗ 右上对角线',event:'rise',limit:121,summary:'1 到 121 中，左下至右上的 11 个数里有几个质数？'},
        {key:'fall',label:'↘ 右下对角线',event:'fall',limit:121,summary:'1 到 121 中，左上至右下的 11 个数里有几个质数？'},
        {key:'euler',label:'欧拉 · 前 40 项',event:'euler',limit:39,summary:'n 从 0 到 39，n² + n + 41 的 40 个值里有几个质数？'},
        {key:'counter',label:'反例 · 再多一项',event:'euler',limit:40,summary:'n 从 0 到 40，n² + n + 41 的 41 个值里有几个质数？'}
      ]
    },
    {
      id:'network-cut',modelId:'network-bridge',name:'哪条边会断网',tag:'图论 · 网络断边',unit:'号',
      question:'删除一条边，哪些节点还能相互到达？',
      prompt:'图中每条边都可双向通行，每条边计一步。断网指删除后连通分量增多。选边题填选项编号，0 表示都不会断网。',
      min:0,max:5,step:1,tolerance:0,horizon:1,zeroLabel:'按题目预测。',
      variantMax:v=>v.event==='which'?3:v.event==='distance'?5:1,
      variants:[
        {key:'default',label:'双三角 · 选边',event:'which',b:6,unit:'号',summary:'哪条边单独删去会断网？1 选 1–2，2 选 3–4，3 选 5–6，都不会填 0。'},
        {key:'counter',label:'反例 · 增加一条边',event:'which',b:7,unit:'号',summary:'加上 2–5 后，哪条边单独删去会断网？1 选 1–2，2 选 3–4，3 选 5–6，都不会填 0。'},
        {key:'ring',label:'六点环 · 删边',event:'split',b:0,at:1,unit:'',summary:'完整六点环删掉 1–2，会断网吗？会填 1，否则填 0。'},
        {key:'open',label:'开口环 · 再删一条',event:'split',b:8,at:1,unit:'',summary:'六点环已缺 4–5，再删掉 1–2，会断网吗？会填 1，否则填 0。'},
        {key:'distance',label:'六点环 · 绕行',event:'distance',b:0,at:1,unit:'步',summary:'六点环删去 1–2 后，1 到 3 的最短路径有几步？'},
        {key:'other',label:'六点环 · 换一条边',event:'distance',b:0,at:2,unit:'步',summary:'六点环删去 4–5 后，1 到 3 的最短路径有几步？'}
      ]
    },
    {
      id:'mobius-cut',modelId:'mobius',name:'纸带剪开有几条',tag:'拓扑 · 莫比乌斯带',unit:'条',
      question:'沿着纸带剪到闭合，得到几条带，各扭了几次？',
      prompt:'把纸条两端按题目扭好粘牢。沿虚线剪，始终保持离边的距离，直到回到起点。按本题要求猜条数或每条带的半扭转数。',
      min:0,max:8,step:1,tolerance:0,horizon:120,zeroLabel:'按题目预测。',
      variantMin:v=>v.event==='count'?1:0,variantMax:v=>v.event==='count'?3:8,
      variants:[
        {key:'default',label:'半扭 · 猜条数',event:'count',b:1,cut:'center',summary:'扭 180°，沿中线剪开，最后有几条带？'},
        {key:'counter',label:'反例 · 整扭',event:'count',b:2,cut:'center',summary:'扭 360°，沿中线剪开，最后有几条带？'},
        {key:'ring',label:'普通圆环',event:'count',b:0,cut:'center',summary:'纸带不扭，沿中线剪开，最后有几条带？'},
        {key:'third',label:'偏心剪 · 1/3',event:'count',b:1,cut:'third',summary:'扭 180°，从距边 1/3 带宽处剪到闭合，最后有几条带？'},
        {key:'turns',label:'半扭 · 猜扭转',event:'turns',unit:'次半扭',b:1,cut:'center',summary:'扭 180°，沿中线剪开，所得每条带有几次半扭？'},
        {key:'full',label:'整扭 · 猜扭转',event:'turns',unit:'次半扭',b:2,cut:'center',summary:'扭 360°，沿中线剪开，所得每条带有几次半扭？'}
      ]
    }
  ].map(card=>Object.freeze(card));
  const byId=new Map(cards.map(c=>[c.id,c]));

  // 仅用于配对的三组条件。保持旧版入口及其变体键不变。
  const companions={
    'life-split':{...byId.get('life-split').variants.find(v=>v.key==='six'),key:'six-same',
      label:'六邻居 · 同规则对照',ruleB:'B3/S23',summary:'9 × 9 固定边界 · 上下两组三连格 · A 和 B 都用 B3/S23。'},
    'eca-difference':ecaVariant('edge31','改动 001 · 第 31 步',88,31),
    'walk-return':{key:'ever3',label:'前 3 步 · 至少回来一次',event:'ever',at:3,measure:'至今回过家',
      summary:'仍然数这 16 条四步路径。前三步内至少一次回到 0，之后又离开也算。',
      explain:'前三步中只有第 2 步可能回家。前两步反向有两种走法，后两步各有两个选择，共 2 × 2 × 2 条。'}
  };

  // 描述实验输入，不把答案、解释或轨迹放进追问预告。每组必须恰有一个输入不同。
  const pairs={
    'life-split':{
      next:{default:'counter',counter:'default',six:'six-same'},
      ask:v=>'B 用 '+v.ruleB+'，两侧会在第几代首次出现不同？',
      inputs:v=>({'初态':v.six?'9 × 9 上下两组三连格':'13 × 13 五格斜角','边界':'固定','规则 A':v.ruleA,'规则 B':v.ruleB}),
      lesson:'同一起点使用相同规则会逐格一致。换成 HighLife 后，还要等六邻出生条件出现才能分叉。'
    },
    'pendulum-split':{
      next:{default:'closer',closer:'default',counter:'default'},
      ask:v=>'B 从 '+v.b+'° 出发，两只摆的末端间距第几步首次超过 0.5 m？',
      inputs:v=>({'A 初角':'120°','次摆':'−10°','距离阈值':'0.5 m','B 初角':v.b+'°'}),
      lesson:v=>v.key==='counter'?'相同初角产生同一条轨迹。只改变一侧的初角，运动中的微差就可能逐渐放大。':
        '把初角差从 0.1° 缩小到 0.01°，这组双摆的分离时间推迟了，却没有变成原来的十倍。'
    },
    'fish-order':{
      next:{default:'counter',counter:'default',mid:'counter'},
      ask:v=>'换成种子 '+v.seed+'，第 120 步 B 侧同向度 P 约为百分之几？',
      inputs:v=>({'队列':'76 条鱼环形出发','B 半径':'115','取样':'第 120 步的 P','种子':v.seed}),
      lesson:'对齐半径相同，环形队列也能走向不同的秩序。对照 P 和 M，不能凭一次高分断定每次都同向。'
    },
    'lorenz-threshold':{
      next:{default:'counter',counter:'default',west:'default'},
      ask:v=>'ρ = '+v.b+'，从近原点出发，两轨间距第几步首次超过 1？',
      inputs:v=>({'初始微差':'0.0001','距离阈值':'1','起点':v.start==='west'?'左翼':'近原点','ρ':v.b}),
      lesson:v=>v.key==='west'?'ρ 和微差都相同，换一个出发位置就改变了暂态，越过阈值的时间也随之改变。':
        '起点和微差相同，改变 ρ 就可能让两条近邻轨道在整个观察期内都没有越线。'
    },
    'eca-difference':{
      next:{default:'counter',counter:'default',edge:'default',earlier:'edge31'},
      ask:v=>'只翻转 '+v.pattern+' 的输出，第 '+v.at+' 步这一行有多少格不同？',
      inputs:v=>({'起点':'257 格中央单点','规则 A':'90','取样':'第 '+v.at+' 步','B 翻转的邻域':v.pattern}),
      lesson:'同样只翻一位，有些邻域从未出现，有些改动会扩散，有些差异还会消失。只看这一行不能断定两条规则等价。'
    },
    'eca-witness':{
      next:{default:'later',later:'default',gap:'default',single:'default',empty:'default'},
      ask:v=>'要让规则 '+v.a+' 与 '+v.b+' 在'+(v.limit===1?'首步':' 8 步内')+'分开，种子最少要点亮几格？',
      inputs:v=>({'棋盘':'九格固定零边界','规则 A':v.a,'规则 B':v.b,'时限':v.limit===1?'首步':'8 步内'}),
      lesson:v=>v.b===218?'首步取决于种子能直接摆出什么邻域。允许等待时，后续演化也能凑出目标邻域。':
        '同样要求首步出现差异，最少亮格数取决于被翻转的三格邻域中有几个 1。'
    },
    'sand-loss':{
      next:{default:'counter',counter:'default',inward:'default',closer:'default'},
      ask:v=>'换成这组条件，'+(v.closed?'封闭':'开放')+'场地前 8 步累计流失多少粒沙？',
      inputs:v=>({'堆沙':'24,000 粒','观察':'前 8 步','落点':'右移 '+v.b+' 格','边界':v.closed?'封闭':'开放'}),
      lesson:v=>v.b===42?'封闭边界把向外分出的沙留在原格。沙仍然在移动，累计流失却能保持为零。':
        '边界保持开放，落点到边缘的距离改变了沙粒到达边缘的时间。短期零流失也可能发生在开放场地。'
    },
    'brain-wave':{
      next:{default:'counter',counter:'default',glider:'default',one:'default'},
      ask:v=>'从竖排'+(v.start==='triple'?'三格':'双格')+'出发，第 8 步还有多少个开格？',
      inputs:v=>({'边界':'环绕','取样':'第 8 步','出生开邻数':v.b,'初态':({wave:'竖排双格',triple:'竖排三格',glider:'双格加两格濒死'})[v.start]}),
      lesson:'出生要求邻居数恰好相符。初态多一格、遇到不应期或改变出生条件，都可能改变波前。'
    },
    'fire-sync':{
      next:{default:'strong',strong:'default',counter:'coupled',coupled:'counter'},
      ask:v=>'脉冲强度改为 '+v.b.toFixed(2)+'，集中度第几步首次达到 0.90？',
      inputs:v=>({'种子':'42','初相位':v.start==='apart'?'随机':'反相双峰','阈值':'0.90','脉冲强度':v.b.toFixed(2)}),
      lesson:'相同初相位下，脉冲会改变追赶速度。判分取原始集中度第一次达到 0.90 的步数，未达标的 0 不代表第 0 步同步。'
    },
    'arrow-turn':{
      next:{default:'reverse',reverse:'default',counter:'default',square:'default',high:'default',back:'default'},
      ask:v=>'沿 '+(v.key==='reverse'?'A → C → B → A':'A → B → C → A')+' 走，箭头的带符号转角是多少度？',
      inputs:v=>{
        const p=window.MV.transport.preset(v.key);
        return {'初始箭头':'朝右','平面':p.flat?'欧氏':'双曲','路径':({triangle:'三角形',square:'四边形',back:'原路折返'})[p.shape],
          '起点高度':p.height,'走向':p.reverse?'反向':'正向'};
      },
      lesson:v=>v.key==='default'||v.key==='reverse'?'同一闭路反走，围住的面积不变，带符号转角恰好变号。':
        v.key==='counter'?'顶点坐标和走向相同，曲率改变了平行移动。欧氏平面上绕一圈净转角为零。':
        '双曲平面上的净转角取决于有向面积。改变路径或高度会改变面积，原路折返不围住面积。'
    },
    'mobius-cut':{
      next:{default:'counter',counter:'default',ring:'default',third:'default',turns:'full',full:'turns'},
      ask:v=>v.summary,
      inputs:v=>({'半扭转数':v.b,'剪线':CA.mobius.position(v.cut),'预测':v.event==='count'?'条数':'每条的半扭转数'}),
      lesson:v=>v.cut==='third'?'同一个接缝，只有中线对上自己。偏心剪会走到另一侧，留下中间一条带。':
        '半扭转数的奇偶决定中线两半是否交换。两条带能否分开拿走，还要看中心线是否互锁。'
    },
    'network-cut':{
      next:{default:'counter',counter:'default',ring:'open',open:'ring',distance:'other',other:'distance'},
      ask:v=>v.event==='which'?'三个选项中哪条边单独删去会断网？':v.event==='split'?'删掉 1–2 后会断网吗？':v.summary,
      inputs:v=>v.event==='which'?{'图形':'双三角','候选':'1–2、3–4、5–6','另加 2–5':v.b===7?'是':'否'}:
        v.event==='split'?{'图形':'六点环','删除':'1–2','预先去掉 4–5':v.b===8?'是':'否'}:
        {'图形':'六点环','最短路':'1 → 3','删除':v.at===1?'1–2':'4–5'},
      lesson:v=>v.event==='which'?'同一条 3–4 看起来连接两团。增加 2–5 后出现绕路，它就不再是桥。':
        v.event==='split'?'六点环可绕行，缺一条边后变成路径，剩余每条边都是桥。':'两次删边都保持连通，最短路径却可能变长。'
    },
    'prime-count':{
      next:{default:'square',square:'default',rise:'fall',fall:'rise',euler:'counter',counter:'euler'},
      ask:v=>v.summary,
      inputs:v=>v.event==='euler'?{'函数':'n² + n + 41','起点':0,'n 上限':v.limit}:
        {'中心':1,'范围':'1 到 '+v.limit,'取样':({all:'全部',rise:'↗ 对角线',fall:'↘ 对角线'})[v.event]},
      lesson:v=>v.event==='euler'?'前 40 项都是质数。多取一项，n = 40 时得到 41²。连续命中不能保证下一项也是质数。':
        v.event==='all'?'上限从 100 增至 121，新增 101、103、107、109、113 五个质数。':
        '两条对角线长度相等，右下方向却经过一串奇数的平方。相同的分母可以对应不同的质数密度。'
    },
    'l-system-count':{
      next:{default:'earlier',earlier:'default',distance:'default',closed:'counter',counter:'closed'},
      ask:v=>v.summary,
      inputs:v=>({'公理':v.axiom,'规则':'F → F+F--F+F','步长':'81 / 3ⁿ','转角':v.angle+'°','代数':v.at,'读数':v.event==='count'?'段数':'端点距离'}),
      lesson:v=>v.axiom==='F'?'每代段数乘四，步长除以三，60° 时两端间的直线距离保持不变。':
        '改转角不改变符号串。相同数量的线段以不同方向拼接，闭合性会改变。'
    },
    'walk-return':{
      next:{default:'home',home:'default',ever:'home',counter:'ever3'},
      ask:v=>'走到第 '+v.at+' 步，16 条路径中有多少条满足「'+v.measure+'」？',
      inputs:v=>({'路径':'一维公平四步的 16 条','取样':'第 '+v.at+' 步','统计问题':v.measure}),
      lesson:v=>v.at===3?'奇数步不能回到原点。第 2 步回家、第 3 步又离开的路径，仍符合「至今回过家」。':
        v.event==='ever'?'第 4 步在原点的路径都回过家。另有一些路径第 2 步回来，后来又离开了。':
        '第 4 步在原点的路径里，有些第 2 步就回过家。只数首次回家时，要去掉这些重复返回的路径。'
    }
  };

  function pair(cardId,key){
    const card=byId.get(cardId);
    const source=card?.variants.find(v=>v.key===key);
    if(!source)throw Error('未知挑战卡或变体。');
    const spec=pairs[cardId],next=spec.next[key];
    const target=card.variants.find(v=>v.key===next)??companions[cardId];
    check(target&&target.key===next);
    const a=spec.inputs(source),b=spec.inputs(target);
    const fields=Object.keys(a),diff=fields.filter(k=>a[k]!==b[k]);
    check(diff.length===1);
    const variable=diff[0];
    const fixed=fields.filter(k=>k!==variable).map(k=>k+' '+a[k]).join(' · ');
    const change=variable+' '+a[variable]+' → '+b[variable];
    return {card,source,target,preview:{variable,fixed,change},ask:spec.ask,lesson:spec.lesson};
  }

  const followUpPlan=(id,key='default')=>pair(id,key).preview;
  function followUp(id,key='default'){
    const {card,source,target,ask,lesson}=pair(id,key);
    const session=buildSession(card,target,()=>typeof lesson==='function'?lesson(source):lesson);
    session.question=ask(target);
    return session;
  }

  const sessions={
    'life-split':lifeSession,'pendulum-split':pendulumSession,'fish-order':fishSession,
    'lorenz-threshold':lorenzSession,'eca-difference':ecaSession,'eca-witness':witnessSession,
    'sand-loss':sandSession,'brain-wave':brainSession,'fire-sync':fireSession,'arrow-turn':arrowSession,
    'walk-return':walkSession,'l-system-count':grammarSession,'prime-count':primeSession,'network-cut':networkSession,'mobius-cut':mobiusSession
  };

  function create(cardId,variantKey) {
    const card=byId.get(cardId);
    if(!card)throw Error('未知挑战卡。');
    const variant=card.variants.find(v=>v.key===(variantKey||'default'));
    if(!variant)throw Error('该挑战卡没有这个变体。');
    return buildSession(card,variant);
  }
  function buildSession(card,variant,review){
    const session=sessions[card.id](card,variant);
    const evaluate=session.evaluate.bind(session);
    let cache=null;
    session.evaluate=()=>{
      if(!cache){
        cache=evaluate();
        if(review)cache.lesson=review();
      }
      return cache;
    };
    return session;
  }

  function serialize({cardId,variantKey='default',senderGuess=null,note='',followUp}) {
    const card=byId.get(cardId);
    if(!card)throw Error('未知挑战卡。');
    const variant=card.variants.find(v=>v.key===variantKey);
    if(!variant)throw Error('未知挑战变体。');
    if(senderGuess!==null&&!validGuess(card,senderGuess,variant))throw Error('预测值超出允许范围或步长不正确。');
    if(typeof note!=='string'||note.length>MAX_NOTE)throw Error(`附言请控制在 ${MAX_NOTE} 字以内。`);
    check(followUp===undefined||typeof followUp==='boolean');
    return JSON.stringify({format:FORMAT,version:VERSION,card:cardId,variant:variantKey,guess:senderGuess,note,followUp},null,2);
  }

  function read(text) {
    if(typeof text!=='string'||!text.trim()||text.length>MAX_TEXT)throw Error('挑战 JSON 文本不能为空，最多 '+MAX_TEXT+' 个字符。');
    let f;
    try{f=JSON.parse(text);}catch{throw Error('JSON 无法解析，已保留当前挑战。');}
    check(f&&typeof f==='object'&&!Array.isArray(f)&&keys.every(k=>Object.hasOwn(f,k)));
    const paired=Object.hasOwn(f,'followUp');
    check(Object.keys(f).length===keys.length+Number(paired)&&(!paired||typeof f.followUp==='boolean'));
    check(f.format===FORMAT&&f.version===VERSION);
    const card=byId.get(f.card);
    const variant=card?.variants.find(v=>v.key===f.variant);
    check(variant);
    if(f.guess!==null)check(validGuess(card,f.guess,variant));
    check(typeof f.note==='string'&&f.note.length<=MAX_NOTE);
    const data={cardId:f.card,variantKey:f.variant,senderGuess:f.guess,note:f.note};
    if(paired)data.followUp=f.followUp;
    return data;
  }

  CA.Challenge={cards,create,followUpPlan,followUp,serialize,read,validGuess};
})(window.CA=window.CA||{});
