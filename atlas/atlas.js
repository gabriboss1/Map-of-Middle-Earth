import {setImage} from './media.js?v=17';
import {quests} from './journeys.js?v=17';
import {surfaceSite} from './architecture.js?v=17';
import {crossings} from './bridges.js?v=17';
import {discoveries} from './discover.js?v=17';
import {makeTerrain} from './terrain.js?v=17';
import {createMap} from './map.js?v=17';
import {icon,compass} from './symbols.js?v=17';
const $=id=>document.getElementById(id);
const on=(id,fn)=>$(id).onclick=fn;
const esc=(x='')=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const plain=(s='')=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/[^a-z0-9]/g,'');
const fetchJSON=async name=>{
 const response=await fetch(name+'.json?v=17');
 if(!response.ok)throw Error('Missing '+name);
 return response.json();
};
const names={Settlement:'town',Fortress:'tower',Landmark:'pin',Region:'map',Mountain:'mountain',Water:'water',Forest:'forest',Road:'route',Battle:'battle',Journey:'route'};
const label=p=>p.title||p.name;
const atPlace=e=>places.find(p=>[p.name,...p.aliases].map(plain).includes(plain(e.place)));
const key=p=>(p.title?'event/':'place/')+plain(label(p));
const close='<button type="button" class="close" aria-label="Close panel">'+icon('close')+'</button>';
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
$('compass').innerHTML=compass();
const drawer=$('drawer'),finder=$('finder'),query=$('query'),pop=$('popover'),bar=$('chronicle');
let places,events,paths,all,map,state,view='map',timer,toastTimer,tab='All',found=[],cursor=0,saved=new Set(),selection=null;
const storageKey='middle-earth.saved.1';
try{saved=new Set(JSON.parse(localStorage.getItem(storageKey)||'[]'))}catch{}
const curated=['Hobbiton','Rivendell','Erebor','Moria','Helm’s Deep','Minas Tirith','Mount Doom','The Shire','Lothlórien','Bree'];
const eras=['Dawn','First Age','Second Age','Third Age','Fourth Age'];
const stories=['All ages','The Hobbit','The Lord of the Rings'];
let sequence,step,story=0,nextPlace;
function illustrate(image,record){
 setImage(image,record.art).catch(()=>{
  if(image.isConnected)image.alt='Illustration unavailable';
 });
}
function viewArt(p){
 pause();
 illustrate($('plateImage'),p);
 $('plateImage').alt=label(p);
 $('plateTitle').textContent=label(p);
 $('plateInfo').textContent=p.title?p.date+' · '+p.place:p.aliases?.[0]||p.kind;
 $('plate').showModal();
}
function enlarge(p){
 const image=$('drawer').hidden?$('event').querySelector('.eventArt'):$('drawer').querySelector('.vista img');
 illustrate(image,p);
 image.setAttribute('role','button');image.tabIndex=0;
 image.setAttribute('aria-label','View illustration of '+label(p));
 image.onclick=()=>viewArt(p);
 image.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();viewArt(p)}};
}
function lucky(){const p=nextPlace(selection);if(p)openItem(p)}
function notice(message){
 clearTimeout(toastTimer);
 $('message').textContent=message;
 $('message').classList.add('visible');
 toastTimer=setTimeout(()=>$('message').classList.remove('visible'),2600);
}
function route(item){
 // Carry the displayed route choices in a copied link without changing
 // the saved place keys. Slugs keep working if the data is reordered.
 let hash=item?'#'+key(item):'';
 if(item&&state.routes.size){
  const layers=Array.from(state.routes,i=>{
   const path=paths[i],leg=path.legs[state.leg.get(i)];
   return plain(path.name)+(leg?'.'+plain(leg):'');
  });
  hash+='/'+layers.join(',');
 }
 if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash);
}
function setView(which){
 view=which;
 for(const btn of document.querySelectorAll('[data-view]')){
  if(btn.dataset.view===view)btn.setAttribute('aria-current','page');
  else btn.removeAttribute('aria-current');
 }
}
function hidePop(){
 pop.hidden=true;
 for(const id of ['layers','tilt'])$(id).setAttribute('aria-expanded','false');
}
function pause(){
 clearInterval(timer);timer=null;
 if($('play')){$('play').innerHTML=icon('play',true);$('play').setAttribute('aria-label','Play timeline')}
}
function clearPanels(){
 pause();hidePop();drawer.hidden=true;bar.hidden=true;document.body.classList.remove('inTime','panelOpen');
 state.selected=null;state.scenic=null;selection=null;setView('map');route(null);map.refresh();
}
function resetAll(){
 clearPanels();state.journey.reset();state.groups.clear();state.labels=state.regions=state.marks=state.bridges=state.models=true;
 map.setAngle(37);map.reset();highlightLayers();
}
function showPanel(html,mode=''){
 drawer.className='window '+mode;drawer.innerHTML=html;drawer.hidden=false;drawer.scrollTop=0;
 drawer.querySelector('.close').onclick=clearPanels;document.body.classList.add('panelOpen');
}
const listed=(p,idx)=>'<button data-row="'+idx+'" class="result"><span class="symbol">'+icon(p.title?'time':names[p.kind]||'pin')+'</span><span><b>'+esc(label(p))+'</b><small>'+esc(p.title?p.date+' · '+p.place:p.kind+(p.aliases.length?' · '+p.aliases.slice(0,2).join(', '):p.offMap?' · Beyond this map':' · '+p.group))+'</small></span>'+icon('next')+'</button>';
function bindRows(parent,rows){
 parent.querySelectorAll('[data-row]').forEach(btn=>btn.onclick=()=>openItem(rows[+btn.dataset.row]));
}
function openItem(p){
 if(finder.open)finder.close();
 if(p.title)openTimeline(p);else place(p);
}
// Opening a pin uses the usual information panel but never navigates the map.
function inspect(p){
 if(p.title){
  const site=atPlace(p);
  if(site)place(site,true);
  return;
 }
 if(selection===p&&drawer.classList.contains('detail')&&!drawer.hidden){clearPanels();return}
 map.stop();
 place(p,true);
}
function place(p,local=false){
 clearPanels();selection=p;route(p);
 const nearby=events.filter(e=>[p.name,...p.aliases].map(plain).includes(plain(e.place))||e.coords&&p.coords&&Math.hypot(e.coords[0]-p.coords[0],e.coords[1]-p.coords[1])<2);
 
 const distances=p.coords?places.filter(t=>t!==p&&t.coords&&!t.date).map(t=>[t,Math.hypot(t.coords[0]-p.coords[0],t.coords[1]-p.coords[1])]).filter(v=>v[1]<55).sort((a,b)=>a[1]-b[1]):[];
 // Keep tightly clustered points accessible through the main landmark.
 const entrance=surfaceSite.get(p.name);
 const around=distances.filter(([t,d],i)=>i<4||d<4.2||surfaceSite.get(t.name)===p.name||
  entrance&&(surfaceSite.get(t.name)===entrance||t.name===entrance||entrance==='Doors of Durin'&&t.name==='Dimrill Gate')).map(([t])=>t);
 const related=around.map((t,i)=>listed(t,nearby.length+i));
 const neighbours=related.slice(0,4).join('')+(related.length>4?'<details class="vicinity"><summary>Show '+(related.length-4)+' more nearby</summary>'+related.slice(4).join('')+'</details>':'');
 const belowGround=!!entrance;
 const marked=saved.has(key(p));
 const model=map.hasView(p)?'<button id="modelView" title="View this place in 3D">'+icon('cube')+'View in 3D</button>':'';
 showPanel('<div class="vista"><img alt="">'+model+close+'</div>'+
 '<div class="padded"><div class="panel-top">'+icon(names[p.kind]||'pin')+'<span>'+esc(belowGround?'Underground':p.kind)+'</span><button id="reroll" title="Visit another random place (L)">'+icon('dice')+'Another place</button></div>'+
 '<h2>'+esc(p.name)+'</h2>'+(p.aliases.length?'<div class="aliases">'+esc(p.aliases.join(' · '))+'</div>':'')+
 (p.date?'<div class="dateline">'+esc(p.date.replace(/[\[\]]/g,''))+'</div>':'')+
 '<p>'+esc(p.description)+'</p>'+(p.approx||!p.coords?'<small class="note">'+icon('info')+(p.coords?'Approximate location':'Beyond the boundaries of this map')+'</small>':'')+
 '<div class="actions"><button id="mark" aria-pressed="'+marked+'">'+icon('bookmark',marked)+(marked?'Saved':'Save place')+'</button><button id="share">'+icon('link')+'Copy link</button></div></div>'+
 (belowGround?'<button id="surfaceView" class="wide">'+icon('cube')+'See the '+esc(entrance)+'</button>':'')+
 (nearby.length?'<h3 class="sub">In the timeline</h3>'+nearby.map(listed).join(''):'')+
 (around.length?'<h3 class="sub">Nearby places</h3>'+neighbours:''),'detail');
 enlarge(p);
 if(belowGround)on('surfaceView',()=>{
  place(places.find(t=>t.name===entrance),true);
  $('modelView').click();
 });
 if(model)on('modelView',()=>{
  if(crossings.has(p.name))state.bridges=true;
  state.models=true;
  hidePop();
  if(map.v.original||map.v.angle<20)map.setAngle(37);
  map.focus(p,'model',630);
  highlightLayers();
 });
 bindRows(drawer,[...nearby,...around]);
 on('reroll',lucky);
 on('mark',()=>{
  const marked=saved.has(key(p));
  if(marked)saved.delete(key(p));else saved.add(key(p));
  try{localStorage.setItem(storageKey,JSON.stringify([...saved]))}catch{notice('Saved for this session only')}
  $('mark').innerHTML=icon('bookmark',!marked)+(marked?'Save place':'Saved');
  $('mark').setAttribute('aria-pressed',String(!marked));
 });
 on('share',async()=>{
  try{await navigator.clipboard.writeText(location.href);notice('Link copied')}
  catch{window.prompt('Copy the location link',location.href)}
 });
 if(local){state.selected=p;map.refresh()}else map.focus(p);
}
function showSaved(){
 if(!drawer.hidden&&drawer.classList.contains('bookmarks')){clearPanels();return}
 clearPanels();
 const rows=places.filter(p=>saved.has(key(p)));
 showPanel('<div class="panel-top padded">'+icon('bookmark')+'<h2>Saved places</h2>'+close+'</div>'+
 (rows.length?rows.map(listed).join(''):'<p class="empty">Select a place on the map and choose <strong>Save place</strong> to keep it here on this device.</p><button class="wide" id="browse">'+icon('search')+'Browse places</button>'),'bookmarks');
 if(!rows.length)on('browse',()=>search('Places'));else bindRows(drawer,rows);
}
function search(which='All'){
 hidePop();pause();tab=which;query.value='';finder.showModal();query.focus();results();
}
function results(){
 const q=plain(query.value),opts=['All','Places','Events'];
 $('categories').innerHTML=opts.map(s=>'<button aria-pressed="'+(s===tab)+'">'+s+'</button>').join('');
 $('categories').querySelectorAll('button').forEach(button=>button.onclick=()=>{tab=button.textContent;results();query.focus()});
 let rows=tab==='Events'?events:tab==='Places'?places.filter(p=>!p.date):all;
 if(q){
  const rank=p=>{
   let idx=p.primary.indexOf(q);
   if(p.primary===q)return 0;
   if(p.keys.includes(q))return 1;
   if(!idx)return 2;
   if(p.keys.some(k=>k.startsWith(q)))return 3;
   if(idx>0)return 4;
   if(p.keys.some(k=>k.includes(q)))return 5;
   if(q.length>=3&&p.body.includes(q))return 6;
   return 50;
  };
  found=rows.map(p=>[p,rank(p)]).filter(a=>a[1]<50).sort((a,b)=>a[1]-b[1]||label(a[0]).length-label(b[0]).length).map(a=>a[0]);
 }else if(tab==='All')found=curated.map(n=>places.find(p=>p.name===n)).filter(Boolean);
 else if(tab==='Places')found=rows.slice().sort((a,b)=>a.name.localeCompare(b.name,'en'));
 else found=events;
 const labelText=!q&&tab==='All'?'Popular places':found.length+' '+(found.length===1?'result':'results');
 const list=$('results');cursor=0;
 list.innerHTML='<h3 class="sub">'+labelText+'</h3>'+(found.length?found.map(listed).join(''):'<p class="empty">No matches. Try a shorter name or another spelling.</p>');
 bindRows(list,found);list.scrollTop=0;
 list.querySelector('.result')?.classList.add('current');
}
query.oninput=results;
$('lookup').onsubmit=e=>{e.preventDefault();if(found[cursor])openItem(found[cursor])};
query.onkeydown=e=>{
 if(!['ArrowDown','ArrowUp'].includes(e.key)||!found.length)return;
 e.preventDefault();const rows=$('results').querySelectorAll('.result');rows[cursor].classList.remove('current');
 cursor=(cursor+(e.key==='ArrowDown'?1:-1)+found.length)%found.length;
 rows[cursor].classList.add('current');rows[cursor].scrollIntoView({block:'nearest'});
};
function highlightLayers(){
 $('layers').classList.toggle('has',!!state.groups.size||!state.marks||!state.models||!state.regions||!state.bridges||!state.labels||map.v.original);
 $('layers').title=state.groups.size?'Map layers · '+[...state.groups].join(', '):'Map layers';
 document.querySelector('[data-view="journeys"]').classList.toggle('has',!!state.routes.size||!!state.quest);
 map.refresh();
}
function journeys(){
 if(view==='journeys'){clearPanels();return}
 clearPanels();setView('journeys');
 const controls=(p,i)=>{
  const checked=state.routes.has(i);
  const title='<label class="option"><span class="dash" style="--path:'+p.color+'"></span>'+esc(p.name)+'<input type="checkbox" data-path="'+i+'" '+(checked?'checked':'')+'></label>';
  if(p.legs.length<2)return title;
  const selector='<select aria-label="'+esc(p.name)+' journey leg" data-leg="'+i+'"><option value="-1">All legs</option>'+
   p.legs.map((l,j)=>'<option value="'+j+'" '+(state.leg.get(i)===j?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>';
  return title+'<div class="legs" id="legs'+i+'" '+(checked?'':'hidden')+'>'+selector+'</div>';
 };
 showPanel('<div class="padded"><div class="panel-top">'+icon('route')+'<h2>Journeys</h2>'+close+'</div>'+
 '<h3>Character paths</h3><div id="routeRows">'+paths.map(controls).join('')+'</div>'+
 '<h3>Quest stops</h3>'+quests.map((q,i)=>'<label class="option">'+icon('pin')+q+'<input type="checkbox" data-quest="'+i+'" '+(state.quest===q?'checked':'')+'></label>').join('')+
 '<div class="actions"><button id="everyPath">Show all paths</button><button id="clearPaths">Clear all</button></div></div>','journey');
 const inputs=drawer.querySelectorAll('[data-path]');
 const checks=drawer.querySelectorAll('[data-quest]');
 const legs=drawer.querySelectorAll('[data-leg]');
 const update=()=>{
  for(const el of inputs)el.checked=state.routes.has(+el.dataset.path);
  for(const el of checks)el.checked=state.quest===quests[+el.dataset.quest];
  for(const el of legs)el.parentElement.hidden=!state.routes.has(+el.dataset.leg);
  highlightLayers();
 };
 for(const el of legs)el.onchange=()=>{state.leg.set(+el.dataset.leg,+el.value);update()};
 for(const el of inputs)el.onchange=()=>{
  state.journey.path(+el.dataset.path,el.checked);
  update();
 };
 for(const el of checks)el.onchange=()=>{
  state.journey.quest(el.checked?+el.dataset.quest:-1);
  if(el.checked){state.groups.clear();state.marks=true}
  update();
 };
 on('everyPath',()=>{
  state.journey.showAll(paths);
  legs.forEach(el=>el.value='-1');update();
 });
 on('clearPaths',()=>{
  state.journey.reset();
  legs.forEach(el=>el.value='-1');update();
 });
 if(map.v.w>740&&map.v.z<2)map.fitPaths();
}
function showPop(type){
 if(!pop.hidden&&pop.dataset.type===type){hidePop();return}
 if(view==='journeys')clearPanels();
 hidePop();pop.dataset.type=type;pop.hidden=false;$(type).setAttribute('aria-expanded','true');
 const choose=(a,b,s)=>'<div class="choice"><button aria-pressed="'+s+'">'+a+'</button><button aria-pressed="'+!s+'">'+b+'</button></div>';
 if(type==='tilt'){
  const ang=map.v.original?0:map.v.angle;
  pop.innerHTML='<div class="panel-top"><h2>Perspective</h2>'+close+'</div>'+choose('2D','3D',ang===0)+'<label for="pitch">Tilt <output>'+ang+'°</output></label><input id="pitch" type="range" min="0" max="60" step="1" value="'+ang+'"><label for="azimuth">Rotation <output id="direction">0°</output></label><input id="azimuth" type="range" min="-180" max="180" step="1" value="0"><button id="northUp">Reset north</button><small class="shortcut">Hold Shift, Ctrl or Cmd and drag to rotate or tilt. Q and E rotate in steps.</small>';
  const spin=$('azimuth');
  spin.value=Math.round(map.v.bearing*180/Math.PI);
  $('direction').value=(+spin.value+360)%360+'°';
  spin.oninput=()=>map.orient(+spin.value*Math.PI/180);
  on('northUp',()=>{spin.value=0;map.orient(0)});
  const pitch=$('pitch'),btns=pop.querySelectorAll('.choice button');
  pitch.oninput=()=>{
   map.setAngle(+pitch.value);pop.querySelector('output').value=pitch.value+'°';
   btns.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===!!+pitch.value)));highlightLayers();
  };
  btns.forEach((b,i)=>b.onclick=()=>{pitch.value=i?42:0;pitch.oninput()});
 }else{
  const filters=['Humans','Elves','Dwarves','Hobbits','Evil','Geography','Battles','Deaths','Encounters'];
  pop.innerHTML='<div class="panel-top"><h2>Map layers</h2>'+close+'</div>'+choose('Terrain','Manuscript',!map.v.original)+
   [['marks','Place markers'],['models','3D buildings'],['bridges','Bridges & ferry'],['labels','Place names'],['regions','Region names']].map(([key,title])=>'<label class="option">'+title+'<input data-flag="'+key+'" type="checkbox" '+(state[key]?'checked':'')+'></label>').join('')+
   '<h3>Filter markers</h3><div class="filters">'+['All',...filters].map(f=>'<button>'+f+'</button>').join('')+'</div>';
  const buttons=pop.querySelectorAll('.choice button');
  buttons.forEach((btn,i)=>btn.onclick=async()=>{
   try{await map.setOriginal(!!i);buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));highlightLayers()}
   catch{notice('Could not load the manuscript. Try again.')}
  });
  for(const box of pop.querySelectorAll('input'))box.onchange=()=>{
   state[box.dataset.flag]=box.checked;
   if(box.dataset.flag==='marks'&&!box.checked){state.groups.clear();state.journey.quest();update()}
   highlightLayers();
  };
  const filterButtons=pop.querySelectorAll('.filters button');
  function update(){
   filterButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i?state.groups.has(btn.textContent):!state.groups.size)));
  }
  filterButtons.forEach((btn,i)=>btn.onclick=()=>{
   const name=btn.textContent;
   if(!i)state.groups.clear();else if(state.groups.has(name))state.groups.delete(name);else state.groups.add(name);
   state.journey.quest();state.marks=true;pop.querySelector('input').checked=true;update();highlightLayers();
  });
  update();
 }
 pop.querySelector('.close').onclick=hidePop;
}
function openTimeline(item){
 clearPanels();setView('timeline');bar.hidden=false;document.body.classList.add('inTime');
 story=0;sequence=events;
 step=events.indexOf(item||events.find(p=>p.title==='The Council of Elrond'));
 if(step<0)step=0;
 bar.innerHTML='<div class="bar-top"><div id="ages"></div><div class="select"><select id="book" aria-label="Choose a story">'+stories.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')+'</select>'+icon('down')+'</div><button id="listEvents" title="Search events" aria-label="Search events">'+icon('list')+'</button>'+close+'</div>'+
 '<div id="event"></div><div class="playback"><button id="previous" aria-label="Previous event">'+icon('back')+'</button><button id="play" aria-label="Play timeline">'+icon('play',true)+'</button><button id="next" aria-label="Next event">'+icon('next')+'</button><div class="ticks"><input id="scrub" aria-label="Timeline event" type="range" min="0" step="1"></div><small id="count"></small><button id="speed" title="Change playback speed">1×</button></div>';
 bar.querySelector('.close').onclick=clearPanels;
 $('ages').innerHTML=eras.map(e=>'<button>'+e+'</button>').join('');
 for(const b of $('ages').children)b.onclick=()=>{
  pause();story=0;$('book').value=0;sequence=events;seek(sequence.findIndex(e=>e.era===b.textContent));
 };
 $('book').onchange=()=>{
  pause();story=+$('book').value;const current=sequence[step];
  sequence=story?events.filter(e=>e.story===stories[story]):events;seek(story?0:events.indexOf(current));
 };
 on('listEvents',()=>search('Events'));
 on('previous',()=>{pause();seek(step-1)});on('next',()=>{pause();seek(step+1)});
 let rate=1;
 on('speed',()=>{rate=rate===1?2:rate===2?.5:1;$('speed').textContent=rate+'×';if(timer){pause();play()}});
 function play(){
  if(step===sequence.length-1)seek(0);
  $('play').innerHTML=icon('pause',true);$('play').setAttribute('aria-label','Pause timeline');
  timer=setInterval(()=>{seek(step+1);if(step>=sequence.length-1)pause()},7400/rate);
 }
 on('play',()=>{if(timer)pause();else play()});
 $('scrub').oninput=e=>{pause();seek(+e.target.value,115)};
 seek(step);
}
function seek(n,ms=560){
 step=Math.max(0,Math.min(n,sequence.length-1));
 const item=sequence[step];selection=item;route(item);
 for(const b of $('ages').children)b.setAttribute('aria-pressed',String(b.textContent===item.era));
 $('event').innerHTML='<img class="eventArt" alt=""><div><div class="dateline">'+esc(item.date)+'</div><h2>'+esc(item.title)+'</h2><button class="where" id="where" title="Explore this place">'+icon('pin')+esc(item.place)+(item.coords?'':' · Off map')+'</button></div><div><p>'+esc(item.description)+'</p><small>'+icon('book')+esc(item.source)+'</small></div>';
 enlarge(item);
 on('where',()=>inspect(atPlace(item)));
 $('scrub').max=sequence.length-1;$('scrub').value=step;
 $('scrub').setAttribute('aria-valuetext',item.date+', '+item.title);
 $('scrub').style.setProperty('--pos',step*100/(sequence.length-1)+'%');
 $('count').textContent=(step+1)+' / '+sequence.length;
 $('previous').disabled=step===0;$('next').disabled=step===sequence.length-1;
 map.focus(item,'event',ms);
}
function fromLink(){
 const [kind,slug,layers]=location.hash.slice(1).split('/');
 const item=all.find(p=>key(p)===kind+'/'+slug);
 if(item&&layers){
  state.journey.reset();
  for(const entry of layers.split(',')){
   const [name,part]=entry.split('.');
   const i=paths.findIndex(path=>plain(path.name)===name);
   if(i<0)continue;
   const j=paths[i].legs.findIndex(leg=>plain(leg)===part);
   if(part&&j<0)continue;
   state.journey.path(i,true);
   if(j>=0)state.leg.set(i,j);
  }
  highlightLayers();
 }
 if(item)openItem(item);else clearPanels();
}
function start(){
 state=map.settings;sequence=events;
 all=[...places,...events];
 for(const p of all){
  p.primary=plain(label(p));p.keys=[...p.aliases||[],...p.keywords||[],p.kind,p.place,p.date,p.era,p.story,p.group].filter(Boolean).map(plain);
  p.body=plain(p.description);
 }
 $('stats').textContent=places.filter(p=>!p.date).length+' places · '+events.length+' events · '+paths.length+' paths';
 nextPlace=discoveries(places);
 on('lucky',lucky);on('luckySearch',lucky);
 on('brand',resetAll);on('search',()=>search());on('saved',showSaved);on('layers',()=>showPop('layers'));on('tilt',()=>showPop('tilt'));
 on('about',()=>{pause();$('guide').showModal()});
 if(!document.fullscreenEnabled)$('expand').hidden=true;
 on('expand',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('Full screen is unavailable in this browser.')}});
 document.addEventListener('fullscreenchange',()=>{$('expand').innerHTML=icon(document.fullscreenElement?'shrink':'expand')});
 for(const dialog of [finder,$('guide'),$('plate')]){
  dialog.querySelector('.close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
 }
 for(const btn of document.querySelectorAll('[data-view]'))btn.onclick=()=>{
  if(btn.dataset.view==='map')clearPanels();
  else if(btn.dataset.view==='journeys')journeys();
  else if(view==='timeline')clearPanels();else openTimeline();
 };
 $('land').addEventListener('click',e=>{if(!e.target.closest('button')){hidePop();if(drawer.classList.contains('detail')&&!drawer.hidden)clearPanels()}});
 document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||finder.open||$('guide').open||$('plate').open)return;
  if(e.key==='Escape'){if(!pop.hidden)hidePop();else clearPanels();return}
  if(e.target.matches('input,select'))return;
  if(['q','e'].includes(e.key.toLowerCase()))map.orient(map.v.bearing+(e.key.toLowerCase()==='q'?-1:1)*Math.PI/12);
  if(e.key.toLowerCase()==='l'&&!e.repeat)lucky();
  if(e.key==='/'){e.preventDefault();search()}
  if(e.key==='+'||e.key==='=')map.zoom(1.38);
  if(e.key==='-')map.zoom(1/1.38);
  if(e.key==='0')map.reset();
  if(view==='timeline'&&e.target.id!=='land'&&['ArrowLeft','ArrowRight'].includes(e.key)){pause();seek(step+(e.key==='ArrowLeft'?-1:1))}
 });
 window.addEventListener('hashchange',fromLink);
 $('loading').hidden=true;
 if(location.hash)fromLink();
 document.fonts.ready.then(()=>map.refresh());
 document.fonts.addEventListener('loadingdone',map.refresh);
}
try{
 let terrain;
 [places,events,paths,terrain]=await Promise.all([fetchJSON('places'),fetchJSON('history'),fetchJSON('paths'),makeTerrain($('surface'))]);
 map=createMap(terrain,places,paths,item=>inspect(item.title?atPlace(item):item));
 start();
}catch(err){
 console.error(err);
 $('loading').innerHTML='The atlas could not load. <button id="retry">Try again</button>';on('retry',()=>location.reload());
}
