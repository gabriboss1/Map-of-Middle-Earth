import {journeySelection} from './journeys.js?v=17';
import {paintRoutes} from './trails.js?v=17';
import {drawForest} from './forest.js?v=17';
import {modelLayer} from './models.js?v=17';
import {crossingPins} from './bridges.js?v=17';
import {underground,variants} from './architecture.js?v=17';
import {project,pick,centerFor,unrotate,atHeight} from './camera.js?v=17';
import {miniature} from './miniatures.js?v=17';
import {badge} from './symbols.js?v=17';
import {WIDTH,HEIGHT} from './terrain.js?v=17';
const $=id=>document.getElementById(id);
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const large=new Map(Object.entries({
 'Hobbiton':'shire','Rivendell':'elven','Minas Tirith':'castle','Erebor':'mountain','Isengard':'tower','Barad-dûr':'tower','Moria':'gate','Grey Havens':'ship','Bree':'house','Helm’s Deep':'castle','Dol Guldur':'tower','Lothlórien':'pine','Edoras':'house','Mount Doom':'mountain','Fornost':'castle','Weathertop':'tower','Black Gate':'gate','Esgaroth':'ship','Pelargir':'ship','Caras Galadhon':'elven','Beorn’s Hall':'house','Minas Morgul':'castle','Dale':'house'
}));
const small=['Carn Dûm','Tharbad','Dol Amroth','Annúminas','Weathertop','Beorn’s Hall','Linhir','Amon Hen','Argonath','Fornost','Pelargir','Mount Gram','Bag End','Carrock','Dunharrow','Osgiliath','Esgaroth','Michel Delving','Buckland','Goblin-town','Budgeford','Cirith Ungol','Dale','Bywater','Anfalas'];
// Regional lettering is placed in open space rather than on the location pins.
const regions=[
 ['Eriador',393,388,-15,25],['Rohan',737,535,-4,22],['Gondor',699,725,-10,24],['Mordor',1011,712,-8,26],
 ['Mirkwood',809,281,-70,17,'woods'],['The Shire',297,185,-5,15],['Rhûn',1043,299,5,23],
 ['Misty Mountains',598,297,-63,14,'range'],['The Great Sea',212,578,-14,21,'sea'],
 ['Lindon',122,192,-64,15],['Dunland',477,477,-39,15],['Angmar',480,128,9,16],
 ['White Mountains',566,667,-12,13,'range'],['Fangorn Forest',637,484,-3,13,'woods'],
 ['Bay of Belfalas',431,808,6,15,'sea'],['Harad',907,921,-3,22],['Forodwaith',687,39,4,22],
 ['Sea of Rhûn',1156,410,-7,13,'sea'],['Wilderland',941,366,12,16],['Iron Hills',1027,203,-2,14,'range'],
 ['Blue Mountains',226,160,-83,13,'range'],['Anduin',742,368,-61,13,'river'],['Eregion',566,358,-10,14],
 ['Ithilien',837,632,-75,13],['Khand',1180,861,6,17],['Brown Lands',835,483,-5,14]
];
const norm=(s='')=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const rank=p=>crossingPins.has(p.name)?24:large.has(p.name)?[...large.keys()].indexOf(p.name):small.includes(p.name)?30+small.indexOf(p.name):p.group==='Geography'?100:80;
const getPoint=([lat,lon])=>[lon*WIDTH/1024,HEIGHT-lat*HEIGHT/768];
// Look upstream across each lip. The close camera can be different from
// the map pin, particularly for long rivers and mountain passes.
const scenery=new Map([
 ['Falls of Rauros',[775.684,599.219,.78,40,79,6.85]],
 ['Stair Falls',[597.263,382.379,-1.51,40,77,6.85]],
 ['Henneth Annûn',[842.969,647.461,-1.23,40,102,5.1]],
 ['Forbidden Pool',[842.51,647.461,-1.23,40,94,5.1]],
 ['Wellinghall',[625.879,482.422,.73,36,90,5.75]],
 ['Celduin',[865.66,174.545,1.14,40,38,13.8]],
 ['Dunharrow',[646.82,622.12,-1.42,37,86,8.4]],
 ['High Pass',[637,254.76,-2.36,28,49,10.6]]
]);
// Bearing, pitch, maximum framing zoom, vertical balance and width.
const closeViews=new Map([
 ['Black Gate',[-2.57,30,46,1.58,16.3]],
 ['Erebor',[-.31,33,71,.13,9.3]],
 ['Caras Galadhon',[.21,23,41,1.16,16.9]],
 ['Hobbiton',[0,28,54,.09,14.4]],
 ['Overhill',[0,28,54,.09,14.4]],
 ['Eregion',[-.27,34,91,.56,7.8]],
 ['Hollin Ridge',[-.1,33,96,.49,7.7]],
 ['House of the Mírdain',[.18,32,101,.35,6.1]]
]);
export function createMap(terrain,places,paths,choose){
 const root=$('land'), pins=$('pins'), canvas=$('ink'),ctx=canvas.getContext('2d');
 const v={x:633,y:466,w:1,h:1,z:1,angle:37,bearing:0,perspective:0,cos:1,lift:0,original:false};
 const drawModels=modelLayer(places,terrain.altitude,undefined,terrain.water);
 let models=new Map();
 const journey=journeySelection();
 const settings={models:true,labels:true,marks:true,bridges:true,regions:true,groups:new Set(),journey,routes:journey.routes,leg:journey.leg,get quest(){return journey.active},selected:null};
 const regionKey=name=>norm(name).replace(/^the/,'');
 const regional=new Set(regions.map(([name])=>regionKey(name)));
 const byName=new Map(places.filter(p=>p.coords&&!p.date).map(p=>[regionKey(p.name),p]));
 const regionButtons=new Map();
 // Give isolated places a chance to appear before the crowded valleys.
 // Use the nearest two neighbours so one close pair does not leave an
 // entire coast blank. This is measured once, never during a drag.
 const mapped=places.filter(p=>p.coords&&!p.date);
 const earlyZoom=new Map();
 for(const p of mapped){
  const [a,b]=p.coords;
  let first=Infinity,second=Infinity;
  for(const q of mapped){
   if(q===p)continue;
   const d=Math.hypot((q.coords[0]-a)*1.01,(q.coords[1]-b)*1.27);
   if(d<first){second=first;first=d}else if(d<second)second=d;
  }
  earlyZoom.set(p,Math.max(1.05,104/(first*.55+second*.45)));
 }
 const ordered=places.slice().sort((a,b)=>rank(a)-rank(b));
 const cache=new Map();
 let frame,anim,resizeTimer,previous=null,home=true,idle;
 function tilt(){
  const angle=v.original?0:v.angle*Math.PI/180;
  v.cos=Math.cos(angle);v.lift=Math.sin(angle)*1.72;
  $('tilt').setAttribute('aria-pressed',String(angle!==0));
 }
 function perspective(z){
  return terrain.gpu?clamp((z-1.6)/2.3,0,1)*v.lift*.21*z/v.h:0;
 }
 function point(x,y){
  return project(v,x,y,terrain.altitude(x,y));
 }
 function reframe(target,px,py){
  v.perspective=perspective(v.z);
  [v.x,v.y]=centerFor(v,target,px,py);
 }
 const minZoom=()=>Math.min(v.w/WIDTH,v.h/(HEIGHT*v.cos))*.98;
 const maxZoom=()=>Math.max(v.original?34:104,defaultZoom()*12);
 const defaultZoom=()=>Math.max(v.w/1240,Math.min(v.h/(813*v.cos),Math.max(v.w/940,.94)),v.h/(944*v.cos));
 function bounds(){
  v.z=clamp(v.z,minZoom(),maxZoom());
  v.perspective=perspective(v.z);
  // Keep the pivot on the atlas, but allow a margin at the edges. Constraining
  // the entire rotated frustum would break cursor anchoring near the coast.
  const dx=home?Math.min(WIDTH/2,v.w/(2*v.z)):0;
  const dy=home?Math.min(HEIGHT/2,v.h/(2*v.z*v.cos)):0;
  v.x=clamp(v.x,dx,WIDTH-dx);
  v.y=clamp(v.y,dy,HEIGHT-dy);
 }
 function refresh(){if(!frame)frame=requestAnimationFrame(draw)}
 terrain.hd.redraw=refresh;
 function stop(){cancelAnimationFrame(anim);home=false}
 function move(x,y,z,atHome=false,ms=520,arc=0){
  stop();home=atHome;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)ms=0;
  let sx=v.x,sy=v.y,sz=v.z,start=performance.now();
  function tick(t){
   const f=ms?Math.min(1,Math.max(0,(t-start)/ms)):1,k=f*f*(3-2*f);
   v.x=sx+(x-sx)*k;v.y=sy+(y-sy)*k;v.z=sz*Math.pow(z/sz,k)*Math.exp(-arc*Math.sin(Math.PI*k));
   bounds();refresh();
   if(f<1)anim=requestAnimationFrame(tick);
  }
  tick(start);
 }
 function reset(ms=480){
  v.bearing=0;
  const narrow=v.w<680;
  move(narrow?479:628,narrow?429:462,defaultZoom(),true,ms);
 }
 function resize(){
  v.w=root.clientWidth;v.h=root.clientHeight;
  const ratio=Math.min(devicePixelRatio||1,2);
  for(const c of [canvas,$('surface')]){
   c.width=Math.floor(v.w*ratio);c.height=Math.floor(v.h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);previous=null;
  if(home)reset(0);else {bounds();refresh()}
 }
 function focus(item,mode='place',ms=780){
  settings.selected=item;
  if(!item?.coords){reset(ms);return}
  const isEvent=mode==='event';
  const city=['Settlement','Fortress','Landmark'].includes(item.kind)||large.has(item.name);
  const inspect=mode==='model';
  const site=variants.get(item.name)??item.name;
  const scenic=inspect&&scenery.get(item.name),framing=inspect&&closeViews.get(site);
  settings.scenic=scenic?item:null;
  let [x,y]=scenic|| (inspect?drawModels.center(item):getPoint(item.coords));
  const hill=framing&&(site==='Hobbiton'||site==='Overhill');
  if(hill){x=333.1;y=265.55}
  if(inspect){
   // A deliberate close view starts at the entrance. A pin click never calls this.
   const views={'Front Porch':-1.05,'Minas Tirith':.81,'Citadel of Gondor':.81,'Doors of Durin':-1.23,'Minas Morgul':-2.95,'Edoras':2.84,'Meduseld':2.84,'Helm’s Deep':Math.PI,'Hornburg':Math.PI,'Argonath':-2.95};
   v.bearing=scenic?scenic[2]:framing?framing[0]:views[item.name]??0;
   v.angle=scenic?scenic[3]:framing?framing[1]:item.name==='Front Porch'?27:38;
   v.original=false;tilt();
  }
  const porch=inspect&&item.name==='Front Porch';
  const drawer=$('drawer'),chron=$('chronicle');
  const side=!drawer.hidden&&(v.w>740||v.h<=546)?drawer.offsetWidth+20:0;
  const below=!chron.hidden?chron.offsetHeight+22:(!side&&!drawer.hidden?drawer.offsetHeight:0);
  const width=Math.max(200,v.w-side),height=Math.max(160,v.h-below);
  const close=scenic?Math.min(scenic[4],height/scenic[5],width/7):
   framing?Math.min(framing[2],height/(hill?12.4:site==='Caras Galadhon'?14.8:site==='Black Gate'?10:8.7),width/framing[4]):
   porch?55:v.w<650?15.3:22.4;
  const z=inspect?(scenic||framing?close:Math.max(v.z,close)):Math.max(defaultZoom()*(isEvent?1.6:2.45),isEvent?1.9:city?8.2:4.7);
  const rise=scenic?0:framing?framing[3]:porch?.35:2;
  const offset=below/2-14-(inspect?z*rise:0);
  const [cx,cy]=centerFor({...v,z,perspective:perspective(z)},[x,y,terrain.altitude(x,y)],v.w/2+side/2,v.h/2-offset);
  const arc=Math.min(.87,Math.hypot(x-v.x,y-v.y)/680)*clamp((v.z-1)/2,0,1);
  move(cx,cy,z,false,ms,inspect?0:arc);
 }
 function surfacePoint(x,y){
  const hit=drawModels.hit(x,y);
  return hit?atHeight(v,x,y,hit.h):pick(v,x,y,terrain.altitude);
 }
 let lastZoom=null;
 function zoom(mult,px=v.w/2,py=v.h/2){
  stop();
  const target=clamp(v.z*mult,minZoom(),maxZoom());
  if(target===v.z)return;
  // Hold a single surface position across all wheel events in a gesture.
  const key=[px,py,v.x,v.y,v.z,v.bearing,v.angle,v.original].join();
  const pinned=lastZoom?.key===key?lastZoom.pinned:surfacePoint(px,py);
  v.z=target;
  reframe(pinned,px,py);bounds();
  lastZoom={key:[px,py,v.x,v.y,v.z,v.bearing,v.angle,v.original].join(),pinned};
  refresh();
 }
 function fitPaths(){
  v.bearing=0;
  const drawer=$('drawer'),side=v.w>740?drawer.offsetWidth+20:0,below=side?0:drawer.offsetHeight;
  const z=Math.min((v.w-side-90)/715,(v.h-below-94)/((725-115)*v.cos));
  const nextZoom=Math.max(minZoom(),z);
  move(639-side/(2*nextZoom),425+below/(2*nextZoom*v.cos),nextZoom);
 }
 const collision=(a,b)=>a[2]>b[0]&&a[0]<b[2]&&a[1]<b[3]&&a[3]>b[1];
 function drawPins(){
  const {selected,labels,marks,groups,regions:showRegions,quest}=settings;
  const shown=new Set(),boxes=Array.from(models.values(),([l,t,r,b])=>[l-3,t-3,r+3,b+3]),narrow=v.w<740,scale=v.z;
  const fits=b=>b[0]>3&&b[2]<v.w-3&&b[1]>2&&b[3]<v.h-2&&!boxes.some(r=>collision(b,r));
  const controls=document.querySelector('.map-tools');
  boxes.push([controls.offsetLeft-7,controls.offsetTop-7,v.w,controls.offsetTop+controls.offsetHeight+5]);
  if($('mapKey').offsetHeight)boxes.push([0,v.h-$('mapKey').offsetHeight-32,$('mapKey').offsetWidth+34,v.h]);
  if($('credit').offsetHeight)boxes.push([v.w-$('credit').offsetWidth-20,v.h-50,v.w,v.h]);
  const lucky=$('lucky');
  if(lucky.offsetHeight)boxes.push([(v.w-lucky.offsetWidth)/2-36,lucky.offsetTop-6,(v.w+lucky.offsetWidth)/2+36,v.h]);
  const regionNames=new Set();
  const active=groups.size||quest;
  const selectedName=selected?.place||selected?.name;
  const questIndex=quest==='Quest for Erebor'?0:1,leg=settings.leg.get(questIndex)??-1;
  const stops=quest?new Set(leg===-1?paths[questIndex].stops.flat():paths[questIndex].stops[leg]):null;
  function show(p,x,y,type,emblem,priority=false){
   const mesh=models.get(p.title?p.place:p.name);
   const main=!!mesh||type==='major'||type==='active';
   let label=labels||priority;
   const title=p.title?p.place:p.name;
   const belowGround=underground.has(title)&&scale>=3.12;
   const art=main&&!mesh&&!belowGround&&!v.original&&(priority||scale<4.2||!settings.models||!v.lift)?miniature(title):'';
   const modest=['Moria','Erebor','Fornost','Bree'].includes(title)&&!priority&&scale<2;
   const d=art?Math.round(clamp((narrow?44:57)*scale**.29,narrow?39:45,narrow?68:86)*(modest?.86:1)):main?(narrow?26:29):type==='minor'?10:8;
   const top=art?d*.94:main?d+5:d/2, bottom=art?d*.08:main?2:d/2;
   const font=priority?20:main?(narrow?16:18):16;
   ctx.font='600 '+font+'px Garamond, Georgia, serif';
   const width=Math.ceil(ctx.measureText(title).width)+ (priority?31:12),height=Math.ceil(font*1.1)+(priority?14:5);
   const dot=priority?Math.max(34,d*.56+3):d*.53;
   const drawing=[x-dot-2,y-top-2,x+dot+2,y+(priority?Math.max(15,bottom):bottom)+2];
   if(!mesh&&!priority&&!fits(drawing))return false;
   // Reserve every rendered mesh before placing any names. Try a caption
   // on each side so turning a ridge never sends text through another city.
   const [l,t,r,b]=mesh||drawing,mid=(l+r)/2;
   const centers=[[mid,b+5+height/2],[mid,t-5-height/2]];
   if(mesh||priority||scale>3.5)centers.push([r+7+width/2,(t+b)/2],[l-7-width/2,(t+b)/2]);
   const options=centers.map(([u,v])=>[u-width/2,v-height/2,u+width/2,v+height/2]);
   let slot=options.find(fits);
   if(priority&&!slot)slot=options.find(box=>!boxes.some(rect=>collision(box,rect)))||options[0];
   if(!slot)label=false;
   if(!label&&!mesh&&!main&&labels&&scale<5)return false;
   if(!mesh)boxes.push(drawing);
   if(label)boxes.push(slot);
   if(mesh){x=(l+r)/2;y=b+4}
   shown.add(p);
   let btn=cache.get(p);
   if(!btn){
    btn=document.createElement('button');btn.className='pin';
    btn.addEventListener('click',()=>{if(!dragged)choose(p)});
    btn.setAttribute('aria-label',title);
    btn.innerHTML='<span class="medal"></span><span class="placeName"></span>';
    btn.lastChild.textContent=title;
    cache.set(p,btn);
   }
   const key=type+emblem+label+priority+!!art+belowGround+!!mesh;
   if(btn.dataset.key!==key){
    btn.dataset.key=key;
    btn.className='pin '+type+(priority?' chosen':'')+(art?' illustrated':'')+(belowGround?' beneath':'')+(mesh?' building':'');
    if(art){
     const img=new Image();img.alt='';img.draggable=false;
     img.src=art;
     btn.firstChild.replaceChildren(img);
    }else btn.firstChild.innerHTML=main&&!mesh?badge(belowGround?'cave':emblem):'';
    btn.lastChild.hidden=!label;
    if(priority)btn.setAttribute('aria-pressed','true');else btn.removeAttribute('aria-pressed');
    if(!label)btn.title=title;else btn.removeAttribute('title');
   }
   btn.style.setProperty('--diameter',d+'px');
   if(label){
    const u=(slot[0]+slot[2])/2,v=(slot[1]+slot[3])/2;
    btn.style.setProperty('--caption-size',font+'px');
    btn.style.setProperty('--caption-x',Math.round(u-x)+'px');
    btn.style.setProperty('--caption-y',Math.round(v-y)+'px');
    if(mesh){x=u;y=v}
   }
   btn.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
   if(!btn.isConnected)pins.append(btn);
   return true;
  }
  const highlighted=showRegions&&!v.original&&selected&&!selected.title&&regions.find(r=>byName.get(regionKey(r[0]))===selected);
  if(highlighted)drawRegion(highlighted,true);
  const inspecting=settings.scenic===selected&&!v.original&&scale>10;
  if(selected?.coords&&!inspecting&&!regionNames.has(regionKey(selectedName)))show(selected,...point(...getPoint(selected.coords)),'active',large.get(selected.name)||(selected.kind==='Battle'?'swords':'star'),true);
  function candidate(p){
   if(shown.has(p)||!p.coords||p.name===selectedName)return;
   if(groups.size&&!(p.groups||[p.group]).some(g=>groups.has(g)))return;
   if(regionNames.has(regionKey(p.name))||!active&&p.name==='Doors of Durin'&&scale<3.12)return;
   if(stops&&!stops.has(p.name)&&!models.has(p.name))return;
   let [x,y]=point(...getPoint(p.coords));
   if(!models.has(p.name)&&(x<-60||x>v.w+60||y<-40||y>v.h+50))return;
   const rankNo=rank(p);
   if(!models.has(p.name)&&underground.has(p.name)&&scale>=3.12&&!active&&p.name!=='Moria'&&scale<9)return;
   if(!models.has(p.name)&&Array.from(models.values()).some(([l,t,r,b])=>x>=l-5&&x<=r+5&&y>=t-5&&y<=b+6))return;
   if(!active&&!marks)return;
   if(!active&&regional.has(regionKey(p.name))&&scale<1.6&&!large.has(p.name))return;
   const close=scale>=4.2&&settings.models&&v.lift&&!v.original;
   const isBig=close?underground.has(p.name)&&(p.name==='Moria'||scale>=9):rankNo<(scale<1.6?15:24)||scale>2&&!!miniature(p.name);
   if(!active&&scale<(earlyZoom.get(p)??Infinity)){
    if(rankNo>=80&&scale<(p.group==='Geography'?2.8:2.2))return;
    if(rankNo>=18&&scale<1.38)return;
    if(rankNo>=38&&scale<1.85)return;
   }
   const glyph=large.get(p.name)||(p.kind==='Battle'?'swords':p.kind==='Fortress'?'castle':p.kind==='Settlement'?'house':'star');
   show(p,x,y,isBig?'major':rankNo<80||active||p.kind==='Settlement'?'minor':'dot',glyph);
  }
  for(const p of ordered)if(models.has(p.name))candidate(p);
  if(scale>=2.7&&settings.bridges&&!v.original)for(const p of ordered)if(crossingPins.has(p.name))candidate(p);
  const mainCount=active?ordered.length:15;
  for(let n=0;n<mainCount;n++)candidate(ordered[n]);
  if(showRegions&&!v.original)for(const r of regions)if(r!==highlighted)drawRegion(r,false);
  function drawRegion([name,rx,ry,degrees,size,kind],pressed){
    const [x,y]=point(rx,ry);
    const bearing=degrees*Math.PI/180+v.bearing;
    const rad=Math.atan(Math.tan(bearing)*v.cos);
    const sea=kind==='sea'||kind==='woods';
    const fs=size*clamp(scale**.45,.65,1.45)*(narrow?.83:1);
    if(fs<11||scale>4.5||scale>3&&size>20)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(rad);ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=kind==='river'?'italic '+fs+'px Garamond,serif':fs+'px Cinzel,Georgia,serif';
    ctx.letterSpacing=fs*(size>=19?.24:.14)+'px';
    const w=ctx.measureText(name).width,a=Math.abs(Math.cos(rad)),b=Math.abs(Math.sin(rad)),rw=(w*a+fs*b)/2,rh=(w*b+fs*a)/2;
    const box=[x-rw,y-rh,x+rw,y+rh];
    const id=regionKey(name),site=byName.get(id);
    if(fits(box)&&(pressed||id!==regionKey(selectedName))&&!shown.has(site)){
     regionNames.add(id);
     // Keep the illuminated lettering on canvas, with an exact rotated
     // keyboard and pointer target. No extra pin on top of a region name.
     if(site){
      let button=regionButtons.get(id);
      if(!button){
       button=document.createElement('button');button.className='regionName';
       button.setAttribute('aria-label',site.name);
       button.onclick=()=>{if(!dragged)choose(site)};
       regionButtons.set(id,button);
      }
      button.setAttribute('aria-pressed',String(pressed));
      button.style.width=w+'px';button.style.height=Math.max(22,fs+4)+'px';
      button.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) rotate('+rad+'rad)';
      if(!button.isConnected)pins.append(button);
     }
     boxes.push(box);
     ctx.lineJoin='round';ctx.lineWidth=2.5;
     ctx.shadowBlur=5;
     ctx.shadowColor=sea?'#162b2a':'#ffe9b7';
     ctx.strokeStyle=sea?'#1e322d5a':'#f3dbac66';
     ctx.fillStyle=sea?'#ffe9b8ed':kind==='river'?'#224756':'#38291df0';
     ctx.strokeText(name,0,0);ctx.fillText(name,0,0);
    }
    ctx.restore();
  }
  for(let n=mainCount;n<ordered.length;n++)candidate(ordered[n]);
  for(const [id,b] of regionButtons)if(!regionNames.has(id)&&b.isConnected)b.remove();
  for(const [p,b] of cache)if(!shown.has(p)&&b.isConnected)b.remove();
 }
 function draw(){
  frame=0;ctx.clearRect(0,0,v.w,v.h);
  const pose=[v.x,v.y,v.z,v.cos,v.bearing,v.original].join();
  v.reliefVersion=terrain.hd.version;
  const key=pose+','+v.reliefVersion;
  if(v.modelView!==pose){
   v.modelView=pose;v.preview=true;
   clearTimeout(idle);
   idle=setTimeout(()=>{v.preview=false;refresh()},120);
  }
  if(previous!==key||$('surface').hidden)terrain.draw(ctx,v);
  previous=key;
  if(!terrain.gpu)drawForest(ctx,v,terrain.hd.fields,terrain.altitude);
  paintRoutes(ctx,v,paths,settings,terrain.altitude);
  const item=settings.selected;
  let reserve=null;
  if(item?.coords&&!(settings.scenic===item&&!v.original&&v.z>10)){
   const target=item.title?places.find(p=>p.name===item.place):item;
   if(!drawModels.active(target,v,settings)){
    const [x,y]=point(...getPoint(item.coords));
    const d=miniature(item.place||item.name)&&!underground.has(item.place||item.name)?89:38;
    const radius=Math.max(36,d*.56+5);
    reserve=[x-radius,y-d-4,x+radius,y+17];
   }
  }
  models=drawModels(ctx,v,settings,reserve);
  drawPins();
  const heading=(Math.round(v.bearing*180/Math.PI)%360+360)%360;
  $('compass').style.transform='rotate('+heading+'deg)';
  $('compass').title='North is '+heading+'° clockwise · Reset north';
  if($('azimuth')&&document.activeElement!==$('azimuth'))$('azimuth').value=heading>180?heading-360:heading;
  if($('direction'))$('direction').value=heading+'°';

  const mi=[1,2,5,10,20,25,50,100,200,500].find(n=>n*v.z>.9*(v.w<650?49:80))||500;
  $('scale').textContent='≈ '+mi+' mi';$('scale').style.width=Math.round(mi*v.z*.92)+'px';
  $('plus').disabled=v.z>=maxZoom()-.001;$('minus').disabled=v.z<=minZoom()+.001;
 }
 let dragged=false,start,capture=new Map(),gesture=null,pitchTimer;
 const midpoint=()=>{
  const [a,b]=capture.values(),r=root.getBoundingClientRect();
  return {x:(a.x+b.x)/2-r.left,y:(a.y+b.y)/2-r.top,length:Math.hypot(a.x-b.x,a.y-b.y),angle:Math.atan2(b.y-a.y,b.x-a.x)};
 };
 function motion(){
  if(terrain.gpu)return;
  v.changingPitch=true;
  clearTimeout(pitchTimer);
  pitchTimer=setTimeout(()=>{v.changingPitch=false;previous=null;refresh()},185);
 }
 // Keep a selected landmark at its exact screen point while inspecting
 // other sides. Free navigation turns about the middle of the viewport.
 function rotationPivot(){
  const item=settings.selected;
  if(item?.coords){
   const [x,y]=settings.scenic===item?scenery.get(item.name):models.has(item.name)?drawModels.center(item):getPoint(item.coords),h=terrain.altitude(x,y);
   const [u,w]=project(v,x,y,h);
   if(u>0&&u<v.w&&w>0&&w<v.h)return [[x,y,h],u,w];
  }
  return [pick(v,v.w/2,v.h/2,terrain.altitude),v.w/2,v.h/2];
 }
 function orient(radians,pitch=v.angle,base=null){
  stop();
  const [target,px,py]=base||rotationPivot();
  v.bearing=Math.atan2(Math.sin(radians),Math.cos(radians));
  if(Math.abs(v.bearing)<.00001)v.bearing=0;
  v.angle=clamp(pitch,0,60);tilt();
  reframe(target,px,py);motion();bounds();refresh();
 }
 function pan(dx,dy){
  const [x,y]=unrotate(v,dx/v.z,dy/(v.cos*v.z));
  v.x+=x;v.y+=y;bounds();refresh();
 }
 function buildingAt(e){
  if(e.target.closest('button'))return null;
  const r=root.getBoundingClientRect();
  return drawModels.hit(e.clientX-r.left,e.clientY-r.top);
 }
 root.addEventListener('click',e=>{
  if(dragged){e.stopImmediatePropagation();return}
  const hit=buildingAt(e);
  if(hit){e.stopImmediatePropagation();choose(hit.p)}
 });
 root.addEventListener('contextmenu',e=>e.preventDefault());
 root.addEventListener('pointerdown',e=>{
  if(e.button!==0&&e.button!==2)return;
  stop();dragged=false;
  start={x:e.clientX,y:e.clientY,tilting:e.button===2||e.shiftKey||e.ctrlKey||e.metaKey,pitch:v.angle,bearing:v.bearing};
  if(start.tilting)start.pivot=rotationPivot();
  capture.set(e.pointerId,start);
  if(capture.size===2){
   const m=midpoint();gesture={...m,base:surfacePoint(m.x,m.y),z:v.z,bearing:v.bearing};
   dragged=true;
  }
  if(!e.target.closest('button')||start.tilting)root.setPointerCapture(e.pointerId);
 });
 root.addEventListener('pointermove',e=>{
  const before=capture.get(e.pointerId);
  if(!before){
   if(e.pointerType==='mouse')root.style.cursor=buildingAt(e)?'pointer':'';
   return;
  }
  root.style.cursor='';
  const x=e.clientX,y=e.clientY;
  if(!dragged&&Math.hypot(x-start.x,y-start.y)<4&&capture.size===1)return;
  dragged=true;root.setPointerCapture(e.pointerId);root.classList.add('moving');
  capture.set(e.pointerId,{x,y});
  if(capture.size===2&&gesture){
   const m=midpoint(),turn=m.angle-gesture.angle;
   v.z=clamp(gesture.z*m.length/Math.max(1,gesture.length),minZoom(),maxZoom());
   v.bearing=gesture.bearing+turn;
   v.bearing=Math.atan2(Math.sin(v.bearing),Math.cos(v.bearing));
   if(Math.abs(v.bearing)<.025)v.bearing=0;
   reframe(gesture.base,m.x,m.y);motion();bounds();refresh();
  }else if(start.tilting){
   orient(start.bearing+(x-start.x)*.007,Math.round(start.pitch+(start.y-y)*.25),start.pivot);
   $('popover').hidden=true;
   for(const id of ['layers','tilt'])$(id).setAttribute('aria-expanded','false');
  }else if(capture.size===1)pan(before.x-x,before.y-y);
 });
 const up=e=>{
  capture.delete(e.pointerId);
  if(capture.size<2)gesture=null;
  if(!capture.size){root.classList.remove('moving');setTimeout(()=>{if(!capture.size)dragged=false},40)}
 };
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(ev,up);
 window.addEventListener('wheel',e=>{
  if(!root.contains(e.target))return;
  e.preventDefault();
  const r=root.getBoundingClientRect();
  const amount=e.deltaY*(e.deltaMode===1?17:e.deltaMode===2?r.height:1);
  zoom(Math.exp(-clamp(amount,-225,225)*.0023),e.clientX-r.left,e.clientY-r.top);
 },{capture:true,passive:false});
 root.addEventListener('dblclick',e=>{if(!e.target.closest('button'))zoom(1.7,e.clientX,e.clientY-root.getBoundingClientRect().top)});
 root.addEventListener('keydown',e=>{
  if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.key))return;
  e.preventDefault();stop();
  pan(({'ArrowRight':1,'ArrowLeft':-1}[e.key]||0)*72,({'ArrowDown':1,'ArrowUp':-1}[e.key]||0)*72);
 });
 $('plus').onclick=()=>zoom(1.38);$('minus').onclick=()=>zoom(1/1.38);
 $('home').onclick=()=>reset();
 $('compass').onclick=()=>orient(0);
 window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,40)});
 tilt();resize();
 function setAngle(angle){
  v.original=false;
  orient(v.bearing,angle);
 }
 async function setOriginal(original){
  if(original)await terrain.loadOriginal();
  v.original=original;tilt();bounds();refresh();
 }
 return {settings,v,refresh,focus,reset,zoom,fitPaths,setAngle,setOriginal,orient,stop,hasView:p=>scenery.has(p.name)||drawModels.has(p)};
}
