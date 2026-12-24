// Orthographic back-up for browsers without WebGL2. Cache *projected* patches
// so a pan changes only the edge of the view. A tall mountain in the patch
// immediately to the south can occlude land to its north at steep angles.
const UNIT=81.25, NX=16, NY=12, STRIDE=3900, ROWS=2925;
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
 function draw(ctx,v,tiles){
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
