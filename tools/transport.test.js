'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['Core','Geometry','Explore','Infinite','Transport','ArrowDiagram'])require('../src/mathverse/'+file);
const M=window.MV,T=M.transport;
const near=(a,b,eps=1e-10)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<eps,a+' ≠ '+b);
const options=patch=>({...T.preset(),...patch});
const make=patch=>T.make(options(patch));
const samePoint=([x,y],[u,v])=>{near(x,u);near(y,v);};

test('标准三角形和四边形的三种测量相符，反走反号，欧氏及原路折返为零',()=>{
  for(const [shape,expected] of [['triangle',-33.85502612829409],['square',-53.13010235415598],['back',0]]){
    const path=make({shape}),reverse=make({shape,reverse:true}),flat=make({shape,flat:true});
    near(T.degrees(path.at(1).angle),expected);
    near(path.turn, -reverse.turn);
    near(path.area,path.defect);
    near(path.defect,Math.abs(path.turn));
    near(path.sum+path.defect,(path.points.length-2)*Math.PI);
    near(reverse.area,path.area);
    near(flat.defect,0);near(flat.turn,0);
    near(flat.sum,(flat.points.length-2)*Math.PI);
    near(flat.area,shape==='triangle'?2:shape==='square'?4:0);
    for(let step=0;step<=120;step++){
      const a=path.at(step/120),b=reverse.at(1-step/120);
      samePoint(a.point,b.point);
      near(a.angle-b.angle,path.turn);
      near(flat.at(step/120).angle,0);
    }
  }
  assert.equal(T.angleText(-1e-13,true),'0.00°');
  assert.throws(()=>T.trace([[1,1],[1,0]]));
  assert.throws(()=>T.trace([[1,1],[1,1]]));
});

test('大小、高度及横移覆盖整个调节范围，面积由边长独立复核，顶点连续且闭合',()=>{
  for(const shape of ['triangle','square']){
    let last=0;
    for(let i=5;i<=15;i++){
      const size=i/10;
      const area=make({shape,size}).area;
      assert.ok(area>last);last=area;
      let previous=Infinity;
      for(let j=5;j<=20;j++){
        const height=j/10;
        const path=make({shape,size,height}),offset=make({shape,size,height,x:.8});
        assert.ok(path.area<previous);previous=path.area;
        near(path.area,offset.area);near(path.turn,offset.turn);
        near(path.area,path.defect);near(path.defect,-path.at(1).angle);
        const reverse=make({shape,size,height,reverse:true});
        near(reverse.turn,path.defect);
        samePoint(path.at(1).point,path.points[0]);
        for(const e of path.edges){
          samePoint(path.at(e.stop).point,e.b);
          near(path.at(e.stop-1e-10).angle,path.at(e.stop+1e-10).angle,5e-9);
        }
      }
    }
  }
  // 同时放大所有上半平面坐标是双曲等距变换。
  near(make({size:.5,height:.5}).area,make({size:1.5,height:1.5}).area);
});

test('用双曲城市原有圆盘测地线、距离和移动标架独立验证，包含竖边',()=>{
  const disk=p=>M.tiles.cayley(...p);
  for(const shape of ['triangle','square','back'])for(const reverse of [false,true]){
    for(const [size,height,x] of [[1,1,0],[1.5,.5,-.8],[.5,2,.8]]){
      const path=make({shape,reverse,size,height,x});
      let yaw=0;
      for(const e of path.edges){
        const a=disk(e.a),b=disk(e.b);
        yaw+=M.turn(a,b);
        near(M.dist(M.center(b,a)),e.len);
        for(let j=0;j<=20;j++){
          const q=T.along(e,j/20);
          samePoint(disk(q),M.geodesic(a,b,j/20));
          assert.ok(q[1]>0);
        }
      }
      // 城市标架从屏幕上方向右计角，上半平面从数学正 x 轴逆时针计角。
      near(path.at(1).angle,-yaw);
    }
  }
});

test('各条边上箭和前进切向夹角恒定，在拐角处箭不随转弯旋转',()=>{
  for(const shape of ['triangle','square','back'])for(const reverse of [true,false]){
    const path=make({shape,reverse});
    for(const e of path.edges){
      const heading=t=>{
        const a=T.along(e,t-1e-5),b=T.along(e,t+1e-5);
        return Math.atan2(b[1]-a[1],b[0]-a[0]);
      };
      const relative=t=>heading(t)-path.at((e.start+t*e.len)/path.total).angle;
      for(let j=1;j<20;j++){
        const d=relative(j/20)-relative(.5);
        near(Math.cos(d),1);near(Math.sin(d),0,1e-8);
      }
    }
  }
});

test('俯瞰图平移时网格比例固定，画布翻转 y 后的长箭仍指向实测方向',()=>{
  let stroke,shaft;
  const ctx={
    beginPath(){stroke=[];},lineTo(x,y){stroke.push([x,y]);},
    stroke(){if(this.strokeStyle===M.mint&&stroke.length===2)shaft=stroke;},
    createLinearGradient(){return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};},
    fillText(label,x,y){assert.ok(y>=parseFloat(this.font.split(' ')[1]),'标注不越过画布上沿 '+label);},
    save(){},restore(){},fillRect(){},closePath(){},arc(){},fill(){},setLineDash(){}
  };
  for(const [w,h] of [[296,240],[350,168],[600,600],[780,490]]){
    for(const shape of ['triangle','square','back'])for(const size of [.5,1,1.5]){
      let scale;
      for(const [x,height] of [[0,1],[-.8,.5],[.8,2]]){
        const config=options({x,height,shape,size}),path=T.make(config);
        for(const t of [0,.3,.75,1]){
          shaft=null;
          const pose=path.at(t),z=M.drawTransport(ctx,w,h,path,pose,config);
          assert.ok(Number.isFinite(z)&&z>0);
          if(scale!==undefined)near(z,scale);
          scale=z;
          const [[a,b],[u,v]]=shaft;
          near(a,w/2+pose.point[0]*z);
          near(Math.atan2(b-v,u-a),pose.angle);
          assert.ok(u>=0&&u<=w&&v>=0&&v<=h,'箭头应在画布内');
        }
      }
    }
  }
});
