import {crossing,crossings,crossingPins} from './bridges.js?v=17';
import {citadel} from './citadels.js?v=17';
import {town,village} from './towns.js?v=17';
import {hollin} from './hollin.js?v=17';
import {approaches} from './approaches.js?v=17';

// Local x is east, y south and z vertical. Every face becomes triangles.
// Keep the original three-dimensional coordinates for both the camera and sun.
const tau=2*Math.PI;
export function geometry(){
 const points=[],triangles=[],footings=[],paths=[];
 function face(poly,hex){
  // Down-facing floors and closed rings are candidates for a footing.
  // Keep the vertex references through siting, bearing and scaling.
  if(poly.length>=3&&poly.every(p=>p[2]===poly[0][2])&&poly[0][2]<=.135){
   const [a,b,c]=poly;
   if((b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0]))footings.push([poly,hex]);
  }
  const first=points.length;
  const color=parseInt(hex.slice(1),16);
  points.push(...poly);
  for(let i=1;i<poly.length-1;i++){
   const A=poly[0],B=poly[i],C=poly[i+1];
   const u=B[0]-A[0],v=B[1]-A[1],w=B[2]-A[2],p=C[0]-A[0],q=C[1]-A[1],r=C[2]-A[2];
   const nx=v*r-w*q,ny=w*p-u*r,nz=u*q-v*p,len=Math.hypot(nx,ny,nz);
   if(len<.000001)continue;
   triangles.push([first,first+i,first+i+1,color,nx/len,ny/len,nz/len]);
  }
 }
 function join(a,b,color){
  for(let i=0;i<a.length;i++){
   const next=(i+1)%a.length;
   face([a[i],a[next],b[next],b[i]],color);
  }
  face(a.slice().reverse(),color);face(b,color);
 }
 function tube(x,y,z,r0,r1,h,color,count=12,rot=0){
  const ring=(r,k)=>Array.from({length:count},(_,i)=>{
   const a=i*tau/count+rot;
   return [x+r*Math.cos(a),y+r*Math.sin(a),z+k];
  });
  join(ring(r0,0),ring(r1,h),color);
 }
 function box(x,y,z,w,d,h,color,rot=0){
  const c=Math.cos(rot),s=Math.sin(rot);
  const corners=k=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>[x+(u*c-v*s)*.5,y+(u*s+v*c)*.5,z+k]);
  join(corners(0),corners(h),color);
 }
 function house(x,y,z,w,d,h,cap,wall,roof,a=0){
  const c=Math.cos(a),s=Math.sin(a);
  const pt=(u,v,k)=>[x+c*u-s*v,y+s*u+c*v,z+k];
  box(x,y,z,w,d,h,wall,a);
  for(const sign of [-1,1]){
   const end=w*.5*sign,eave=d*.5*sign;
   face([pt(end,-d/2,h),pt(end,d/2,h),pt(end,0,h+cap)],wall);
   const p=w*.55;
   face([pt(-p,eave*1.14,h-.14*cap),pt(p,eave*1.14,h-.14*cap),pt(p,0,h+cap),pt(-p,0,h+cap)],roof);
   if(w>.75&&h>.6){
    for(let i=-1;i<=1;i+=2){
     const u=w*i*.27,v=eave*1.003,dx=Math.min(.09,w*.066);
     face([pt(u-dx,v,h*.41),pt(u+dx,v,h*.41),pt(u+dx,v,h*.72),pt(u-dx,v,h*.72)],'#483625');
    }
   }
  }
 }
 // Sample the whole perimeter, including the space between corner
 // posts. A hill may fall away sharply halfway along a straight wall.
 function path(poly,color){
  paths.push([poly,color]);points.push(...poly);
 }
 function underpin(ground,scale){
  const feet=footings.splice(0),V=.81*scale;
  const depth=(x,y)=>ground(scale*x,scale*y)/V;
  for(const [poly,tint] of paths){
   for(const p of poly)p[2]=depth(p[0],p[1])+.026;
   face(poly,tint);
  }
  for(const [ring,tint] of feet){
   const timber=tint==='#63432e'||tint==='#493326';
   const stone=timber?tint:tint==='#526537'?'#676942':'#81796b';
   for(let j=0;j<ring.length;j++){
    const a=ring[j],b=ring[(j+1)%ring.length],z=a[2];
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*scale*9));
    let low=Infinity;
    for(let i=0;i<=n;i++)low=Math.min(low,depth(a[0]+dx*i/n,a[1]+dy*i/n));
    if(low>=z-.015)continue;
    const floor=low-.073/V;
    face([a,b,[b[0],b[1],floor],[a[0],a[1],floor]],stone);
   }
  }
 }
 return {face,path,tube,box,house,points,triangles,underpin};
}
export const variants=new Map([
 ['Narchost','Black Gate'],['Carchost','Black Gate'],['Towers of the Teeth','Black Gate'],
 ['Orthanc','Isengard'],['Hornburg','Helm’s Deep'],['Watchtower of Amon Sûl','Weathertop'],
 ['Last Homely House','Rivendell'],['Meduseld','Edoras'],['Front Gate of Erebor','Erebor'],
 ['Citadel of Gondor','Minas Tirith'],['Doors of Durin','Moria']
]);
const forts=new Set(['Carn Dûm','Tower of Cirith Ungol','Durthang','Cair Andros','Causeway Forts','Narchost','Carchost']);
function frontier(name,b){
 const dark=name!=='Cair Andros'&&name!=='Causeway Forts';
 const stone=dark?'#766c65':'#c3b39c',roof=dark?'#403d3a':'#536066';
 const n=name==='Carn Dûm'?6:4,offset=Math.PI/n;
 for(let i=0;i<n;i++){
  const a=i*tau/n+offset,x=3.7*Math.cos(a),y=3.7*Math.sin(a);
  const mid=a+offset,k=3.7*Math.cos(offset);
  b.box(k*Math.cos(mid),k*Math.sin(mid),-.61,7.4*Math.sin(offset),.39,2.4,stone,mid+Math.PI/2);
  b.tube(x,y,-.6,.81,.65,3.8,stone,8);
  b.tube(x,y,3.2,.83,.76,.35,stone,8);
  b.tube(x,y,3.55,.76,0,1.58,roof,8);
  for(let j=0;j<5;j++){
   const f=(j/5-.42)*7.4*Math.sin(offset);
   b.box(k*Math.cos(mid)-f*Math.sin(mid),k*Math.sin(mid)+f*Math.cos(mid),1.75,.41,.42,.38,stone,mid);
  }
 }
 b.box(0,0,-.71,2.7,2.7,6.6,stone,.12);
 b.tube(0,0,5.9,2.16,.22,2.62,roof,4,Math.PI/4+.12);
 b.box(0,2.65,-.61,1.01,.22,1.94,'#42362c');
}
// The Great River. Each king raises his left hand towards the northern
// approach. Seen from upstream the axe belongs on the viewer's left.
function pillars(b){
 for(const s of [-1,1]){
  const x=s*2.7,c='#b9b09e',e='#d1c9b5',r='#918878',a='#766f65';
  b.box(x,0,-1.7,2.68,2.91,2.48,a);
  b.box(x,0,.78,2.46,2.58,.376,r);
  b.box(x,0,1.15,2.59,2.71,.24,c);
  // Fan the cloak around the feet. Its folds narrow into the belt.
  b.tube(x,.08,1.39,1.08,.738,3.21,c,12);
  for(let i=0;i<16;i++){
   const t=i*tau/16;
   const fold=(angle,rad,z)=>[x+rad*Math.cos(angle),.08+rad*Math.sin(angle),z];
   for(const k of [-1,1])b.face([fold(t,.79,4.63),fold(t,1.24,1.39),
    fold(t+k*.20,1.04,1.39),fold(t+k*.20,.72,4.63)],i%3?c:r);
  }
  b.tube(x,.08,4.52,.804,.79,.24,r,12);
  b.tube(x,.08,4.76,.73,.996,1.53,c,10);
  b.tube(x,.08,6.29,1,.50,.31,e,10);
  // Carve the face beneath a deep brow and the points of the crown.
  b.tube(x,-.1,6.44,.45,.57,1.18,c,10);
  b.tube(x,-.1,7.56,.63,.57,.30,e,10);
  for(let j=0;j<8;j++)b.tube(x+.507*Math.cos(j*tau/8),-.1+.507*Math.sin(j*tau/8),7.84,.12,.02,j%2?.28:.48,e,4);
  for(const k of [-1,1]){
   b.box(x+.435*k,.028,6.29,.274,.645,1.30,r);
   b.box(x+.163*k,-.596,7.19,.23,.121,.072,a);
   b.box(x+.16*k,-.633,7.30,.302,.117,.086,e);
  }
  b.tube(x,-.627,6.984,.13,.057,.345,e,5);
  b.tube(x,-.465,s<0?6.24:6.42,.052,.334,s<0?.69:.51,r,8);
  b.box(x-.955,-1.046,5.81,.53,2.18,.562,c);
  b.box(x-.955,-1.91,5.765,.611,.212,.642,r);
  b.box(x-.955,-2.134,5.988,.45,.244,.543,e);
  for(let i=0;i<4;i++)b.tube(x-1.11+.104*i,-2.134,6.48,.055,.041,.32-.037*Math.abs(i-1),e,5);
  b.box(x-.73,-2.19,6.19,.14,.123,.234,c);
  b.tube(x+.936,-.178,4.37,.273,.37,1.925,c,8);
  b.box(x+.973,-.61,4.44,.45,.91,.412,c);
  b.tube(x+.973,-.96,1.386,.09,.089,4.28,a,7);
  for(const k of [-1,1]){
   const edge=z=>[x+1.50,-.96+k*.073,z];
   const root=z=>[x+.91,-.96+k*.073,z];
   b.face([root(5.15),root(5.56),edge(5.772),edge(4.905)],r);
  }
 }
}
// Heights in the builder are in local architectural units. The renderer
// maps them to terrain units before projecting either the city or its bridge.
const scales=new Map([
 ['Minas Tirith',.98],['Osgiliath',.96],['Minas Morgul',.84],
 ['Isengard',.95],['Moria',.69],['Erebor',.79],['Rivendell',.9],['Weathertop',.75],
 ['Edoras',.61],['Helm’s Deep',.88],['Dale',.69],['Esgaroth',.7],['Argonath',.84],
 ['Front Porch',.219],['Elvenking’s Hall',.68],['Hobbiton',.51],['Bag End',.61],
 ['Eregion',.37],['House of the Mírdain',.27],['Hollin Ridge',.32],
 ['Hobbiton Mill',.295],['Bridge Inn',.36]
]);
const capitals=new Set(['Hobbiton','Bree','Rivendell','Edoras','Caras Galadhon','Grey Havens',
 'Esgaroth','Pelargir','Dale','Beorn’s Hall','Elvenking’s Hall']);
// Each set of tunnels has its own surface landmark. Keep the link separate
// from model variants so an entrance is never also drawn above the tunnels.
const mine=['Moria','Chamber of Mazarbul','Bridge of Khazad-dûm',
 'Endless Stair','Twenty-first Hall','First Hall of Moria','Second Hall of Moria'];
export const surfaceSite=new Map([...mine.map(name=>[name,'Doors of Durin']),
 ['Goblin-town','Front Porch'],['Gollum’s Lake','Front Porch']]);
export const underground=new Set(surfaceSite.keys());
export function buildModel(place,ground=()=>0,includeTown=true,includeBridge=true,angle=0,factor=1){
 const name=place.name;
 if(underground.has(name)||place.date)return null;
 const b=geometry(),key=variants.get(name)||name;
 const span=includeBridge&&crossings.has(name);
 let scale=.96,rank=0;
 const relative=s=>(x,y)=>ground(x*s*factor,y*s*factor)/(s*factor*.81);
 if(crossingPins.has(name)||!includeTown){
  if(!span)return null;
 }else if(citadel(key,b,relative(scales.get(key)??scale))){
  // The actual gate of Moria stands at the western door.
 }else if(key==='Argonath')pillars(b);
 else if(hollin(key,b,relative(scales.get(key)??1)))rank=1;
 else if(town(key,b,relative(scales.get(key)??.56))){
  if(!capitals.has(key)){rank=1;scale=.56}
 }else if(forts.has(key)){frontier(key,b);rank=1;scale=.54}
 else if(place.kind==='Settlement'){
  rank=2;scale=.32;
  village(key,b,relative(scales.get(key)??scale));
 }
 else if(!span)return null;
 if(variants.has(name)&&name!=='Doors of Durin')rank=3;
 scale=(scales.get(key)??scale)*factor;
 const offset=(x,y,h)=>{
  for(const p of new Set(b.points)){
   p[0]+=x/scale;p[1]+=y/scale;p[2]+=h/(scale*.81);
  }
 };
 if(name==='Elvenking’s Hall')offset(-.34,-1.84-3.72*scale,ground(-.34,-2.36));
 if(name==='Hobbiton Mill')offset(-1.52,-.09,ground(-1.8,-.52));
 if(name==='Bridge Inn')offset(-1.98,-1.04,ground(-1.98,-1.04));
 // Keep the mill end of the village at the river and leave space on
 // the north side of the Hill for Overhill and its road.
 if(name==='Hobbiton')offset(0,-3.66*scale,0);
 if(name==='Bag End')offset(0,-2.33*scale,0);
 // The Porch opens to the west. The wall and the statues have
 // matching rock abutments in the relief builder.
 if(key==='Front Porch')angle+=1.05;
 if(key==='Helm’s Deep')angle+=.25;
 if(key==='Argonath')angle-=.5;
 if(angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  for(const p of new Set(b.points)){
   const [x,y]=p;
   p[0]=x*c-y*s;p[1]=x*s+y*c;
  }
  for(const t of b.triangles){
   const x=t[4],y=t[5];
   t[4]=x*c-y*s;t[5]=x*s+y*c;
  }
 }
 // Extend city foundations before adding an open span. The bridge
 // builder samples the banks and leaves the space between piers open.
 if(includeTown)approaches(key,b,scale,ground);
 b.underpin(ground,scale);
 if(span)crossing(b,name,scale,ground);
 // Index shared corners just once. Projecting the seven circles of the
 // White City is costly during camera movements.
 const points=[],indices=new Map();
 const remap=b.points.map(p=>{
  const id=p.join(',');
  if(!indices.has(id)){indices.set(id,points.length);points.push(p)}
  return indices.get(id);
 });
 for(const triangle of b.triangles)for(let i=0;i<3;i++)triangle[i]=remap[triangle[i]];
 return {key,scale,rank,span,points,triangles:b.triangles};
}
