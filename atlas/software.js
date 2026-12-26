import {paintRoad} from './roads.js?v=17';
import {cascades} from './sea.js?v=17';

// Orthographic back-up for browsers without WebGL2. Cache *projected* patches
// so a pan changes only the edge of the view. A tall mountain in the patch
// immediately to the south can occlude land to its north at steep angles.
const UNIT=81.25, NX=16, NY=12, STRIDE=3900, ROWS=2925;
// Each of these five falls fits inside one tile, including the rock shoulders.
const drops=[];
for(const site of cascades)drops[(site[0]/UNIT|0)+NX*(site[1]/UNIT|0)]=site;
const canvas=(w,h=w)=>{
 const c=document.createElement('canvas');
 c.width=w;c.height=h;
 return c;
};

// Repeatable wind ripples. Use the same normal field at every patch edge.
// The same two slopes control both sun glints and reflected skylight.
function ripples(){
 let seed=76219;
 const grid=new Float32Array(65536);
 for(let i=0;i<grid.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  grid[i]=seed/2147483648-1;
 }
 function noise(x,y){
  const u=Math.floor(x),v=Math.floor(y);
  let t=x-u,s=y-v;
  t*=t*(3-2*t);s*=s*(3-2*s);
  const a=u&255,b=(u+1)&255,c=(v&255)*256,d=((v+1)&255)*256;
  return (grid[c+a]*(1-t)+grid[c+b]*t)*(1-s)+(grid[d+a]*(1-t)+grid[d+b]*t)*s;
 }
 const nx=new Float32Array(512*512),ny=new Float32Array(512*512);
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const i=x+y*512;
  const u=x/512,v=y/512;
  const a=noise(u*13,v*49),b=noise(u*23,v*60+100);
  const p=u*63-v*6,q=v*177+u*5+a*.55;
  const r=u*179+v*22,s=v*392-u*39+b*.55;
  nx[i]=.34*a+.47*noise(p,q)+.48*noise(r,s)+.18*noise(u*323,v*598);
  ny[i]=.34*b+.47*noise(p+30,q+100)+.48*noise(r+40,s+81)+.18*noise(u*323+50,v*598+25);
 }
 return {nx,ny};
}

// A static sun path across the Great Sea, with smaller highlights on the
// eastern lakes. Work in map space to prevent flicker and seams on panning.
function illuminate(data,offset,i,wx,wy,depth,waves){
 const dx=waves.nx[i],dy=waves.ny[i];
 const x=wx<840?(wx-202-.11*(wy-645))*.0067:(wx-1126-.10*(wy-511))*.008;
 const y=wx<840?(wy-645)*.00235:(wy-511)*.002;
 const dist=(dx-x)*(dx-x)+(dy-y)*(dy-y);
 const glare=.17*Math.exp(-1.6*(x*x+y*y))+.28*Math.exp(-5*dist)+2.5*Math.exp(-110*dist);
 const sun=glare*Math.min(1,.32+depth*.012)*(wx>840?.62:1);
 const light=Math.max(0,dy-.22*dx+.15);
 const sky=Math.min(1,light*light*1.35);
 data[offset]+=sun*255+sky*27+dy*6;
 data[offset+1]+=sun*191+sky*42+dy*9;
 data[offset+2]+=sun*107+sky*52+dy*11;
}

// Fixed, filtered value noise for the close-range rock layers.
const facets=new Float32Array(65536);
for(let n=0,seed=18209;n<facets.length;n++){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 facets[n]=seed/2147483648-1;
}
function rough(x,y){
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
 const a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8;
 return (facets[c+a]*(1-u)+facets[c+b]*u)*(1-v)
       +(facets[d+a]*(1-u)+facets[d+b]*u)*v;
}

// Keep the narrow strands visible on the steep face even when a
// single terrain texel projects to a dozen or more screen pixels.
function cascadeTint(out,i,x,y,height,site,fade){
 const u=x-site[0],v=y-site[1];
 if(Math.abs(u)>site[5]||Math.abs(v)>site[6])return;
 const across=u*site[3]-v*site[2];
 let t=u*site[2]+v*site[3];
 if(site[4]&&t>site[4]-.65)t-=site[4];
 if(t<-.72||t>1.63)return;
 const strand=rough(across*17,height*1.25);
 const foam=rough(across*49+strand,height*7.8+t*12);
 const veil=Math.max(0,Math.min(1,(t+.72)*2.1,(.62-t)*2.4));
 const pool=Math.max(0,Math.min(1,(t-.03)*2.33,(1.63-t+.27*strand)*.79));
 const light=135+strand*60+foam*33;
 for(let j=0;j<3;j++){
  const sheet=light+(j===0?0:38);
  out[i+j]+=(sheet-out[i+j])*veil*fade*.59;
  out[i+j]+=((j?244:229)-out[i+j])*pool*fade*(.53+.31*foam);
 }
}

// The close view uses the same tiling stone as the GPU. Use a second
// projection on vertical faces so the cracks have a constant world size.
function sampleStone(tex,u,v){
 const x=Math.floor(u),y=Math.floor(v),a=u-x,b=v-y;
 const j=(y&1023)*1024,k=((y+1)&1023)*1024;
 const s=x&1023,t=(x+1)&1023;
 return (tex[j+s]*(1-a)+tex[j+t]*a)*(1-b)+(tex[k+s]*(1-a)+tex[k+t]*a)*b-128;
}
export function software(img,a,sea,altitude){
 // Index the southern reach once, avoiding a full extra source patch for
 // every strip of plains. Include edge samples used by bilinear elevation.
 const peaks=new Uint8Array(NX*NY);
 for(let k=0;k<peaks.length;k++){
  const left=Math.floor((k%NX)*UNIT*3),top=Math.floor((k>>4)*UNIT*3);
  const right=Math.min(STRIDE,left+246),bottom=Math.min(ROWS,top+246);
  let peak=0;
  for(let y=top;y<bottom;y++){
   const end=y*STRIDE+right;
   for(let p=y*STRIDE+left;p<end;p++)if(a[p]>peak)peak=a[p];
  }
  peaks[k]=peak;
 }
 const illuminateSea=reflections(sea);
 const scratch=canvas(1),source=scratch.getContext('2d',{willReadFrequently:true});
 const cache=new Map();
 let used=0,tilt=-1,waves;
 function drop(key){
  const old=cache.get(key).surface;
  cache.delete(key);used-=old.width*old.height;
  old.width=old.height=1;
 }
 function project(k,n,shift,extra,tiles){
  const tx=k%NX,ty=k>>4,step=UNIT/n,nRows=n+extra;
  const left=tx*UNIT,top=ty*UNIT;
  if(scratch.width<n)scratch.width=n;
  if(scratch.height<nRows)scratch.height=nRows>2*n?3*n:2*n;
  for(let j=0;j<nRows;j+=n){
   const rows=Math.min(n,nRows-j);
   const texture=tiles.get(k+(j/n)*NX);
   if(texture)source.drawImage(texture,4,4,975,975*rows/n,0,j,n,rows);
   else source.drawImage(img,left*3,(top+j*step)*3,UNIT*3,rows*step*3,0,j,n,rows);
  }
  const pixels=source.getImageData(0,0,n,nRows);
  const rgb=new Uint32Array(pixels.data.buffer);
  const surface=canvas(n),ctx=surface.getContext('2d');
  const buf=ctx.createImageData(n,n),out=new Uint32Array(buf.data.buffer);
  const col=new Uint16Array(n),weight=new Float32Array(n),prev=new Int32Array(n);
  for(let i=0;i<n;i++){
   const x=Math.min(STRIDE-1.001,3*(left+(i+.5)*step));
   col[i]=x;weight[i]=x-col[i];prev[i]=-1;
  }
  const slope=shift/(6*step);
  for(let y=0;y<nRows;y++){
   const wy=top+(y+.5)*step;
   const fy=Math.min(ROWS-1.001,3*wy),b=(fy|0)*STRIDE,v=fy%1;
   const whitecaps=((ty*n+y)&511)*512;
   for(let x=0;x<n;x++){
    const idx=y*n+x,p=b+col[x],u=weight[x];
    const h1=a[p]+(a[p+1]-a[p])*u,h2=a[p+STRIDE]+(a[p+STRIDE+1]-a[p+STRIDE])*u;
    const dest=y-Math.round((h1+(h2-h1)*v)*slope);
    const start=prev[x]+1;prev[x]=dest;
    if(dest<0||dest>=n&&start>=n)continue;
    if(sea[p]>=4){
     waves??=ripples();
     illuminate(pixels.data,idx*4,whitecaps+((tx*n+x)&511),left+(x+.5)*step,wy,sea[p],waves);
    }
    const color=rgb[idx];
    if(dest<n)out[dest*n+x]=color;
    // A front-facing slope can span multiple rows. Fill them without gaps.
    for(let row=Math.max(0,start);row<dest&&row<n;row++)out[row*n+x]=color;
   }
  }
  ctx.putImageData(buf,0,0);
  return surface;
 }
 // For nonzero azimuth, sample a rotated texture in camera space first,
 // then project every column from the height field. We must turn the world
 // before displacing it to reveal genuinely different faces of a ridge.
 const projected=canvas(1),paint=projected.getContext('2d');
 let lastOrbit='';
 function drawOrbit(ctx,v,tiles){
  const key=[v.x,v.y,v.w,v.h,v.z,v.cos,v.bearing,v.changingPitch,...tiles.keys()].join();
  if(lastOrbit===key){ctx.drawImage(projected,0,0,v.w,v.h);return}
  lastOrbit=key;
  const {w,h,x,y,z,bearing,cos,lift}=v;
  const cap=v.changingPitch?395000:2400000;
  const res=Math.min(ctx.canvas.width/w,Math.sqrt(cap/(w*h)));
  const width=Math.max(1,Math.ceil(w*res)),height=Math.max(1,Math.ceil(h*res));
  const extra=Math.ceil(42.51*lift*z*res)+3,rows=height+extra;
  scratch.width=width;scratch.height=rows;
  source.translate(w/2*res,h/2*res);source.scale(z*res,z*res*cos);
  source.rotate(bearing);source.translate(-x,-y);
  source.drawImage(img,0,0,1300,975);
  if(z*res>2.7){
   for(const [k,tile] of tiles)source.drawImage(tile,4,4,975,975,k%NX*UNIT,(k>>4)*UNIT,UNIT,UNIT);
  }
  source.resetTransform();
  const raw=source.getImageData(0,0,width,rows),rgb=new Uint32Array(raw.data.buffer);
  projected.width=width;projected.height=height;
  const buf=paint.createImageData(width,height),out=new Uint32Array(buf.data.buffer);
  const c=Math.cos(bearing),s=Math.sin(bearing),scale=res*z;
  const prev=new Int32Array(width);prev.fill(-1);
  for(let row=0;row<rows;row++){
   const dy=((row+.5)/res-h*.5)/(z*cos),dx=(.5/res-w*.5)/z;
   let wx=x+c*dx+s*dy,wy=y+c*dy-s*dx;
   for(let col=0;col<width;col++,wx+=c/scale,wy-=s/scale){
    const i=row*width+col;
    if(!rgb[i]){prev[col]=row;continue}
    const target=row-Math.round(altitude(wx,wy)*scale*lift),start=prev[col]+1;
    prev[col]=target;
    if(target<0||(target>=height&&start>=height))continue;
    const d=sea[Math.floor(wy*3)*STRIDE+Math.floor(wx*3)];
    if(d>=4){
     waves??=ripples();
     illuminate(raw.data,i*4,((Math.floor(wy*3)&511)<<9)+(Math.floor(wx*3)&511),wx,wy,d,waves);
    }
    const color=rgb[i];
    for(let n=Math.max(0,Math.min(start,target));n<=target&&n<height;n++)out[n*width+col]=color;
   }
  }
  paint.putImageData(buf,0,0);
  ctx.drawImage(projected,0,0,w,h);
 }
 // Near the ground the footprint of a full tile can be several thousand
 // pixels wide. Walk a vertical slice of the terrain from front to back,
 // shading only visible spans. This also keeps cliffs at screen resolution.
 const base=new Map(),plain=new WeakMap();
 function texture(k,tile){
  if(tile?.pixels){plain.delete(tile);return tile.pixels}
  if(tile&&plain.has(tile))return plain.get(tile);
  if(!tile&&base.has(k))return base.get(k);
  const side=tile?983:248;
  scratch.width=scratch.height=side;
  if(tile)source.drawImage(tile,0,0);
  else source.drawImage(img,2-k%NX*UNIT*3,2-(k>>4)*UNIT*3);
  const pixels=source.getImageData(0,0,side,side).data;
  if(tile)plain.set(tile,pixels);
  else{
   if(base.size===12)base.delete(base.keys().next().value);
   base.set(k,pixels);
  }
  return pixels;
 }
 let frame;
 function close(ctx,v,tiles,schist){
  for(const k of cache.keys())drop(k);
  const {w,h,x,y,z,bearing,cos,lift}=v;
  const moving=v.preview||v.changingPitch;
  const key=[x,y,w,h,z,bearing,cos,ctx.canvas.width,!!moving,v.reliefVersion,...tiles.keys()].join();
  if(lastOrbit===key){ctx.drawImage(projected,0,0,w,h);return}
  lastOrbit=key;
  const cap=moving?220000:2100000;
  const res=Math.min(ctx.canvas.width/w,Math.sqrt(cap/(w*h)));
  const width=Math.ceil(w*res),height=Math.ceil(h*res);
  if(projected.width!==width||projected.height!==height||!frame){
   projected.width=width;projected.height=height;
   frame=paint.createImageData(width,height);
  }else frame.data.fill(0);
  const out=frame.data,scale=z*res,s=Math.sin(bearing),c=Math.cos(bearing);
 const zstep=1/Math.min(moving?8:z>62?30:18,scale),half=h*res*.5-.5;
  const far=-h*.5/(z*cos),near=(h*.5/z+42.51*lift)/cos;
  const fade=Math.min(1,(z-8)/12),fine=Math.min(1,Math.max(0,(z-19)/22));
 const micro=Math.min(1,Math.max(0,(z-42)/51));
 let old=-1,tex,stride,tx,ty,rate,pad,roads,foliage,banks;
  for(let col=0;col<width;col++){
   const u=((col+.5)/res-w*.5)/z,X=x+c*u,Y=y-s*u;
   // Clip this column to the map before sampling either texture.
   let lo=far,hi=near;
   if(Math.abs(s)<1e-10){if(X<0||X>=1300)continue}
   else{
    const a=-X/s,b=(1300-X)/s;
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
   }
   if(Math.abs(c)<1e-10){if(Y<0||Y>=975)continue}
   else{
    const a=-Y/c,b=(975-Y)/c;
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
   }
   if(hi<=lo)continue;
   let t=hi,H=altitude(X+s*t,Y+c*t),row=half+scale*(cos*t-lift*H);
   let horizon=Math.min(height,Math.ceil(row));
   while(t>lo&&horizon>0){
    // Coarser steps where a sample is well below the visible surface.
    const dt=Math.min(t-lo,row-horizon>scale*4 ? .22 : zstep);
    const prevH=H,prevRow=row;
    t-=dt;
    H=altitude(X+s*t,Y+c*t);
    row=half+scale*(cos*t-lift*H);
    if(row>horizon-1)continue;
    const end=Math.max(0,Math.ceil(row)),inv=1/(prevRow-row);
    const slope=Math.abs(H-prevH)/dt;
    let blend=0,ledgeFace=0;
    if(schist&&!moving&&horizon>end){
     const x=X+s*t,y=Y+c*t;
     const site=drops[(x/UNIT|0)+NX*(y/UNIT|0)];
     if(site){
      const du=x-site[0],dv=y-site[1],radius=site[5];
      ledgeFace=Math.max(0,1-(du*du+dv*dv)/(radius*radius));
     }
     if(H>5||ledgeFace){
      const a=altitude(x+.083,y)-altitude(x-.083,y);
      const b=altitude(x,y+.083)-altitude(x,y-.083);
      blend=a*a/(a*a+b*b+.00001);
      // The drop is measured in world space, independent of orbit angle.
      if(ledgeFace)ledgeFace*=Math.max(0,Math.min(1,(Math.sqrt(a*a+b*b)/.166-.31)*1.01));
     }
    }
    for(let n=horizon-1;n>=end;n--){
     const f=(n-row)*inv,d=t+dt*f;
     const wx=X+s*d,wy=Y+c*d,alt=H+(prevH-H)*f;
     const ix=Math.max(0,Math.min(15,Math.floor(wx/UNIT)));
     const iy=Math.max(0,Math.min(11,Math.floor(wy/UNIT))),k=ix+iy*NX;
     if(old!==k){
      const tile=tiles.get(k);
      tex=texture(k,tile);tx=ix*UNIT;ty=iy*UNIT;old=k;
      foliage=tile?.heights?.foliage;
      banks=tile?.heights?.banks;
      rate=tile?12:3;pad=tile?3.5:1.5;stride=tile?983:248;roads=!!tile?.pixels;
     }
     const dx=(wx-tx)*rate+pad,dy=(wy-ty)*rate+pad;
     const j=((dx|0)+(dy|0)*stride)*4,l=j+stride*4;
     const a=dx-(dx|0),b=dy-(dy|0);
     const A=(1-a)*(1-b),B=a*(1-b),C=(1-a)*b,D=a*b;
     const i=(n*width+col)*4;
     const seaX=Math.min(3899,Math.max(0,wx*3|0)),seaY=Math.min(2924,Math.max(0,wy*3|0));
     let depth=sea[seaX+STRIDE*seaY],bank=9,run=0,tint=0,brush=0,ledge=0;
     if(banks){
      // Relief samples lie on vertices. Odd tiles start half a sample
      // into the overlap in the corresponding direction.
      const rx=(wx-tx)*6+2+.5*(ix&1),ry=(wy-ty)*6+2+.5*(iy&1);
      const m=((rx|0)+(ry|0)*492)*4,fx=rx%1,fy=ry%1;
      bank=(128-(banks[m]*(1-fx)+banks[m+4]*fx)*(1-fy)
           -(banks[m+1968]*(1-fx)+banks[m+1972]*fx)*fy)/60;
      if(Math.abs(bank)<.6)bank+=.044*rough(wx*7,wy*7)+.022*rough(wx*37,wy*37);
      run=(Math.abs(banks[m+1]-128)+Math.abs(banks[m+2]-128))>51?1:0;
      depth=bank>0?0:run||alt>.29||depth<4?2:Math.max(depth,4-4*bank);
     }
     if(!moving&&!depth){
      // Use height as a texture coordinate to carry fine rock bedding
      // and fractured seams over near-vertical faces, in world space.
      const stone=Math.min(1,Math.max(0,(alt-2)*.22))*Math.min(1,.34+slope*.5);
      const q=wx+.41*wy,r=wy-.32*wx;
      const grain=rough(45*q+alt*31,43*r+alt*39);
      tint=fade*(3+fine*6)*grain+micro*(10*rough(73*q,63*r+alt*31)+7*rough(wx*41,wy*19));
      const leaf=foliage?.[((dx-3)|0)+976*((dy-3)|0)];
      if(leaf){
       const u=wx+.72*alt,v=wy-.34*alt;
       brush=fade*Math.min(1,leaf/14);
       tint+=brush*(18*rough(u*10,v*10)+23*rough(u*27,v*27)+fine*12*grain-6);
      }else if(schist&&(ledgeFace||stone>0&&alt>5)){
       if(ledgeFace){
        // Weathered slabs break through the turf at different heights.
        const seam=rough(wx*2.7+.61*wy,wy*2.1-1.6*alt);
        const grit=rough(wx*9.1-alt,wy*8-alt*3.1);
        const lip=Math.max(0,Math.min(1,ledgeFace*(1.03+1.17*seam+.67*grit+.29*grain)));
        ledge=fade*lip*lip*(3-2*lip);
       }
       const bed=-1.24*alt+.19*wx-.24*wy;
       const u=wy+.16*wx,v=wx-.12*wy+13.7;
       const parts=sampleStone(schist,u*36.864,bed*74.752)*blend
         +sampleStone(schist,v*36.864,(bed+13.7)*74.752)*(1-blend);
       const chips=sampleStone(schist,(wx-.44*wy)*104,(wy-alt*.91+wx*.24)*119);
       const snow=Math.min(1,Math.max(0,(tex[j+2]-143)/80));
       tint+=Math.max(ledge,stone*fade*Math.min(1,(alt-5)/6))*(1-.48*snow)
        *(.39*parts+(.11+.26*fine)*chips+fine*13*grain+3);
      }
     }
     for(let m=0;m<3;m++){
      const base=tex[j+m]*A+tex[j+m+4]*B+tex[l+m]*C+tex[l+m+4]*D;
      out[i+m]=base+brush*.74*((m===1?57:34)-base)+ledge*.68*(103-6*m-base)+tint;
     }
     out[i+3]=255;
     if(Math.abs(bank)<.47){
      const ridge=1-Math.abs(bank)/.47,earth=rough(wx*9,wy*10)*21+rough(wx*37,wy*37)*28;
      const sand=alt<.29&&!run,wet=bank<0;
      const a=fade*ridge*ridge*(wet?.54:.49);
      const lip=1-a-.17*Math.max(0,1-Math.abs(bank)/.11)*fade;
      out[i]=out[i]*lip+a*((wet?66:sand?181:106)+earth);
      out[i+1]=out[i+1]*lip+a*((wet?104:sand?160:110)+earth);
      out[i+2]=out[i+2]*lip+a*((wet?93:sand?114:89)+earth);
     }
     if(depth>=4){
      waves??=ripples();
      illuminate(out,i,((wy*12&511)<<9)+(wx*12&511),wx,wy,depth,waves);
      if(fine>0){
       const facet=rough(wx*12,wy*34)+.41*rough(wx*28,wy*47);
       const light=(facet*19+Math.max(0,facet-.94)*232)*fine;
       out[i]+=light;out[i+1]+=light*.91;out[i+2]+=light*.76;
      }
     }else if(depth){
      if(roads&&run){
       const mask=(tex[j+3]*A+tex[j+7]*B+tex[l+3]*C+tex[l+7]*D)/255;
       if(mask>.12){
        const grit=rough(wx*36,wy*36),rock=rough(wx*8,wy*8);
        const ford=fade*Math.max(0,Math.min(1,(mask-.15+grit*.1)*2.5))*(rock>.36?.8:.52);
        const pebble=grit*32+rock*23;
        out[i]+=ford*((rock>.36?177:82)+pebble-out[i]);
        out[i+1]+=ford*((rock>.36?164:110)+pebble-out[i+1]);
        out[i+2]+=ford*((rock>.36?125:93)+pebble-out[i+2]);
       }
      }
      const a=wx-.32*wy,b=wy+.18*wx;
      const swell=rough(a*1.52,b*3.86),ripple=rough(a*6.4,b*10.8);
      const cap=rough(a*15.3,b*31.7);
      const q=.59*swell+.52*ripple+fine*.34*cap;
      const glint=Math.max(0,1-7.9*Math.abs(q-.62)-3.4*Math.abs(ripple+.36*cap-.3));
      const sun=glint*glint*203*fade;
      const sky=Math.max(0,q+.19);
      const foam=run*Math.max(0,1+bank*2)*Math.max(0,cap+.32*ripple-.39)*83;
      out[i]+=sun+foam+26*sky+q*7;
      out[i+1]+=sun*.84+foam+45*sky+q*14;
      out[i+2]+=sun*.59+foam+56*sky+q*16;
      if(drops[k])cascadeTint(out,i,wx,wy,alt,drops[k],fade);
     }else if(!depth&&roads){
      const mask=tex[j+3]*A+tex[j+7]*B+tex[l+3]*C+tex[l+7]*D;
      if(mask>51)paintRoad(out,i,wx,wy,mask/255,z,alt);
     }
    }
    horizon=end;
   }
  }
  paint.putImageData(frame,0,0);
  ctx.drawImage(projected,0,0,w,h);
 }
 function draw(ctx,v,tiles,schist){
  if(v.z>8){close(ctx,v,tiles,schist);illuminateSea(v);return}
  frame=null;
  if(v.bearing!==0){drawOrbit(ctx,v,tiles);illuminateSea(v);return}
  lastOrbit='';
  const ratio=ctx.canvas.width/v.w,shift=v.lift/v.cos,density=v.z*ratio;
  if(tilt!==shift){
   for(const k of cache.keys())drop(k);
   tilt=shift;
  }
  const sx=v.w/2-v.z*v.x,sy=v.h/2-v.z*v.cos*v.y;
  const dx=v.z*UNIT,dy=dx*v.cos;
  const x0=Math.max(0,Math.floor(-sx/dx)),x1=Math.min(NX,Math.ceil((v.w-sx)/dx));
  const y0=Math.max(0,Math.floor(-sy/dy)),y1=Math.min(NY,Math.ceil((v.h-sy)/dy));
  const cap=v.w<740?7e6:17e6;
  const snap=a=>Math.round(a*ratio)/ratio;
  const detail=!v.changingPitch&&v.z>=1.85&&density>2.7;
  const base=v.changingPitch?88:density<1.04?122:244;
  const full=density<3.8?325:density<5.4?488:975;
  let visible=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const k=y*NX+x;
   const n=detail&&tiles.has(k)?full:base;
   visible+=n*n;
   const extra=Math.min((NY-y-1)*n,
    Math.ceil(Math.max(0,(peaks[k+NX]||0)*shift/6,(peaks[k+NX*2]||0)*shift/6-UNIT)*n/UNIT));
   const signature=n*8+(tiles.has(k)?1:0)+(extra&&tiles.has(k+NX)?2:0)+(extra>n&&tiles.has(k+NX*2)?4:0);
   let entry=cache.get(k);
   if(entry&&entry.signature!==signature){drop(k);entry=null}
   if(!entry){
    entry={surface:project(k,n,shift,extra,tiles),signature};
    used+=n*n;
   }
   cache.delete(k);cache.set(k,entry);
   const xStart=snap(sx+x*dx),yStart=snap(sy+y*dy);
   ctx.drawImage(entry.surface,xStart,yStart,snap(sx+(x+1)*dx)-xStart,snap(sy+(y+1)*dy)-yStart);
  }
  // Never evict on-screen tiles, even on a large high-DPI display.
  while(used>Math.max(visible,cap))drop(cache.keys().next().value);
  illuminateSea(v);
 }
 draw.stop=()=>illuminateSea(null);
 return draw;
}


// A small number of moving sun glints gives the fallback a living surface
// without asking the CPU to shade millions of pixels on every frame.
function reflections(sea){
 const layer=document.getElementById('sunlight');
 const ctx=layer.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,timeout,last;
 let seed=21798;
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
 }
 const points=Array.from({length:11000},()=>{
  const x=random(),y=random(),t=random()*6.28,rate=random()*1.8+1.4;
  return {x,y,t,rate,r:random()};
 });
 return v=>{
  if(!v){clearTimeout(timeout);cancelAnimationFrame(frame);layer.hidden=true;last=null;return}
  const {x,y,z,cos,w,h}=v;
  const key=[x,y,z,cos,w,h,v.bearing].join();
  if(last===key&&!layer.hidden)return;
  last=key;
  clearTimeout(timeout);cancelAnimationFrame(frame);
  layer.hidden=true;
  if(reduced.matches)return;
  timeout=setTimeout(()=>{
   const visible=[];
   for(const p of points){
    const dx=(p.x-.5)*w/z,dy=(p.y-.5)*h/(z*cos),c=Math.cos(v.bearing),s=Math.sin(v.bearing);
    const u=x+c*dx+s*dy,n=y+c*dy-s*dx;
    if(u<0||u>=1300||n<0||n>=975)continue;
    const depth=sea[Math.floor(3*n)*3900+Math.floor(3*u)];
    if(depth<11)continue;
    const xx=((p.x-.16)-.063*(p.y-.63))*6.2,yy=(p.y-.63)*2;
    const strength=Math.exp(-1.3*(xx*xx+yy*yy))+.12;
    if(p.r<strength)visible.push([p.x*w,p.y*h,p.t,p.rate,Math.min(1,strength*1.35)*Math.min(1,depth/38)]);
   }
   if(!visible.length)return;
   layer.width=w;layer.height=h;layer.hidden=false;
   let before=0;
   function light(t){
    if(layer.hidden||reduced.matches)return;
    if(t-before>47){
     before=t;ctx.clearRect(0,0,w,h);ctx.fillStyle='#ffefbf';
     for(const [px,py,phase,rate,brightness] of visible){
      const q=rate*t*.001+phase,a=Math.sin(q);
      if(a<.37)continue;
      const intensity=a*a*a*a*a*a*brightness;
      ctx.globalAlpha=Math.min(1,intensity);
      const size=.6+1.7*intensity;
      ctx.fillRect(px-size+.47*Math.cos(q),py+.35*Math.sin(1.7*q),size*2,.72+intensity*.48);
      if(intensity>.88){
       ctx.globalAlpha=.22;ctx.fillRect(px-4,py+.5,8,1);
       ctx.fillRect(px-.5,py-1,1,3);
      }
     }
    }
    frame=requestAnimationFrame(light);
   }
   frame=requestAnimationFrame(light);
  },140);
 };
}
