import fs from 'node:fs';
import {execFileSync as run} from 'node:child_process';
import assert from 'node:assert/strict';
const d=JSON.parse(fs.readFileSync('geography.json','utf8')), out=process.argv[2]||'.';
const coords=[];
for(let [name,id] of [['land',1],['lakes',2],['rivers',3],['forests',4],['roads',5]]){
 for(let f of d[name]){
  const points=f.points||f;
  coords.push([id,f.width||1,points.length,...points.flat()].join(' '));
 }
}
const sites=JSON.parse(fs.readFileSync('terraces.json','utf8')), places=JSON.parse(fs.readFileSync(out+'/places.json','utf8'));
for(const [name,[radius,h,dx=0,dy=0]] of Object.entries(sites)){
 const [n,e]=places.find(p=>p.name===name).coords;
 coords.push([6,1,2,e*1300/1024+dx,(768-n)*1300/1024+dy,radius,h].join(' '));
}
fs.writeFileSync('geometry.txt',coords.join('\n'));
fs.mkdirSync(out+'/detail',{recursive:true});
run('g++',['-std=c++17','-o','terrain','-march=native','-ffast-math','-fopenmp','-O3','terrain.cpp','-l:libwebp.so.7']);
run('./terrain',[out],{stdio:'inherit'});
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
for(const name of ['Edoras','Aldburg','Dale','Minas Tirith','Doors of Durin','Parth Galen']){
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
assert(z[index('Dunharrow')]>z[index('Underharrow')]);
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
