/** 实验台、参数地图和挑战共用三态色标。濒死格另用空心框区分。 */
(function(CA){
  'use strict';
  const {ON,DYING,OFF}=CA.brain;
  const $=key=>document.getElementById('brain-'+key);
  function grid(g,f,{size,x,y,z,offset=0,count=size,next}){
    const extent=count*z;
    g.fillStyle='#0b1928';g.fillRect(x,y,extent,extent);
    if(z>=4){
      g.beginPath();
      for(let i=1;i<count;i++){
        const d=i*z;
        g.moveTo(x+d,y);g.lineTo(x+d,y+extent);
        g.moveTo(x,y+d);g.lineTo(x+extent,y+d);
      }
      g.lineWidth=.7;g.strokeStyle=z<7?'#162b3b':'#203747';g.stroke();
    }
    const gap=z>=4?z*.1:0,d=z-gap*2;
    for(let row=0;row<count;row++)for(let col=0;col<count;col++){
      const i=(offset+row)*size+offset+col,state=f.cells[i];
      const u=x+col*z+gap,v=y+row*z+gap;
      if(state===ON){
        g.fillStyle='#6ff2ce';g.fillRect(u,v,d,d);
        if(z>=6){
          g.fillStyle='#cbfff0';g.fillRect(u+d*.23,v+d*.23,d*.54,d*.54);
        }
      }else if(state===DYING){
        g.fillStyle='#b298ff';g.fillRect(u,v,d,d);
        if(z>=2){
          g.fillStyle='#382e5c';g.fillRect(u+d*.2,v+d*.2,d*.6,d*.6);
        }
      }else if(next?.[i]===ON){
        g.fillStyle='#ffca72';
        g.fillRect(u,v+d*.38,d,d*.24);g.fillRect(u+d*.38,v,d*.24,d);
      }
    }
    g.strokeStyle='#426078';g.lineWidth=1;g.strokeRect(x,y,extent,extent);
  }
  function draw({g,w,h},s,f,side,view,p){
    g.fillStyle='#08131f';g.fillRect(0,0,w,h);
    const [x,y]=p.screen(-.5,-.5);
    const next=view.layer===1?CA.brain.preview(f,s.config,s.t,side):null;
    grid(g,f,{size:s.spec.size,x,y,z:p.z,next});
  }
  const pens=[['on',ON],['dying',DYING],['off',OFF]];
  class Controls{
    constructor(fields){
      this.fields=fields;
      const lab=fields.lab;
      for(const [id,value] of pens)$(id).onclick=()=>{
        fields.v.pen=value;
        fields.mode(true);
      };
      for(const [key,label] of Object.entries(CA.models.get('brain').labels))
        $('pattern').add(new Option(label,key));
      $('pattern').onchange=()=>this.seed($('pattern').value);
      $('boundary').onclick=()=>lab.update({wrap:!lab.study.config.wrap});
      $('challenge').onclick=()=>lab.app.challenges.open('brain-wave');
    }
    seed(start,seed=this.fields.lab.study.config.seed){
      const lab=this.fields.lab;
      lab.install(lab.study.change({start,seed,events:[]}),0);
      if(start==='empty')this.fields.mode(true);
    }
    draw(c,v){
      $('pattern').value=c.start;
      $('boundary').textContent=c.wrap?'环绕边界':'固定关边界';
      $('boundary').setAttribute('aria-pressed',String(c.wrap));
      for(const [id,value] of pens)$(id).setAttribute('aria-pressed',String(v.seed&&(v.pen??ON)===value));
    }
  }
  CA.brainView={grid,draw,Controls};
})(window.CA=window.CA||{});
