'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
global.window={};
for(const file of ['experiments/Comparison','lab/Experiments','lab/Flocks','lab/Orbit'])require('../src/'+file);
const {Study,orbit,flock}=window.CA;
test('透视平面反投影对焦点高度、俯仰、旋转、平移和横纵比均可逆',()=>{
  for(const yaw of [-3,-.83,1.6,4.6])for(const pitch of [.13,.55,1.49])for(const w of [480,1700]){
    const p=orbit.camera(w,720,{yaw,pitch,dx:15,dy:-31,zoom:2.3},[230,170,41]);
    for(const [x,y] of [[0,0],[140,114],[450,289],[500,300]]){
      const [u,v]=p.world(...p.screen(x,y));assert(Math.hypot(u-x,v-y)<1e-9);
    }
  }
});
test('远近透视、等距拾取优先前景，禁止翻转和反向投射',()=>{
  const v={yaw:0,pitch:.4,dx:0,dy:0,spin:true,zoom:1};
  const p=orbit.camera(720,720,v,[250,150,0]);
  assert(p.screen(250,300)[3]>p.screen(250,0)[3]);
  p.order=[0,1];p.sites=[[2,3,-1,1],[2,3,4,1]];
  assert.equal(orbit.pick(p,[2,3]),1);assert.equal(orbit.pick(p,[22,22]),null);
  assert.deepEqual(p.world(400,-2000),[-1,-1]);
  orbit.orbit(v,1,5000);assert(v.pitch<Math.PI/2&&!v.spin);orbit.orbit(v,2,-5000);assert(v.pitch>0);
});
for(const id of ['fish','birds'])test(id+' 旋转后两组跟随中心、全景取景、补帧与历史复现',()=>{
  const s=new Study(id);s.seek(120);
  const recipe=s.export();
  for(const i of [0,1]){
    const view={yaw:.9,pitch:.6,zoom:1,dx:0,dy:0,id:10};
    const snap=structuredClone(s.frames[i][120]);
    for(let k=0;k<12;k++){
      view.yaw+=.51;view.follow=false;
      const p=orbit.scene(700,620,s,i,view);
      assert(p.sites.every(([x,y])=>x>0&&y>0&&x<700&&y<620));
      assert(p.order.every((j,k)=>!k||p.sites[j][2]>=p.sites[p.order[k-1]][2]));
      view.follow=true;
      assert.deepEqual(orbit.scene(700,620,s,i,view).sites[10].slice(0,2),[350,310]);
    }
    const pos=flock.unpack(orbit.sample(s,i,.5).data),old=flock.unpack(s.frames[i][119].data);
    for(let j=0;j<pos.x.length;j++)assert(Math.abs(flock.near(pos.x[j]-old.x[j],500))<1.4);
    assert.deepEqual(s.frames[i][120],snap);
  }
  s.seek(333);s.seek(120);assert.equal(s.export(),recipe);
});
