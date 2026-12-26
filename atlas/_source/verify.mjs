import {journeySelection,quests} from './dist/journeys.js';
import {crossings} from './dist/bridges.js';
import {modelLayer,overlaps} from './dist/models.js';
import {buildModel,underground,surfaceSite} from './dist/architecture.js';
import {visibility,paintRoutes} from './dist/trails.js';
import {pick,project,centerFor} from './dist/camera.js';
import {unpackRelief,packRelief,side} from './dist/relief.js';
import {drawForest} from './dist/forest.js';
import {createHash} from 'node:crypto';
import {discoveries} from './dist/discover.js';
import {miniature} from './dist/miniatures.js';
import {readFileSync as read,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const load=f=>JSON.parse(read('dist/'+f+'.json','utf8'));
const places=load('places'), history=load('history'), paths=load('paths');
const key=s=>s.normalize('NFD').toLowerCase().replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/[^a-z0-9]/g,'');
const valid=([y,x])=>x>=0&&x<=1024&&y>=0&&y<=768;
const names=new Set();
for(const p of places){
 assert(!names.has(key(p.name)),'Duplicate name: '+p.name);
 assert(p.description&&p.name&&p.kind&&p.group);
 assert(Array.isArray(p.aliases)&&Array.isArray(p.quests));
 assert(p.offMap?p.coords===null:valid(p.coords),p.name);
 names.add(key(p.name));
}
for(const [query,target] of [['khazad dum','Moria'],['Imladris','Rivendell'],['Minas Anor','Minas Tirith'],['Orodruin','Mount Doom'],['Westernesse','Númenor']]){
 assert(places.find(p=>p.name===target).aliases.map(key).includes(key(query)));
}
assert(places.filter(p=>!p.date).length>=505);
assert.equal(places.filter(p=>p.quests.includes('Quest for Erebor')).length,17);
assert.equal(places.filter(p=>p.quests.includes('Quest of the Ring')).length,30);
const periods=['Dawn','First Age','Second Age','Third Age','Fourth Age'];
assert.deepEqual([...new Set(history.map(e=>e.era))],periods);
assert.equal(history.length,200);
assert.equal(history.filter(e=>!!e.coords).length,158);
assert.equal(new Set(history.map(e=>key(e.title))).size,history.length);
for(const [i,e] of history.entries()){
 assert(e.date&&e.source&&e.place&&e.title&&e.description);
 assert(!i||periods.indexOf(e.era)>=periods.indexOf(history[i-1].era));
 assert(!e.coords||valid(e.coords));
 assert(places.some(p=>[p.name,...p.aliases].map(key).includes(key(e.place))),'missing place for '+e.place);
}
assert.equal(paths.length,8);
for(const p of paths){
 assert(p.lines.length&&p.lines.flat().every(([x,y])=>x>=0&&x<=1300&&y>=0&&y<=975));
}
const eligible=places.filter(p=>p.coords&&!p.date);
assert(eligible.length>=457);
const newPins=places.slice(480,528);
assert.equal(newPins.length,48);
for(const p of newPins){
 assert(p.coords&&p.art&&p.approx&&!p.date,p.name);
 const previous=places.filter(t=>t!==p).flatMap(t=>[t.name,...t.aliases]).map(key);
 assert(!previous.includes(key(p.name)),'Duplicate pin '+p.name);
}
// A manual path outlives a quest, an automatic path does not. Reopening
// the panel does not change provenance or a traveller’s chosen leg.
for(const i of [0,1]){
 const j=journeySelection(),other=1-i;
 j.quest(i);assert.equal(j.active,quests[i]);assert.deepEqual([...j.routes],[i]);
 j.quest();assert.equal(j.routes.size,0);
 j.quest(i);j.quest(other);assert.deepEqual([...j.routes],[other]);
 j.quest();assert.equal(j.routes.size,0);
 j.path(i,true);j.path(3,true);j.leg.set(3,2);
 j.quest(i);j.quest();assert.deepEqual([...j.routes],[i,3]);
 j.quest(i);j.quest(other);j.quest();assert.deepEqual([...j.routes],[i,3]);
 assert.equal(j.leg.get(3),2);
 j.quest(i);j.path(i,false);assert.equal(j.active,'');assert.deepEqual([...j.routes],[3]);
 j.quest(i);j.showAll(paths);j.quest();assert.equal(j.routes.size,paths.length);
 assert.equal(j.leg.size,0);j.reset();assert.equal(j.routes.size,0);
}
const next=discoveries(places);
let current=null;
for(let loop=0;loop<3;loop++){
 const seen=new Set();
 for(let i=0;i<eligible.length;i++){
  const p=next(current);
  assert(eligible.includes(p)&&p!==current&&!seen.has(p));
  current=p;seen.add(p);
 }
}
const pictures=new Set();
for(const p of [...places,...history]){
 const data=read('dist/'+p.art);
 assert(data.length>1000&&data.toString('ascii',8,12)==='WEBP',p.art);
 assert.equal(data.toString('ascii',12,16),'VP8 ');
 assert((data.readUInt16LE(26)&16383)>=750&&(data.readUInt16LE(28)&16383)>=320,p.art+' low resolution');
 const hash=createHash('sha256').update(data).digest('hex');
 assert(!pictures.has(hash),'Repeated picture '+p.art);
 pictures.add(hash);
}
for(const p of paths){
 assert.equal(p.lines.length,p.legs.length);
 assert.equal(p.stops.length,p.legs.length);
 for(const [i,names] of p.stops.entries())for(const name of names){
  const place=places.find(t=>t.name===name);
  const [north,east]=place.routeCoords??place.coords;
  if(place.routeCoords){
   assert.equal(name,'Mirrormere');
   assert(Math.hypot(north-place.coords[0],east-place.coords[1])<2);
  }
  assert(p.lines[i].some(([x,y])=>Math.hypot(east*1300/1024-x,(768-north)*1300/1024-y)<.005),name);
 }
}
assert(['Front Porch','Forest Gate'].every(p=>paths[0].stops[0].includes(p)));
assert([2,5].every(i=>paths[i].stops[0].includes('Ethring')));
assert(paths[1].stops[0].includes('Weathertop')&&paths[1].stops[0].includes('Bucklebury Ferry'));
assert.equal(paths[1].lines.length,1);
assert(!paths[1].stops[0].includes('Brandywine Bridge'));
assert.equal(paths[1].stops[0].at(-1),'Sammath Naur');
assert.equal(paths.flatMap(p=>p.lines).length,13);
let segments=0,hidden=0;
for(const p of paths){
 assert(!p.legs.some(l=>/homeward|returns|westward|grey havens/i.test(l)));
 for(const [j,leg] of p.lines.entries()){
  segments+=leg.length-1;
  for(const [a,b] of p.tunnels[j]){
   assert(a>=0&&a<b&&b<leg.length);
   hidden+=b-a;
  }
 }
}
assert(hidden>0);
const viewer={w:850,h:600,x:120,y:145,z:5,bearing:0,lift:1.04,cos:.79,perspective:0};
const hill=(x,y)=>Math.max(0,21-Math.hypot(x-120,y-155)*1.5);
for(const perspective of [0,.0015]){
 const v={...viewer,perspective};
 assert(!visibility(v,hill)(120,145,hill(120,145),425,300),'near ridge hides the trail');
 v.bearing=Math.PI;
 assert(visibility(v,hill)(120,145,hill(120,145),425,300),'far ridge reveals the trail');
}
let strokes=0,seams=0;
paintRoutes({beginPath(){},moveTo(){seams++},lineTo(){strokes++},stroke(){}},
 {...viewer,x:650,y:486,w:2000,h:1300,z:.9,lift:0,cos:1}, paths,
 {routes:new Set(paths.keys()),leg:new Map()},()=>0);
assert(seams>=paths.length&&strokes>=segments-hidden);
let built=0;
for(const p of places.filter(p=>p.coords&&!p.date)){
 const m=buildModel(p);if(!m)continue;
 assert(m.points.every(v=>v.every(Number.isFinite))&&m.triangles.length>20,p.name);
 assert(m.triangles.every(t=>t.every(Number.isFinite)),p.name);built++;
}
assert(built>=100);
for(const name of underground){
 assert.equal(buildModel(places.find(p=>p.name===name)),null,name);
 const site=places.find(p=>p.name===surfaceSite.get(name));
 assert(site?.coords&&buildModel(site),name+' has no surface model');
}
assert.equal(surfaceSite.get('Goblin-town'),'Front Porch');
for(const name of crossings.keys()){
 const p=places.find(t=>t.name===name);
 assert(p&&buildModel(p).span&&buildModel(p,()=>0,false,true).triangles.length>20);
 assert(!buildModel(p,()=>0,true,false)?.span);
}
for(const event of history.filter(p=>p.coords)){
 assert.deepEqual(event.coords,places.find(p=>[p.name,...p.aliases].map(key).includes(key(event.place))).coords,event.title);
}
console.log('Models, underground edges, rendered segments',built,hidden,strokes);
// Zoom into a curved surface under a fixed pixel, including oblique angles.
let cameraChecks=0;
for(const pitch of [0,24,37,60])for(const bearing of [0,.9,1.57,3.14159,-1.7,-.45])for(const gpu of [false,true]){
 const v={w:1120,h:700,z:3.24,x:610,y:382,bearing,lift:Math.sin(pitch*Math.PI/180)*1.72,cos:Math.cos(pitch*Math.PI/180)};
 v.perspective=gpu?v.z/v.h*v.lift*.16:0;
 const surface=(x,y)=>11+6*Math.sin(x*.13)*Math.cos(y*.11);
 for(const [x,y] of [[560,350],[325,578],[990,169],[90,215]]){
  const a=pick(v,x,y,surface);
  assert(Math.abs(a[2]-surface(a[0],a[1]))<.001||pitch===0);
  for(const z of [9.51,68,104]){
   const target={...v,z,perspective:gpu?v.lift*.21*z/v.h:0};
   [target.x,target.y]=centerFor(target,a,x,y);
   const [xx,yy]=project(target,a[0],a[1],surface(a[0],a[1]));
   assert(Math.hypot(xx-x,yy-y)<.001);cameraChecks++;
  }
 }
}
// Exercise the real z-buffer, scale reduction, culling and hit testing
// without depending on a browser or canvas package.
const canvas=()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})});
const frame={canvas:{width:680},drawImage(){}};
const sample=(x,y)=>2+.5*Math.sin(x*.19)*Math.cos(y*.68);
const layer=modelLayer(places,sample,canvas);
const landmark=name=>eligible.find(p=>p.name===name);
assert(landmark('Eregion').aliases.includes('Hollin'));
for(const name of ['Eregion','House of the Mírdain','Hollin Ridge'])assert(layer.has(landmark(name)),name);
for(const [site,parts] of [['Erebor',['Front Gate of Erebor']],['Black Gate',['Towers of the Teeth','Carchost','Narchost']]]){
 for(const name of parts)assert.deepEqual(layer.center(landmark(name)),layer.center(landmark(site)),name+' moved its parent gate');
}
let checks=0,visible=0;
for(const name of ['Helm’s Deep','Hobbiton','Minas Tirith','Argonath','Hornburg']){
 const p=places.find(t=>t.name===name),settings={models:true,bridges:true,selected:p,marks:true,groups:new Set()};
 for(const z of [3.8,4.21]){
  const v={...viewer,z,preview:true,angle:37};
  [v.x,v.y]=layer.center(p);
  assert.equal(layer.active(p,v,settings),z>4.2,name);
  const scene=layer(frame,v,settings);
  assert.equal(scene.has(name),z>4.2,name+' zoom threshold');
  if(z>4.2){
   const [l,t,r,b]=scene.get(name);
   let hit=false;
   for(let x=l;x<=r&&!hit;x++)for(let y=t;y<=b&&!hit;y++)hit=layer.hit(x,y)?.p===p;
   assert(hit,'Can click '+name+' without the icon');
  }
 }
}
for(const name of ['Helm’s Deep','Hornburg','Argonath','Ethring','Hobbiton','Brandywine Bridge','Minas Tirith','Esgaroth','Bree','Edoras','Black Gate']){
 const p=places.find(t=>t.name===name);
 assert(layer.has(p),name);
 const [x,y]=layer.center(p);
 for(const angle of [22,38,57])for(let i=0;i<8;i++)for(const gpu of [false,true]){
  const v={w:680,h:432,z:8+i*1.52,angle,bearing:i*Math.PI/4,preview:true,
   lift:Math.sin(angle*Math.PI/180)*1.72,cos:Math.cos(angle*Math.PI/180)};
  v.perspective=gpu?v.z/v.h*v.lift*.21:0;
  [v.x,v.y]=centerFor(v,[x,y,sample(x,y)],340,225);
  const scene=layer(frame,v,{selected:p,marks:true,models:true,bridges:true,groups:new Set()});
  assert(scene.has(name),name);
  for(const [a,ra] of scene)for(const [b,rb] of scene)if(a!==b)assert(!overlaps(ra,rb,2),a+' overlaps '+b);
  checks++;visible+=scene.size;
 }
}
console.log('Checked non-overlap across views and visible models',checks,visible);
console.log('Verified illustrations and cursor zoom cases',pictures.size,cameraChecks);
const art=new Set(places.map(p=>miniature(p.name)).filter(Boolean));
assert(art.size>=20);
for(const m of art){
 const data=read('dist/'+m);
 assert.equal(data.toString('ascii',8,12),'WEBP');
 assert(data.length>8000);
}
for(const f of ['atlas','terrain','relief','forest','roads','sea','map','symbols','miniatures','software','discover','camera','bridges','trails','architecture','siting','models','journeys','media','towns','citadels','hollin','approaches'])execFileSync(process.execPath,['--check','dist/'+f+'.js']);
const html=read('dist/index.html','utf8'),css=read('dist/atlas.css','utf8');
for(const [_,f] of [...html.matchAll(/(?:src|href)="([^"]+)"/g),...css.matchAll(/url\(([^)]+)\)/g)]){
 if(!/^["']?data:|^http/.test(f))assert(statSync('dist/'+f).size>0,f);
}
for(const asset of ['elevation.png','terrain.webp','middle-earth-map-3.png'])assert(statSync('dist/'+asset).size>0,asset);
const webp=(file,width,height)=>{
 const data=read('dist/'+file);
 assert.equal(data.toString('ascii',8,16),'WEBPVP8 ',file);
 assert.equal(data.readUInt16LE(26)&16383,width,file);
 assert.equal(data.readUInt16LE(28)&16383,height,file);
};
webp('terrain.webp',3900,2925);
webp('stone.webp',1024,1024);
// Simulate full exposure along the half-step seams of adjacent tiles.
// Coarse samples remain exact, and an unmasked bench stays level.
const plate=Buffer.alloc(492*492*4);
for(let i=0;i<plate.length;i+=4){plate[i]=120;plate[i+1]=15}
const nw=unpackRelief(plate,0,0),east=unpackRelief(plate,1,0),south=unpackRelief(plate,0,1);
for(let k=0;k<side;k++){
 assert.equal(nw[k*side+side-1],east[k*side]);
 assert.equal(nw[side*(side-1)+k],south[k]);
}
assert(nw.some(n=>n!==1920));
for(let i=0;i<side;i+=2)for(let j=0;j<side;j+=2)assert.equal(nw[i*side+j],1920);
for(let i=1;i<plate.length;i+=4)plate[i]=0;
assert(unpackRelief(plate,0,0).every(n=>n===1920));
// A leader one sample into the overlap belongs only to its eastern tile.
// The high nibble is used by the GPU alone. It must not lift the land.
for(let i=2;i<plate.length;i+=4)plate[i]=19<<3;
plate[4*(490+492*246)+2]|=5;
const grove=unpackRelief(plate,0,0),packed=packRelief(grove);
assert.equal(grove.crowns.length,0);
assert(packed.every((n,i)=>(n&4095)===grove[i]&&(n>>12)===9));
plate[4*(490+492*246)+2]=19<<3;
plate[4*(3+492*246)+2]|=5;
const wood=unpackRelief(plate,1,0);
assert.equal(wood.crowns.length,1);
assert.equal(wood.crowns[0].x,488/6);
assert.equal(wood.crowns[0].h,20);
for(let k=0;k<side;k++){
 assert.equal(grove[k*side+975],wood[k*side]);
 assert.equal(grove.foliage[k*side+975],wood.foliage[k*side]);
}
// A single patch in the outside column contributes to both sides of
// the interpolated edge, even if the whole first tile is otherwise bare.
const patch=Buffer.alloc(plate.length);
patch[4*(490+492*246)+2]=24<<3;
const edge=unpackRelief(patch,0,0);
patch.fill(0);
patch[4*(3+492*246)+2]=24<<3;
const other=unpackRelief(patch,1,0);
assert.equal(edge.foliage[488*side+975],12);
for(let k=0;k<side;k++)assert.equal(edge.foliage[k*side+975],other.foliage[k*side]);
for(const v of [{original:true,z:65},{original:false,z:6}])drawForest(null,v,[wood],null);
const geography=JSON.parse(read('cartography/geography.json','utf8'));
// Verify the join on a sloping surface. Each end of a ramp should sit
// just above the road, including after any local mesh rotation.
const landings=[
 ['Minas Tirith',2,4.4241,1.0701],['Edoras',2,0,-2.951],
 ['Bree',2,-.8719,5.3588],['Bree',0,5.2631,.2998],
 ['Rivendell',0,-3.2484,4.0852],['Rivendell',1,4.7836,-.8508],
 ['Fornost',2,1.6301,4.071],['Isengard',19,-.7981,5.8205],
 ['Doors of Durin',26,-.54734,-.95938],['Helm’s Deep',23,-.68551,-4.87515]
];
for(const [name,id,u,v] of landings){
 const place=landmark(name),[x,y]=layer.center(place),h=sample(x,y);
 const ground=(a,b)=>sample(x+a,y+b)-h;
 const {points,scale}=buildModel(place,ground);
 assert(points.some(([a,b,c])=>Math.hypot(a*scale-u,b*scale-v)<.001&&
  Math.abs(c*scale*.81-ground(u,v)-.014)<.003),'Detached landing at '+name);
 const r=geography.roads[id];
 assert(r.slice(1).some(([a,b],n)=>{
  const [p,q]=r[n],dx=a-p,dy=b-q;
  const t=Math.max(0,Math.min(1,((x+u-p)*dx+(y+v-q)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(p+t*dx-x-u,q+t*dy-y-v)<.001;
 }),'Road misses '+name);
}
const woodCity=layer.center(landmark('Caras Galadhon'));
for(const route of paths.filter(p=>p.stops.some(s=>s.includes('Caras Galadhon')))){
 assert(route.lines.some(l=>l.some(([x,y])=>Math.hypot(x-woodCity[0],y-woodCity[1])<.001)),route.name+' misses Caras Galadhon');
}
console.log('Verified road landings',landings.length);
for(const {road,profile} of JSON.parse(read('cartography/grades.json','utf8'))){
 const route=geography.roads[road];
 let last=-1,length=0;
 const span=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 for(const [x,y] of profile){
  const index=route.findIndex(([a,b],n)=>n>last&&a===x&&b===y);
  assert(index>last,'Missing bend in road '+road);
  if(last>=0)for(let k=last;k<index;k++)length+=span(route[k],route[k+1]);
  last=index;
 }
 assert(length>1.3*span(profile[0],profile.at(-1)),'Mountain trail straightened on road '+road);
}
const roadSource=read('dist/roads.js','utf8');
assert(roadSource.includes('const roads='+JSON.stringify(geography.roads)+';'),'Rebuild close-up road vectors after editing the geography');
for(let x=0;x<16;x++)for(let y=0;y<12;y++){
 webp('detail/'+x+'-'+y+'.webp',983,983);
 const name='dist/relief/'+x+'-'+y+'.webp',data=read(name);
 const bank=read('dist/banks/'+x+'-'+y+'.webp');
 assert.equal(bank.toString('ascii',8,16),'WEBPVP8L');
 assert.equal(bank.readUInt32LE(4)+8,bank.length);
 assert.equal(bank.readUInt32LE(21)&0x0fffffff,(491<<14)|491);
 assert.equal(data.toString('ascii',8,16),'WEBPVP8L',name);
 assert.equal(data.readUInt32LE(4)+8,data.length,name);
 assert.equal(data[20],47,name);
 const dimensions=data.readUInt32LE(21);
 assert.equal(1+(dimensions&16383),492,name);
 assert.equal(1+((dimensions>>>14)&16383),492,name);
}
for(const f of ['elevation','water']){
 const png=read('dist/'+f+'.png');
 assert.equal(png.readUInt32BE(16),3900);
 assert.equal(png.readUInt32BE(20),2925);
}
console.log('Atlas checks passed.',{tiles:192,landmarks:art.size},{locations:places.filter(p=>!p.date).length,mapLocations:places.filter(p=>p.coords&&!p.date).length,aliases:places.flatMap(p=>p.aliases).length,oldEvents:places.filter(p=>p.date).length,events:history.length,paths:paths.length});
