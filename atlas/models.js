import {siting} from './siting.js?v=17';
import {buildModel,variants} from './architecture.js?v=17';
import {crossings,crossingPins} from './bridges.js?v=17';
import {project} from './camera.js?v=17';

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const sunX=.69,sunY=.44,SS=12,SW=324,SH=300,OX=120,OY=120;
// Scan a triangle with perspective-correct interpolation. Screen space,
// camera depth, position in model space, and the reciprocal homogeneous w.
function raster(A,B,C,W,H,write){
 const x=A[0],y=A[1],bx=B[0]-x,by=B[1]-y,cx=C[0]-x,cy=C[1]-y;
 const det=bx*cy-cx*by;
 if(Math.abs(det)<.001)return;
 const left=Math.max(0,Math.ceil(Math.min(x,B[0],C[0]))),right=Math.min(W-1,Math.floor(Math.max(x,B[0],C[0])));
 const top=Math.max(0,Math.ceil(Math.min(y,B[1],C[1]))),bottom=Math.min(H-1,Math.floor(Math.max(y,B[1],C[1])));
 const ud=cy/det,vd=-by/det;
 for(let j=top;j<=bottom;j++){
  let u=(left-x)*ud-(j-y)*cx/det,v=(left-x)*vd+(j-y)*bx/det;
  for(let i=left;i<=right;i++,u+=ud,v+=vd){
   const w=1-u-v;
   if(w<-.00001||v<-.00001||u<-.00001)continue;
   const a=w*A[6],b=u*B[6],c=v*C[6],iw=1/(a+b+c);
   write(j*W+i,(a*A[2]+b*B[2]+c*C[2])*iw,
     (a*A[3]+b*B[3]+c*C[3])*iw,(a*A[4]+b*B[4]+c*C[4])*iw,(a*A[5]+b*B[5]+c*C[5])*iw);
  }
 }
}
function solarMap(m,sx=sunX,sy=sunY){
 const depth=new Float32Array(SW*SH).fill(-50);
 const q=m.points.map(([x,y,z])=>[OX+SS*(x+sx*z),OY+SS*(y+sy*z),z,0,0,0,1]);
 const write=(i,z)=>{if(z>depth[i])depth[i]=z};
 for(const [a,b,c] of m.triangles)raster(q[a],q[b],q[c],SW,SH,write);
 return depth;
}
function shadow(map,x,y,z,bias){
 const u=OX+SS*(x+sunX*z),v=OY+SS*(y+sunY*z);
 if(u<1||v<1||u>=SW-2||v>=SH-2)return 0;
 const i=(u|0)+SW*(v|0),h=z+bias;
 return ((map[i]>h)*2+(map[i-1]>h)+(map[i+1]>h)+(map[i-SW]>h)+(map[i+SW]>h))/6;
}
// Rasterize only the visible extent of each model. The same renderer runs
// over both WebGL relief and the software terrain. Local depth includes
// the hillside in front of the building, even if it is outside its footprint.
export function renderSite(v,m,X,Y,altitude,canvas,device,Z=m.scale){
 const c=Math.cos(v.bearing),s=Math.sin(v.bearing);
 const t0=s*(X-v.x)+c*(Y-v.y),u0=c*(X-v.x)-s*(Y-v.y);
 const base=altitude(X,Y),V=Z*.81;
 const lift=v.lift,cos=v.cos,sine=lift/1.72;
 const [cx,cy]=project(v,X,Y,base);
 const size=v.z*Z/Math.max(.33,1-v.perspective*t0);
 const anti=v.preview?Math.min(1,20/size):clamp(Math.max(2.15,device*1.24),1,Math.max(1,49/size));
 let x1=1e5,x2=-1e5,y1=1e5,y2=-1e5;
 const pts=m.points.map(([x,y,z])=>{
  const t=t0+Z*(s*x+c*y),u=u0+Z*(c*x-s*y);
  const a=1/Math.max(.33,1-v.perspective*t);
  const px=v.w*.5+u*v.z*a,py=v.h*.5+((t*cos-(base+z*V)*lift)*v.z*a);
  x1=Math.min(x1,px);x2=Math.max(x2,px);y1=Math.min(y1,py);y2=Math.max(y2,py);
  return [px,py,(t-t0)*sine+z*V*1.72*cos,x,y,z,a];
 });
 // The edge of the shadow field falls outside the masonry. Keep a
 // two-unit margin around the silhouette and cull the empty corners of
 // the old fixed sixteen-unit square on smaller sites.
 const pad=Math.min(size*(m.rank===0?3.7:2.35),Math.max(3,138/anti));
 const lo=Math.floor(x1-pad),hi=Math.ceil(x2+pad);
 const top=Math.floor(y1-pad),end=Math.ceil(y2+pad);
 const l=clamp(lo,-12,v.w+12),r=clamp(hi,-12,v.w+12),a=clamp(top,-12,v.h+12),b=clamp(end,-12,v.h+12);
 if(r-l<=1||b-a<=1)return null;
 const W=Math.ceil((r-l)*anti),H=Math.ceil((b-a)*anti);
 canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(W,H),pix=img.data;
 const depth=new Float32Array(W*H).fill(-200);
 const heights=new Float32Array(W*H).fill(NaN);
 const sun=m.sun??(m.sun=solarMap(m));
 // The overhead depth field gives stonework soft contact shadows where
 // walls, buttresses, rooflines and the landscape meet.
 const overhead=v.preview?null:(m.overhead??(m.overhead=solarMap(m,0,0)));
 function shelter(x,y,z){
  if(!overhead)return 0;
  const u=Math.round(OX+SS*x),v=Math.round(OY+SS*y);
  if(u<5||v<5||u>=SW-5||v>=SH-5)return 0;
  const i=u+v*SW,k=z+.131;
  return ((overhead[i+2]>k)+(overhead[i-2]>k)+(overhead[i+2*SW]>k)+(overhead[i-2*SW]>k)
    +.6*((overhead[i+4+4*SW]>k)+(overhead[i+4-4*SW]>k)+(overhead[i-4+4*SW]>k)+(overhead[i-4-4*SW]>k)))/6.4;
 }
 for(const pt of pts){pt[0]=(pt[0]-l)*anti-.5;pt[1]=(pt[1]-a)*anti-.5}
 // Walk each column from its closest possible surface to the back. A
 // ridge occludes all later samples in its projected vertical interval.
 const ymax=(b-v.h*.5)/v.z,ymin=(a-v.h*.5)/v.z;
 const near=Math.min(t0+190,(ymax+42.51*lift)/Math.max(.16,cos+ymax*v.perspective)+.6);
 const far=Math.max(t0-180,ymin/Math.max(.16,cos+ymin*v.perspective)-.6);
 for(let i=0;i<W;i++){
  const screen=(l+(i+.5)/anti-v.w*.5)/v.z;
  let last=H,prev=H+1,prevH=0,prevT=near;
  for(let t=near;t>=far&&last>0;){
   const div=Math.max(.33,1-t*v.perspective);
   const u=screen*div,wx=v.x+c*u+s*t,wy=v.y+c*t-s*u;
   const h=altitude(wx,wy),row=(v.h*.5-a+v.z*(t*cos-h*lift)/div)*anti-.5;
   if(row<last){
    const limit=Math.max(0,Math.ceil(row));
    for(let j=last-1;j>=limit;j--){
     const f=clamp((j-row)/(prev-row||1),0,1),height=h+(prevH-h)*f;
     const dt=t+(prevT-t)*f-t0,dz=height-base;
     const idx=j*W+i;
     depth[idx]=dt*sine+dz*1.72*cos-.055;
     const du=screen*Math.max(.33,1-(dt+t0)*v.perspective)-u0;
     const x=(du*c+dt*s)/Z,y=(dt*c-du*s)/Z,z=dz/V;
     if(Math.abs(x)>14||Math.abs(y)>12)continue;
     // Shadow on sloping terrain. Fall off before the edge of the patch.
     const occ=shelter(x,y,z),dark=shadow(sun,x,y,z,.04);
     if(!dark&&!occ)continue;
     const edge=clamp(Math.min((9.6-Math.hypot(x,y))*.24,
      Math.min(j,H-j,i,W-i)/(size*anti*1.4+1)),0,1);
     if(edge>0){
      pix[4*idx]=19;pix[4*idx+1]=24;pix[4*idx+2]=31;
      pix[4*idx+3]=(dark*87+occ*47)*edge*edge*(3-2*edge);
     }
    }
    last=limit;
   }
   prev=row;prevH=h;prevT=t;
   t-=v.preview?.78:Math.abs(t-t0)>23?.56:v.z>=20?.09:.26;
  }
 }
 let minX=W,maxX=0,minY=H,maxY=0;
 const cameraX=(s-c*u0*v.perspective)*sine,cameraY=(c+s*u0*v.perspective)*sine;
 const cameraZ=(cos+(cy-v.h*.5)*v.perspective/v.z)/(1.72*.81);
 // Sunlight and sky fill are world-space. The view determines which side
 // of a two-sided triangle is visible, including the side of each spire.
 for(const [i,j,k,col,ax,ay,az] of m.triangles){
  const inv=ax*cameraX+ay*cameraY+az*cameraZ<0?-1:1;
  const nx=ax*inv,ny=ay*inv,nz=az*inv;
  const lambert=Math.max(0,nz*.704-nx*.61-ny*.365);
  const sky=.619+.109*nz+.037*(nx-ny);
  const red=col>>16,green=(col>>8)&255,blue=col&255;
  raster(pts[i],pts[j],pts[k],W,H,(n,d,x,y,z)=>{
   if(d<depth[n]-.001)return;
   depth[n]=d;heights[n]=base+V*z;
   const dx=n%W,dy=(n/W)|0;
   minX=Math.min(minX,dx);minY=Math.min(minY,dy);maxX=Math.max(maxX,dx);maxY=Math.max(maxY,dy);
   const shade=shadow(sun,x,y,z,.125);
   const key=lambert*(1-shade*.93);
   let hash=(Math.floor(x*19)*73856093)^(Math.floor(y*19)*19349663)^(Math.floor(z*19)*83492791);
   hash=Math.imul(hash^(hash>>>13),19349663);
   let noise=((hash&255)-127)*.097;
   // Break up a long expanse of limestone with staggered courses. The
   // pattern is fixed to each wall as the observer moves around it.
   const leaf=green>red*1.06&&green>blue*1.2;
   if(leaf)noise+=((hash>>8&255)-123)*.127;
   else if(!v.preview&&Math.abs(nz)<.33&&Math.abs(red-blue)<72&&Math.abs(red-green)<43){
    const row=z*5.61+34,rx=(x*ny-y*nx)*2.65+((row|0)%2)*.5+30;
    const stone=((Math.imul((rx|0)+213*(row|0),8753921)>>9)&15)-8;
    noise+=stone-((row%1)<.077||(rx%1)<.053?16:0);
   }else if(!v.preview&&nz>.24&&nz<.95&&z>.25){
    noise-=((z*9.67)%1)<.16?13:0;
   }
   const occ=shelter(x+.134*nx,y+.134*ny,z);
   const factor=sky+key*.447+.082*clamp(z*.38,0,1)-.067*shade-.092*clamp(1.1-z,0,1)-occ*.19;
   const haze=clamp(.05+.055*(1-key)+.03*nz,0,.135);
   const neutral=(red*.32+green*.55+blue*.13)*factor;
   const t=n*4;
   pix[t]=red*factor*(1-haze)+neutral*haze+noise+key*11+5;
   pix[t+1]=green*factor*(1-haze)+neutral*haze+noise+key*9+5;
   pix[t+2]=blue*factor*(1-haze)+neutral*haze+noise+12-key*4;
   pix[t+3]=255;
  });
 }
 if(maxX<=minX||maxY<=minY)return null;
 ctx.putImageData(img,0,0);
 return {l,r,a,b,cx,cy,heights,W,H,rect:[l+minX/anti,a+minY/anti,l+maxX/anti,a+maxY/anti]};
}
const named=['Minas Tirith','Hobbiton','Rivendell','Erebor','Bree','Isengard','Barad-dûr','Helm’s Deep','Doors of Durin','Edoras','Dol Guldur','Osgiliath','Minas Morgul','Black Gate','Grey Havens','Esgaroth','Pelargir','Weathertop','Dale','Caras Galadhon','Argonath','Dol Amroth','Fornost','Beorn’s Hall','Elvenking’s Hall','Front Porch'];

// Fit after projection. Comparing the latitude and longitude of two bases
// misses a tall spire projected across a low roof when looking along a valley.
export function overlaps(a,b,gap=0){
 return a[0]<b[2]+gap&&a[2]+gap>b[0]&&a[1]<b[3]+gap&&a[3]+gap>b[1];
}
function footprint(v,m,X,Y,h,Z){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 const c=Math.cos(v.bearing),s=Math.sin(v.bearing);
 const t0=s*(X-v.x)+c*(Y-v.y),u0=c*(X-v.x)-s*(Y-v.y);
 for(let i=0;i<m.points.length;i++){
  const p=m.points[i],x=p[0],y=p[1],t=t0+Z*(s*x+c*y);
  const k=v.z/Math.max(.33,1-v.perspective*t),px=(u0+Z*(c*x-s*y))*k+v.w/2;
  const py=(t*v.cos-(h+Math.max(-.32,p[2])*.81*Z)*v.lift)*k+v.h/2;
  x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);
 }
 return [x0,y0,x1,y1];
}
export function modelLayer(places,altitude,makeCanvas=()=>document.createElement('canvas'),water){
 const models=new Map(),layers=new Map(),current=new Map(),hits=[];
 const rank=p=>named.includes(p.name)?named.indexOf(p.name):crossings.has(p.name)?28:p.kind==='Settlement'?40:50;
 const plots=new Map();
 // A landmark inside a town reuses the parent mesh at its actual
 // footprint. Recentring the entire model on a gate can put it over a cliff.
 const parents=new Map(places.filter(p=>p.coords&&!p.date).map(p=>[p.name,p]));
 function plot(p){
  if(p.name!=='Doors of Durin')p=parents.get(variants.get(p.name))??p;
  if(!plots.has(p))plots.set(p,siting(p,p.coords[1]*1300/1024,(768-p.coords[0])*1300/1024,altitude,water));
  return plots.get(p);
 }
 const list=places.filter(p=>p.coords&&!p.date&&(['Settlement','Fortress','Landmark'].includes(p.kind)||named.includes(p.name)||p.name==='Eregion'))
 .map(p=>({p,...plot(p)}))
 .sort((a,b)=>rank(a.p)-rank(b.p));
 let version;
 function get(p,city=true,bridge=true,factor=1){
  if(!p?.coords||p.date)return null;
  const id=p.name+Number(city)+Number(bridge&&crossings.has(p.name))+'/'+factor;
  const cached=models.get(id);
  if(!cached||cached.mesh&&cached.version!==version){
   const {x,y,angle}=plot(p),h=altitude(x,y);
   // Terrain tiles arrive asynchronously. Refit only when the terrain
   // under this site changes, retaining the cached mesh during a drag.
   const sample=[h,altitude(x+.41,y+.47),altitude(x-.69,y+.19),altitude(x+.16,y-.58)];
   if(cached&&sample.every((v,i)=>v===cached.sample[i]))cached.version=version;
   else models.set(id,{sample,version,mesh:buildModel(p,(u,v)=>altitude(x+u,y+v)-h,city,bridge,angle,factor)});
  }
  return models.get(id).mesh;
 }
 // Tapping an icon never moves a building into a different level of detail.
 // A named part of a larger model is drawn only when explicitly selected.
 const canShow=(m,v,focused)=>v.z>=[4.2,8.35,10.6,focused?4.2:Infinity][m.rank];
 const canCross=(p,v,settings)=>settings.bridges&&crossings.has(p.name)&&v.z>=(crossingPins.has(p.name)?3.12:4.2);
 function draw(ctx,v,settings,reserve=null){
  version=v.reliefVersion;current.clear();hits.length=0;
  if((!settings.models&&!settings.bridges)||v.original||v.z<3.12){layers.clear();return current}
  const index=new Set(),sites=[],occupied=reserve?[reserve]:[];
  const selected=settings.selected?.place||settings.selected?.name;
  for(const entry of list){
   const {x,y,p}=entry,focused=selected===p.name;
   const terrain=altitude(x,y),[px,py]=project(v,x,y,terrain),pad=18*v.z;
   if(px< -pad||py< -pad||px>v.w+pad||py>v.h+pad)continue;
   const allow=focused||settings.marks&&(!settings.groups.size||(p.groups||[p.group]).some(g=>settings.groups.has(g)));
   const bridge=canCross(p,v,settings);
   let city=allow&&settings.models&&!!v.lift&&!crossingPins.has(p.name);
   if(!city&&!bridge)continue;
   let m=get(p,city,bridge);
   if(!m)continue;
   if(city&&!canShow(m,v,focused)){
    if(!bridge)continue;
    city=false;m=get(p,false,true);
   }
   const candidate={...entry,m,city,bridge,focused,terrain,px,py};
   if(focused)sites.unshift(candidate);else sites.push(candidate);
  }
  const visible=[];
  // A selected feature always has first choice. Crossings must remain
  // bank-to-bank, so their geometry is never scaled away from either shore.
  for(const site of sites){
   const {p,x,y,city,bridge,focused,terrain,px,py}=site;
   let m=site.m;
   const blocked=box=>occupied.some(r=>overlaps(r,box,3));
   const candidates=bridge&&city&&!focused?[m,get(p,false,true)]:[m];
   let placed=false;
   for(m of candidates){
    if(placed||!m)break;
    // The Deeping Wall meets both spurs. The Argonath need both banks.
    const fixed=bridge||focused||m.key==='Helm’s Deep'||m.key==='Argonath'||m.key==='Erebor'||m.key==='Black Gate';
    for(const factor of (fixed?[1]:[1,.79,.62,.49])){
     const scale=m.scale*factor;
     if(!focused&&factor<1&&scale*v.z<2.1)break;
     if(occupied.length&&blocked(footprint(v,m,x,y,terrain,scale)))continue;
     const key=[v.preview,v.z,v.bearing,v.angle,v.perspective,v.perspective?v.x:0,v.perspective?v.y:0,v.w,v.h,scale,ctx.canvas.width,v.reliefVersion].join();
     let data=layers.get(p);
     if(!data||data.m!==m||data.key!==key||!data.full&&(data.cx!==px||data.cy!==py)){
      const canvas=data?.canvas||makeCanvas();
      // Collision fitting changes the footing's position on the slope.
      const fitted=factor===1?m:get(p,city,bridge,factor);
      const view=renderSite(v,fitted,x,y,altitude,canvas,ctx.canvas.width/v.w,scale);
      if(!view){layers.delete(p);break}
      data={...view,m,key,canvas,full:view.l> -11&&view.r<v.w+11&&view.a> -11&&view.b<v.h+11};
      layers.set(p,data);
     }
     const rect=data.rect.map((u,j)=>u+(j%2?py-data.cy:px-data.cx));
     if(blocked(rect))continue;
     index.add(p);occupied.push(rect);
     current.set(p.name,rect);
     visible.push({p,data,x:data.l+px-data.cx,y:data.a+py-data.cy});
     placed=true;break;
    }
   }
   if(visible.length>=28)break;
  }
  // Strongest landmark is drawn last, above softer neighbouring shadows.
  for(const hit of visible.reverse()){
   const d=hit.data;
   ctx.drawImage(d.canvas,hit.x,hit.y,d.r-d.l,d.b-d.a);
   hits.push(hit);
  }
  for(const p of layers.keys())if(!index.has(p))layers.delete(p);
  return current;
 }
 // Only solid pixels are targets. Gaps between roofs and castle windows
 // are still terrain. Locate the clicked face for height-aware wheel zoom.
 draw.hit=(x,y)=>{
  for(let i=hits.length-1;i>=0;i--){
   const hit=hits[i],d=hit.data;
   const u=(x-hit.x)/(d.r-d.l),v=(y-hit.y)/(d.b-d.a);
   if(u<0||u>=1||v<0||v>=1)continue;
   const h=d.heights[Math.floor(u*d.W)+d.W*Math.floor(v*d.H)];
   if(Number.isFinite(h))return {p:hit.p,h};
  }
  return null;
 };
 draw.has=p=>!!get(p);
 draw.center=p=>{
  const {x,y}=plot(p);
  return [x,y];
 };
 draw.active=(p,v,settings)=>{
  if(!p?.coords||v.original||v.z<3.12)return false;
  if(canCross(p,v,settings))return true;
  const m=settings.models&&v.lift&&get(p,true,false);
  return !!m&&canShow(m,v,true);
 };
 return draw;
}
