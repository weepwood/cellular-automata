/** 以朝向、俯仰和侧倾为局部坐标系。躯干截环、鱼鳍、鸟翼均在投影前变形。 */
(function(CA){
  'use strict';
  const {sin,cos,PI}=Math;
  const paints=[
    ['#ff8d42','#f25928','#a32c23','#ffd994','#fff6c7','#fffdf3'],
    ['#fac849','#f26e24','#cf491c','#fce490','#fff6dc','#fffbe5'],
    ['#e0f8f4','#8acdd6','#386881','#ecfbf1','#fffdf0','#ffffff'],
    ['#ffede0','#ffa347','#aa341a','#fff6b9','#fbf7fa','#ffffff']
  ];
  const wing=['#2f435c','#18263c','#0e1c34','#617185','#b9c8cb','#f3dfca'];
  function animal(g,p,x,y,z,angle,tilt,bank,k,phase,fish,id,detail){
    const a=cos(angle),b=sin(angle),c=cos(tilt),s=sin(tilt),u=cos(bank),v=sin(bank);
    // 翼展方向与前进方向正交。所有局部顶点共用同一组正交基。
    const vertex=(l,w,h)=>{
      const q=w*u-h*v,r=w*v+h*u,m=l*c-r*s;
      return p.screen(x+k*(m*a-q*b),y+k*(m*b+q*a),z+k*(l*s+r*c));
    };
    const faces=[];
    const face=(color,...pts)=>{
      let depth=0;
      for(const pt of pts)depth+=pt[2];
      faces.push({pts,color,depth:depth/pts.length});
    };
    const tone=fish?paints[id%4]:wing;
    const flex=sin(phase);
    if(fish){
      const tail=3.5*flex;
      const root=vertex(-6.4,tail*.47,0),tip=vertex(-9.8,tail,.2);
      for(const sign of [-1,1]){
        const end=vertex(-12.7,tail*1.13,sign*3.7);
        face(tone[1],root,end,tip);
        face(tone[3],root,vertex(-9.3,tail*.86,sign*2.8),end);
        face(tone[1],vertex(4.4,sign*1.1,0),vertex(-1,sign*5,-1.7),vertex(.4,sign*1.7,-1));
        face(tone[3],vertex(3,sign*1.6,0),vertex(-1,sign*5,-1.7),vertex(1.3,sign*2.2,-.6));
      }
      face(tone[1],vertex(-4,0,1),vertex(-2,.4,4.1),vertex(3,0,1.8));
    }else{
      for(const side of [-1,1]){
        const joint=vertex(1.9,side*1.2,.6);
        const elbow=vertex(2.3,side*(6.5-.7*flex),.8+flex*4.3);
        const wrist=vertex(.3,side*(10-.9*flex),.9+6.4*flex);
        const aft=vertex(-2.9,side*4.2,flex*2.2);
        const prior=vertex(-2.1,side*.8,.1);
        const tip=vertex(-5.4,side*(14-1.6*flex*flex),1+8.8*flex+2*sin(phase-.9));
        face('#334966',joint,elbow,aft,prior);
        face('#23344e',elbow,wrist,aft);
        face('#15243d',wrist,tip,aft);
        face('#78879b',joint,elbow,vertex(.7,side*5.1,1.2+flex*3.4));
        if(detail)for(let j=0;j<5;j++){
          const m=j/5;
          face(j%2?'#192941':'#263957',elbow,
            vertex(-4.3-m,side*(5+8*m),.5+flex*(2.4+6*m)+m*sin(phase-.9)),
            vertex(-3,side*(4+8*m),flex*(2+6*m)));
        }
        face('#13243a',vertex(-2,0,0),vertex(-9,side*3.2,.8),vertex(-6,0,.2));
      }
      face('#dd9762',vertex(4.2,0,.7),vertex(7.3,0,.2),vertex(4.3,0,-.3));
    }
    const n=detail?8:5;
    const spine=fish?[[8,.15],[6,1.65],[3,2.56],[.3,2.28],[-3,1.47],[-6.7,.42]]:
      [[5.5,.32],[4,1.16],[1,1.6],[-2,1.16],[-5,.4]];
    let previous;
    for(let j=0;j<spine.length;j++){
      const [l,r]=spine[j],cy=fish&&l<0?flex*l*l*.038:0;
      const ring=[];
      for(let i=0;i<n;i++){
        const t=(i+.5)*2*PI/n;
        ring.push(vertex(l,cy+r*cos(t)*(fish?.82:.9),r*sin(t)+(fish?0:Math.max(0,l)*.1)));
      }
      if(previous)for(let i=0;i<n;i++){
        const m=(i+1)%n,A=previous[i],B=previous[m],C=ring[m],D=ring[i];
        if((B[0]-A[0])*(D[1]-A[1])-(B[1]-A[1])*(D[0]-A[0])>0)continue;
        const light=sin((i+1)*2*PI/n),patch=fish&&j>1&&(id*7+j*3)%5<2;
        const color=light>.85?(patch?tone[5]:tone[3]):light>.05?(patch?tone[4]:tone[0]):
          light>-.85?(patch?tone[3]:tone[1]):tone[2];
        face(color,A,B,C,D);
      }
      previous=ring;
    }
    faces.sort((a,b)=>a.depth-b.depth);
    g.lineJoin='round';g.lineWidth=.58;
    for(const {pts,color} of faces){
      g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);
      g.closePath();g.fillStyle=g.strokeStyle=color;g.fill();g.stroke();
    }
    if(detail){
      const d=fish?5.6:4,center=vertex(d,0,0);
      for(const side of [-1,1]){
        const [X,Y,D,L]=vertex(d,side*(fish?1.45:.85),fish?.9:.96);
        if(D<center[2])continue;
        const r=k*L*(fish?.5:.33);
        CA.landscape.disk(g,X,Y,r,'#13202e');CA.landscape.disk(g,X+r*.26,Y-r*.32,r*.32,'#ffffff');
      }
    }
  }
  CA.animal=animal;
})(window.CA=window.CA||{});
