import fs from 'node:fs';
import {execFileSync as run} from 'node:child_process';
import assert from 'node:assert/strict';
import {cascades} from '../dist/sea.js';
const d=JSON.parse(fs.readFileSync('geography.json','utf8')), out=process.argv[2]||'.';
const coords=[];
for(let [name,id] of [['land',1],['lakes',2],['rivers',3],['forests',4],['roads',5]]){
 for(let f of d[name]){
  const points=f.points||f;
  coords.push([id,f.width||1,points.length,...points.flat()].join(' '));
 }
}
// Height controls are named by their exact bend in the road. Interpolate
// the grade by distance travelled, including the return side of hairpins.
const climbs=JSON.parse(fs.readFileSync('grades.json','utf8'));
for(const {road,profile} of climbs){
 const route=d.roads[road],points=[];
 let last=-1,previous;
 for(const [x,y,z] of profile){
  const end=route.findIndex(([a,b],j)=>j>last&&a===x&&b===y);
  assert(end>last,'Missing control on road '+road+' at '+[x,y]);
  if(last<0)points.push(x,y,z);
  else{
   const distances=[];
   let length=0;
   for(let j=last+1;j<=end;j++){
    length+=Math.hypot(route[j][0]-route[j-1][0],route[j][1]-route[j-1][1]);
    distances.push(length);
   }
   assert(length>0&&Math.abs(z-previous)<.82*length,'Excessive grade on road '+road);
   for(let j=last+1;j<=end;j++)points.push(...route[j],previous+(z-previous)*distances[j-last-1]/length);
  }
  last=end;previous=z;
 }
 const radius=road===20?1.32:road===25?1.08:3.85;
 coords.push([7,radius,points.length/3,road,...points].join(' '));
}
const sites=JSON.parse(fs.readFileSync('terraces.json','utf8')), places=JSON.parse(fs.readFileSync(out+'/places.json','utf8'));
for(const [name,[radius,h,dx=0,dy=0]] of Object.entries(sites)){
 const [n,e]=places.find(p=>p.name===name).coords;
 coords.push([6,1,2,e*1300/1024+dx,(768-n)*1300/1024+dy,radius,h].join(' '));
}
// Small settlements follow the local slope. Large sites have an explicit
// valley or hill profile. Leave tunnel mouths and river crossings alone.
for(const p of places){
 if(!p.coords||sites[p.name]||!['Settlement','Fortress'].includes(p.kind))continue;
 if(['Moria','Goblin-town','Esgaroth','Helm’s Dike','Towers of the Teeth','Carchost','Narchost','Underharrow'].includes(p.name))continue;
 const [n,e]=p.coords;
 coords.push([8,1,1,e*1300/1024,(768-n)*1300/1024].join(' '));
}
fs.writeFileSync('geometry.txt',coords.join('\n'));
fs.mkdirSync(out+'/detail',{recursive:true});
fs.mkdirSync(out+'/relief',{recursive:true});
fs.mkdirSync(out+'/banks',{recursive:true});
run('g++',['-std=c++17','-o','terrain','-march=native','-ffast-math','-fopenmp','-O3','terrain.cpp','-l:libwebp.so.7']);
const reliefOnly=process.argv.includes('--relief-only');
run('./terrain',reliefOnly?[out,'--relief-only']:[out],{stdio:'inherit'});
if(reliefOnly)process.exit(0);
run(process.execPath,['stone.mjs',out],{stdio:'inherit'});
// Check the generated elevation and water grids, including any procedural
// bends in the rivers and smoothing under roads. The browser samples these
// grids at three pixels per unit on the 1300 × 975 cartographic sheet.
const z=fs.readFileSync('elevation.raw'),water=fs.readFileSync('water.raw');
const index=(name,dx=0,dy=0)=>{
 const [n,e]=places.find(p=>p.name===name).coords;
 return Math.round(3*(e*1300/1024+dx))+3900*Math.round(3*((768-n)*1300/1024+dy));
};
const exceptions=['Dead Marshes','Midgewater Marshes','Nindalf','Gollum’s Lake'];
for(const p of places){
 if(p.kind==='Water'&&p.coords&&!exceptions.includes(p.name)){
  assert(water[index(p.name)]>0,'Water marker must touch its named feature: '+p.name);
 }
}
for(const name of ['Edoras','Aldburg','Dale','Minas Tirith','Doors of Durin','Dimrill Gate','Parth Galen','Durin’s Stone','Grimslade']){
 assert.equal(water[index(name)],0,name+' must be on dry ground');
}
for(const name of ['Cair Andros','Tol Brandir','Fords of Isen']){
 assert.equal(water[index(name)],0,name+' needs an island');
 for(const side of [-1,1]){
  assert(Array.from({length:15},(_,j)=>water[index(name,side*(j+1)/3)]).some(v=>v>0),
   'Missing channel on one side of '+name);
 }
}
assert(z[index('Starkhorn')]>z[index('Dunharrow')]);
assert(z[index('Durin’s Stone')]>z[index('Mirrormere')]);
const height=(x,y)=>z[Math.round(x*3)+3900*Math.round(y*3)]/6;
// Exercise the exact lips used by the renderer, including both tiers of
// the Sirannon and the River Running. The entire centre line must be wet.
for(const [x,y,dx,dy,gap] of cascades){
 const head=t=>height(x+t*dx,y+t*dy);
 for(const t of gap?[0,gap]:[0])assert(head(t-.5)>head(t+.5)+.5,'Missing waterfall at '+[x,y,t]);
 for(let i=-5;i<=Math.ceil(10*gap)+5;i++){
  assert(water[Math.round(3*(x+dx*i/10))+3900*Math.round(3*(y+dy*i/10))],'Break in waterfall at '+[x,y]);
 }
}
const front=index('Front Gate of Erebor');
assert(!water[front]&&z[index('Front Gate of Erebor',0,-1)]>z[front]+15,'Erebor needs a dry threshold below a cliff');
assert(water[index('Front Gate of Erebor',0,1)]&&z[index('Front Gate of Erebor',0,1)]<z[front]-4,'The River Running must emerge under the gate');
assert(!water[index('Front Gate of Erebor',-1,1)],'Keep the approach to the stair dry');
let upstream=Infinity;
for(const [x,y] of d.rivers.find(r=>r.name==='Wellinghall stream').points){
 const k=Math.round(x*3)+3900*Math.round(y*3);
 assert(water[k]&&z[k]<=upstream,'Interrupted or uphill Wellinghall stream at '+[x,y]);
 upstream=z[k];
}
for(const dx of [-2.89,2.88])for(const dy of [-1.67,2.33]){
 assert(!water[index('Caras Galadhon',dx,dy)],'The city must stand clear of the Silverlode');
}
// Test the whole pass, including the low ground behind both spurs.
// A route over the valley floor must depend on the gate being open.
function passable(closed,ceiling){
 const cols=166,rows=163,seen=new Uint8Array(cols*rows);
 const point=(x,y)=>Math.round(3*(x-850))+cols*Math.round(3*(y-575));
 const goal=point(886.133,611.914),queue=[point(875.977,594.141)];
 const a=2.57,c=Math.cos(a),s=Math.sin(a);
 for(let offset=0;offset<queue.length;offset++){
  const i=queue[offset];
  if(i===goal)return true;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const j=i+dx+cols*dy;
   if(j<0||j>=seen.length||seen[j]||Math.abs(j%cols-i%cols)>1)continue;
   seen[j]=1;
   const x=850+j%cols/3,y=575+Math.floor(j/cols)/3;
   if(height(x,y)>=ceiling)continue;
   const u=Math.abs((x-878.515625)*c+(y-597.94921875)*s);
   const v=-(x-878.515625)*s+(y-597.94921875)*c;
   if(closed&&u<7.47&&Math.abs(v+.263*Math.max(0,u-2.34))<.35)continue;
   queue.push(j);
  }
 }
 return false;
}
assert(passable(false,9)&&!passable(true,15),'A way around the Morannon is open or the road through it is obstructed');
for(const s of [-6,6]){
 assert(z[index('Black Gate',s*Math.cos(2.57),s*Math.sin(2.57))]>z[index('Black Gate')]+12,'Missing spur at the Morannon');
}
for(const {road,profile} of climbs)for(const [x,y,h] of profile){
 assert(Math.abs(height(x,y)-h)<.38,'Detached road at '+[road,x,y]);
}
// A coastal falloff used to drop dry samples around this high lake to zero.
const level=z[index('Mirrormere')];
for(let y=-7;y<=7;y++)for(let x=-7;x<=7;x++){
 const i=index('Mirrormere',x/3,y/3);
 assert(z[i]>=level-1,'Sunken bank at Mirrormere');
 if(water[i])assert(Math.abs(z[i]-level)<=1,'Irregular lake surface');
}
const landing=places.find(p=>p.name==='Mirrormere').routeCoords;
assert.equal(water[Math.round(landing[1]*3900/1024)+3900*Math.round((768-landing[0])*3900/1024)],0);
const meadow=z[index('Grimslade')];
for(let i=1;i<=27;i++){
 assert(z[index('Grimslade',i/3,0)]<meadow+10,'Westfold blocked to the east');
 assert(z[index('Grimslade',0,-i/3)]<meadow+10,'Westfold blocked to the north');
}
assert(z[index('Dunharrow')]>z[index('Underharrow')]);
// A road can hit every elevation control and still stand on a narrow
// artificial ridge. Probe across the climb as well as along the route.
for(const [x,y] of climbs.find(t=>t.road===20).profile){
 if(x<645.28||x>647.37)continue;
 assert(height(x+.67,y)>height(x-.67,y)+.49,'Missing eastern cliff at '+[x,y]);
}
for(const [x,y] of climbs.find(t=>t.road===1).profile){
 const top=Math.max(height(x-1,y),height(x+1,y),height(x,y-1),height(x,y+1));
 assert(top>=height(x,y)-.18,'Isolated ridge on the High Pass at '+[x,y]);
}
assert(z[index('Edoras')]>z[index('Edoras',0,-6)]);
assert(z[index('Edoras')]<z[index('Dunharrow')]);
assert(z[index('Mindolluin')]>z[index('Minas Tirith')]);
// Coordinates in the local frame of helmsDeep() with its .88 scale and
// .25 radian bearing. Check the river, not just the centre of the pin.
const gate=(x,y)=>index('Helm’s Deep',.88*(Math.cos(.25)*x-Math.sin(.25)*y),
  .88*(Math.sin(.25)*x+Math.cos(.25)*y));
assert(water[gate(.679,-1.01)]>0,'Culvert needs to span the Deeping-stream');
assert.equal(water[gate(-2.04,-5.175)],0,'Ramp must end on dry land');
assert(z[gate(5.93,.03)]>z[gate(0,0)]+6*.88*.81*2.39,'Deeping Wall must extend into its spur');
assert(z[gate(-4.27,.17)]>z[gate(0,0)]+6*.88*.81*1.97,'Hornburg must meet the western cliff');
const kings=z[index('Argonath')]+6*.84*.81*8.32;
for(const name of ['Tol Brandir','Amon Hen','Amon Lhaw']){
 assert(z[index(name)]<kings,'Adjust the height of '+name+' relative to the Argonath');
}
for(const f of ['water','elevation']){
 run('convert',['-size','3900x2925','-depth','8','gray:'+f+'.raw','-define','png:color-type=0',out+'/'+f+'.png']);
}
