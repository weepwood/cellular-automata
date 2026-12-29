(function (CA) {
  'use strict';
  const $ = id=>document.getElementById(id);
  const colors = ['#6feabd','#89bcff'];
  const questions = {
    six:'走一步，观察中心格为何只在一侧出生。',
    blinker:'走两步，闪烁器能否回到原来的方向？',
    gosper:'走 30 步，观察枪体是否复原、是否射出滑翔机。',
    current:'使用主棋盘当前帧和边界。更换规则会从副本起点重算。'
  };

  class CompareView {
    constructor(app) {
      this.app = app;
      this.views = ['a','b'].map((side,i)=>{
        const menu = $('rule-'+side);
        for (const [name,rule] of [['生命游戏','B3/S23'],['HighLife','B36/S23'],
          ['Seeds','B2/S'],['昼夜','B3678/S34678']]) {
          menu.add(new Option(name+' · '+rule,rule));
        }
        menu.value = i ? 'B36/S23' : 'B3/S23';
        menu.onchange = ()=>this.reset();
        $('see-'+side).onclick = ()=>{
          $('compare').classList.toggle('side-b',!!i);
          $('see-a').setAttribute('aria-pressed', String(!i));
          $('see-b').setAttribute('aria-pressed', String(!!i));
          this.resize();
        };
        const view = new CA.Renderer($('view-'+side));
        view.canvas.onclick = e=>{
          const {x,y} = view.eventToCell(e);
          if (!this.model.sides[i].auto.grid.inBounds(x,y)) return;
          this.app.pause();
          this.model.x = x;
          this.model.y = y;
          this.app.render();
        };
        return view;
      });
      $('task').onchange = ()=>this.select();
    }

    enter() {
      const binary = this.app.automaton.rule instanceof CA.LifeGameRule;
      $('use-current').disabled = !binary;
      if (binary) {
        const rule = this.app.automaton.rule.config.rule;
        for (const menu of [$('rule-a'),$('rule-b')]) {
          if (![...menu.options].some(o=>o.value===rule)) {
            menu.add(new Option('自定义 · '+rule,rule));
          }
        }
      }
      if (!this.model || $('task').value === 'current') {
        if (!binary) $('task').value = 'six';
        this.select();
      } else this.resize();
    }

    select() {
      const task = $('task').value;
      this.seed = CA.comparisonSeed(task,this.app.automaton);
      if (task==='current') $('rule-a').value = this.app.automaton.rule.config.rule;
      $('question').textContent = questions[task];
      this.reset();
    }

    reset() {
      this.app.pause();
      this.model = new CA.Comparison(this.seed,$('rule-a').value,$('rule-b').value);
      this.resize();
    }

    resize() {
      for (const view of this.views) view.resize(this.seed.width,this.seed.height);
      this.app.render();
    }

    draw() {
      const m = this.model;
      const {width} = this.seed;
      m.sides.forEach((t,i)=>{
        const side = i?'b':'a', view = this.views[i];
        $('pop-'+side).textContent = t.frames[t.index].population;
        const info = m.explain(t);
        $('reason-'+side).textContent = (info.predict?'下一代':'上一代')+' · '+info.neighbors+
          ' 个活邻居 · '+info.condition+(info.result?' 命中，':' 未命中，')+info.outcome;
        if (view.width<=1) return;
        view.draw(t.auto.grid,[null,colors[i]]);
        const {ctx,cellSize:s,x,y} = view;
        if (m.diff) {
          ctx.strokeStyle = '#ffce70';
          ctx.lineWidth = Math.min(3,Math.max(1,s/10));
          for (let k=0;k<m.mask.length;k++) {
            if (m.mask[k]) ctx.strokeRect(x+k%width*s,y+Math.floor(k/width)*s,s,s);
          }
        }
        const inset = Math.min(5,s*.2);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x+m.x*s+inset,y+m.y*s+inset,s-2*inset,s-2*inset);
      });
      $('diff').textContent = '差异 '+m.diff+' 格';
      $('inspect').textContent = '点选格子 ('+m.x+', '+m.y+') · '+(this.seed.wrap?'环绕':'固定边界');
      this.graph();
    }

    graph() {
      const series = this.model.sides.map(t=>t.frames.slice(0,t.index+1));
      const canvas = $('curve');
      const {width,height} = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const ctx = canvas.getContext('2d');
      const max = Math.max(1,...series.flat().map(f=>f.population));
      const a = series[0];
      $('curve-range').textContent = '活格数 · '+a[0].generation+'–'+a[a.length-1].generation+' 代';
      canvas.width = Math.round(width*dpr);
      canvas.height = Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      series.forEach((frames,i)=>{
        ctx.strokeStyle = ctx.fillStyle = colors[i];
        ctx.lineWidth = 2;
        ctx.setLineDash(i?[4,4]:[]);
        ctx.beginPath();
        frames.forEach(({population},j)=>{
          const x = 4+(width-8)*j/Math.max(frames.length-1,1);
          const y = height-5-(height-10)*population/max;
          ctx.lineTo(x,y);
          if (j === frames.length-1) ctx.fillRect(x-2,y-2,4,4);
        });
        ctx.stroke();
      });
    }
  }
  CA.CompareView = CompareView;
})(window.CA = window.CA || {});
