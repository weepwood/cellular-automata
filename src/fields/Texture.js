(function(CA){
  'use strict';
  // 横轴是数值场的实际浓度，独立于视窗尺寸。豹纹用多个等值带表现中空斑。
  const colors={
    zebra:[[0,0xf8efdd],[.12,0xefe4ce],[.165,0xdacbb3],[.186,0x3a3530],[.215,0x18191c],[.39,0x080d14]],
    leopard:[[0,0xeac381],[.075,0xd99e50],[.118,0xad622c],[.147,0x361f18],[.2,0x1c1615],[.254,0x2e1b16],[.31,0xb46b32],[.405,0xe3a857]],
    coral:[[0,0x071b29],[.11,0x102b3f],[.18,0x8a3952],[.28,0xf4705f],[.4,0xffdd9b]],
    maze:[[0,0x061722],[.1,0x0d3449],[.18,0x1c797f],[.24,0x51d5b1],[.31,0xd1f8c5]],
    cells:[[0,0x12172e],[.08,0x2a2851],[.15,0x9556ba],[.235,0xf399bc],[.32,0xffdcaf],[.38,0xfff6ed]],
    change:[[0,0xff7845],[.39,0xbb4650],[.5,0x09132b],[.64,0x189699],[1,0x8dffdc]],
    concentration:[[0,0x071627],[.2,0x243d70],[.4,0x1e788f],[.6,0x34bba2],[.8,0xb1df86],[1,0xffefb5]],
    relief:[[0,0x101b27],[.095,0x23405a],[.21,0x607689],[.31,0x76aaa9],[.46,0xf5f4d4]]
  };
  const ramps={};
  for(const [name,list] of Object.entries(colors)){
    const lut=ramps[name]=new Uint8Array(1024*3);
    let j=0;
    for(let k=0;k<1024;k++){
      const v=k/1023;
      while(j<list.length-2&&list[j+1][0]<v)j++;
      const [left,a]=list[j],[right,b]=list[j+1],w=Math.min(1,(v-left)/(right-left));
      for(let c=0;c<3;c++){
        const bits=16-8*c;
        lut[k*3+c]=((a>>bits)&255)*(1-w)+((b>>bits)&255)*w;
      }
    }
  }
  function camera(w,h,view,s){
    const n=s.spec.size,base=Math.min(w,h)/n,z=base*view.zoom;
    const x0=w/2+base*view.x,y0=h/2+base*view.y;
    const wrap=a=>((a%n)+n)%n;
    return {base,z,x0,y0,
      screen:(x,y)=>[x0+(x+.5-n/2)*z,y0+(y+.5-n/2)*z],
      world:(x,y)=>[wrap(Math.floor((x-x0)/z+n/2)),wrap(Math.floor((y-y0)/z+n/2))]};
  }
  // 稳定的周期色素与纤维只参与着色。浓度层始终直读原场。
  const grains=new Map();
  function grain(dim){
    if(grains.has(dim))return grains.get(dim);
    const out=new Float32Array(dim*dim*3);
    let seed=7729;
    const rand=()=>(seed=CA.fieldRandom(seed))/4294967296-.5;
    for(const [size,strength] of [[8,.43],[23,.52],[48,.46],[104,.29]]){
      const a=Float32Array.from({length:size*size},rand);
      for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
        const u=x*size/dim,v=y*size/dim,i=u|0,j=v|0,dx=u-i,dy=v-j;
        const r=j*size,q=(j+1)%size*size,k=(i+1)%size;
        out[(y*dim+x)*3]+=strength*((a[r+i]*(1-dx)+a[r+k]*dx)*(1-dy)+(a[q+i]*(1-dx)+a[q+k]*dx)*dy);
      }
    }
    for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
      const i=(y*dim+x)*3;
      out[i+1]=rand()*.4+out[((y+dim-1)%dim*dim+x)*3+1]*.71;
      out[i+2]=out[(x*dim+y)*3];
    }
    grains.set(dim,out);
    return out;
  }
  function draw(canvas,box,s,f,side,v,p){
    const {g,w,h}=box,n=s.spec.size,layer=v.layer;
    const key=layer===0?(side?s.config.style:s.config.styleA):layer===4?'change':layer===3?'relief':'concentration';
    const scale=w<260?1:4,dim=n*scale;
    let tile=canvas.rdTile;
    if(tile?.width!==dim){
      tile=document.createElement('canvas');tile.width=tile.height=dim;
      tile.buf=tile.getContext('2d').createImageData(dim,dim);
      canvas.rdTile=tile;
    }
    const data=layer===1?f.u:f.v;
    if(tile.source!==data||tile.key!==key||tile.layer!==layer){
      const raw=tile.buf.data,lut=ramps[key],amp=layer===2?2:1;
      const fur=(key==='zebra'||key==='leopard')?grain(dim):null;
      let b=0;
      for(let y=0;y<dim;y++){
        const r=y/scale,j=Math.floor(r),dy=r-j,row=n*j,below=n*((j+1)%n);
        for(let x=0;x<dim;x++){
          const q=x/scale,i=Math.floor(q),dx=q-i,k=(i+1)%n;
          const a=data[row+i],c=data[row+k],d=data[below+i],e=data[below+k];
          const u=a+(c-a)*dx,lo=d+(e-d)*dx;
          let value=(u+(lo-u)*dy)*amp;
          let shade=layer===3?Math.max(-70,Math.min(100,(c+d-2*a)*650)):0;
          if(layer===4){
            const old=f.previous||data;
            const a0=old[row+i]*(1-dx)+old[row+k]*dx,b0=old[below+i]*(1-dx)+old[below+k]*dx;
            value=.5+19*(value-(a0*(1-dy)+b0*dy));
          }
          if(fur){
            const pos=(y*dim+x)*3,fiber=fur[pos+1],pigment=fur[pos];
            if(key==='leopard'){
              value=Math.max(0,value*(1+pigment*.7+fiber*.34)+value*(.3-value)*pigment);
              if(fur[pos+2]>.125&&value>.09)value+=(fur[pos+2]-.125)*.81;
              shade=20*pigment+26*fiber;
            }else{
              value*=1+fiber*.12+pigment*.13;
              shade=12*pigment+20*fiber;
            }
          }
          const idx=Math.min(1023,Math.max(0,(value*1023)|0))*3;
          raw[b++]=lut[idx]+shade;raw[b++]=lut[idx+1]+shade;raw[b++]=lut[idx+2]+shade;raw[b++]=255;
        }
      }
      tile.getContext('2d').putImageData(tile.buf,0,0);tile.source=data;tile.key=key;tile.layer=layer;
    }
    const length=p.z*n;
    const pattern=g.createPattern(tile,'repeat');
    pattern.setTransform(new DOMMatrix().translate(p.x0-length/2+p.z/2,p.y0-length/2+p.z/2).scale(length/dim));
    g.fillStyle=pattern;g.fillRect(0,0,w,h);
  }
  CA.diffusionView={camera,draw};
})(window.CA=window.CA||{});
