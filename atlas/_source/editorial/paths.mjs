// Build the literary itineraries on the same geographic grid as the terrain.
// Run `node editorial/paths.mjs dist` from the site root after gazetteer edits.
import {readFileSync as read, writeFileSync as write} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const out=resolve(process.argv[2]||'dist');
const load=file=>JSON.parse(read(file,'utf8'));
const places=load(out+'/places.json');
const {roads,rivers}=load(new URL('../cartography/geography.json',import.meta.url));
const pins=new Map(places.filter(p=>p.coords).map(({name,coords,routeCoords})=>{
 const [y,x]=routeCoords??coords;
 return [name,[x*1300/1024,975-y*975/768]];
}));
const xy=p=>{
 if(Array.isArray(p))return p;
 assert(pins.has(p),'Missing location '+p);
 return pins.get(p);
};
const distance=([x,y],[a,b])=>Math.hypot(x-a,y-b);
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

// Projecting each stop onto its local segment prevents a road from turning
// back on itself when its endpoints fall between two cartographic vertices.
function project(points,node){
 const p=xy(node);
 let at=0,best=Infinity;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],x=b[0]-a[0],y=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));
  const d=distance(p,lerp(a,b,t));
  if(d<best){at=i-1+t;best=d}
 }
 return {at,best};
}
function follow(points,...nodes){
 assert(points?.length>1,'Unknown line from '+nodes[0]);
 const path=[nodes[0]];
 for(let i=1;i<nodes.length;i++){
  const from=nodes[i-1],to=nodes[i];
  const a=project(points,from),b=project(points,to);
  const mid=points.slice(Math.floor(Math.min(a.at,b.at))+1,Math.ceil(Math.max(a.at,b.at)));
  if(b.at<a.at)mid.reverse();
  // Remove near-duplicates when a named vertex has been rounded in the map.
  while(mid.length&&distance(mid[0],xy(from))<.035)mid.shift();
  while(mid.length&&distance(mid.at(-1),xy(to))<.035)mid.pop();
  path.push(...mid,to);
 }
 return {path};
}
const road=(id,...nodes)=>follow(roads[id],...nodes);
const stream=(name,...nodes)=>follow(rivers.find(r=>r.name===name).points,...nodes);
function reverse(route){
 return route.slice().reverse().map(n=>n.path?{path:n.path.slice().reverse()}:n);
}

// Wrap the two surface mouths of each through passage. Preserve the
// underlying polyline so interior stops remain searchable and testable.
const portal=point=>({portal:point});

// These short, hand-placed bends follow shelves and gullies in the relief.
// Sample the bends more closely than open-country stretches. A through road
// or a river already has its own mapped line and must retain that shape.
const climb=(...path)=>({path,foot:true});

// Draw bends through the waypoints on cross-country sections only.
// Limit the tangent by the shorter adjacent reach to prevent loops at
// sharp turns, especially where tunnels, roads and ferries meet.
function tangent(nodes,i){
 const a=nodes[Math.max(0,i-1)],p=nodes[i],b=nodes[Math.min(nodes.length-1,i+1)];
 const m=Math.min(distance(p,a),distance(p,b))*.85/(distance(a,b)||1);
 return [(b[0]-a[0])*m,(b[1]-a[1])*m];
}
function trace(nodes){
 const path=[],stops=[],portals=[],tunnels=[];
 const include=p=>{if(typeof p==='string'&&stops.at(-1)!==p)stops.push(p)};
 const put=p=>{
  if(!path.length||distance(path.at(-1),p)>1e-8)path.push(p);
 };
 const sample=p=>put(p.map(n=>Math.round(n*1000)/1000));
 function draw(section,curve,spacing=1.35){
  const pts=section.map(xy);
  if(!pts.length)return;
  put(pts[0]);
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],len=distance(a,b);
   const v=tangent(pts,i-1),w=tangent(pts,i);
   const steps=Math.ceil(len/spacing);
   for(let j=1;j<steps;j++){
    const t=j/steps,q=1-t;
    if(curve){
     const n=lerp(a,b,t*t*(3-2*t));
     sample(n.map((s,k)=>s+q*q*t*v[k]-t*t*q*w[k]));
    }else sample(lerp(a,b,t));
   }
   put(b);
  }
 }
 let run=[];
 for(const raw of nodes){
  const node=raw.portal??raw;
  if(raw.portal)portals.push(xy(node));
  if(node.path){
   const start=node.path[0];
   if(!run.length||distance(xy(run.at(-1)),xy(start))>1e-8)run.push(start);
   draw(run,true);
   node.path.forEach(include);
   draw(node.path,!!node.foot,node.foot ? .36 : 1.35);
   run=[node.path.at(-1)];
  }else{
   if(!run.length||distance(xy(run.at(-1)),xy(node))>1e-8)run.push(node);
   include(node);
  }
 }
 draw(run,true);
 assert(path.length>1&&stops.length>1);
 assert(path.every(([x,y])=>x>=0&&x<=1300&&y>=0&&y<=975));
 assert(stops.every(name=>path.some(p=>distance(p,pins.get(name))<1e-8)));
 for(let i=1;i<path.length;i++)assert(distance(path[i-1],path[i])<2.1,'Gap near '+path[i]);
 // Each inclusive pair indexes two surface vertices. Omit only the
 // edges between them. The placement is independent of sample density.
 assert.equal(portals.length%2,0,'Unpaired tunnel portal');
 let cursor=0;
 for(let i=0;i<portals.length;i+=2){
  const pair=[];
  for(const mouth of portals.slice(i,i+2)){
   while(cursor<path.length&&distance(path[cursor],mouth)>1e-8)cursor++;
   assert(cursor<path.length,'Missing or misordered portal '+mouth);
   pair.push(cursor++);
  }
  assert(pair[1]>pair[0]+1,'Through passage missing interior samples');
  tunnels.push(pair);
 }
 return {path,stops,tunnels};
}
const routes=[];
function itinerary(name,color,legs){
 const sections=Object.values(legs).map(trace);
 routes.push({name,color,legs:Object.keys(legs),lines:sections.map(l=>l.path),
  stops:sections.map(l=>l.stops),tunnels:sections.map(l=>l.tunnels)});
}

// The Hobbit. The itinerary follows the company, not Bilbo's solitary
// excursion to Gollum's Lake. They enter Mirkwood on the northern Elf-path.
const pony=['Bree','The Prancing Pony'];
const eastRoad=['Bywater Road','Frogmorton','Whitfurrows','Brandywine Bridge','West-gate of Bree','Bree'];
const trollPath=['Last Bridge',[561,253.3],[566.5,249.6],[572.3,247.3],
 'Trolls’ Cave',[583.4,253.1],'Stone Trolls',[578.9,255.7],
 road(0,[582.5,258.4],'Ford of Bruinen','Rivendell')];
const riverEnd=rivers.find(r=>r.name==='Forest River').points.at(-1);
itinerary('Thorin and Company','#9c4219',{
 'To Erebor':[
  road(9,'Bag End','Hobbiton','Hobbiton Mill','Bywater','Bywater Road'),
  road(0,...eastRoad,'Last Bridge'),[563.2,252.9],[572,253.8],'Stone Trolls',
  'Trolls’ Cave',[588,255.2],road(0,[596.2,261.1],'Ford of Bruinen','Rivendell'),
  road(1,'Rivendell',[661,251]),
  climb([661,251],[662,249],[661.96,247.92],[661.65,247.37],[660.38,246.71],
   [660.44,246.04],[661,244.69],[660.74,244.02],[660.95,242.66],[660.53,241.7],
   [659.71,240.04],[658.37,238.62],[658.12,237.8],[658.33,236.68],'Front Porch'),
  portal('Front Porch'),'Goblin-town',[671,230.3],[676,232.2],portal([681.6,229.9]),
  climb([681.6,229.9],[681.86,230.52],[683.24,231.05],[684.27,231.97],
   [685.3,233.33],[687.63,234.66],[688.09,235.36],[689.8,235.6]),
  'Eagles’ Eyrie','Carrock','Beorn’s Hall',
  [721.5,220.3],[733,214.2],'Forest Gate',[748,206.8],[751.3,205.2],[761,206.1],
  [766.7,203],[774.2,203.5],'Elf-path',[786,203.6],[796.8,206.8],
  [801.4,205.4],'Enchanted River',[814.2,207.5],[820.8,203.3],
  'Giant Spiders',[830.1,201.1],[830.9,195.4],[835.2,191.2],
  stream('Forest River','Elvenking’s Hall',riverEnd),'Esgaroth',[862.1,190.1],
  [863.6,185.8],[862.1,182.4],[859.6,180.8],'Ravenhill',
  climb('Ravenhill',[858.08,177.64],[856.47,176.74],[855.59,176.15],
   [854.87,175.05],[854.57,174.63],[856.17,174.78],[855.7,173.45],
   [856.46,172.16],[856.4,171.04],[857.24,169.26],[858.64,168.48],'Secret Door of Erebor'),
  portal('Secret Door of Erebor'),'Erebor',
  portal('Front Gate of Erebor'),'Battle of Five Armies'
 ]
});

// Book I. They deliberately cut through fields to avoid the main road,
// then cross the Baranduin aboard the ferry south of the stone bridge.
const woodsRoute=[
 'Bag End','Hobbiton',[331.8,268.1],[330.8,270.8],[331.2,273.3],
 [332.1,276.6],[336.8,279.9],[341.6,282.5],road(10,[344,282.8],[351.5,282.1]),'Woody End'
];
const ferry=[
 'Bucklebury Ferry',road(10,'Bucklebury Ferry','Bucklebury','Crickhollow')
];
const shire=[
 ...woodsRoute,'Woodhall',
 [356.5,282.7],[360.2,283.1],[362.1,281.6],'Bamfurlong',
 road(11,'Bamfurlong',[364.74,278.3]),[365.3,277.2],road(10,[366.3,276.51056],'Bucklebury Ferry'),...ferry,
 [376.2,271.4],[377.2,274.7],'Bonfire Glade',[384.1,277],[386.3,275.6],
 [388.6,279.4],'Old Forest',[387.5,285.2],'Old Man Willow',
 [389.6,286.7],'Tom Bombadil’s House',[397.1,283.2],[402.7,282.1],
 'Barrow-downs','Barrow-wights',[411.6,284.5],[414.3,281.3],[413.5,276.1],
 road(0,[415,270.8],'West-gate of Bree','Bree'),road(18,...pony)
];
// Strider approaches Weathertop from the north and avoids the exposed
// East Road after the attack, rejoining it shortly before the Last Bridge.
const strider=[
 'The Prancing Pony',[424.1,270.4],[426.8,267],[425.5,264.5],'Chetwood',
 [435.2,261.5],[439.7,258.2],'Midgewater Marshes',[452.2,257.6],
 [456.1,259.4],[461.2,255.7],[466.1,247.6],[474.1,242.6],[478,237.4],
 [482,235.8],[486.4,237.7],[487.6,242.1],'Weathertop',
 [488,247.6],[488.1,253.9],[497.7,260],[502,259.3],[509.2,262],
 [518.3,258.6],[524.8,259.1],[534.4,256.2],[542.6,256.4],
 road(0,[548.73,253.72],'Last Bridge'),...trollPath
];

// Book II. Caradhras was an attempt. Do not send the company through the
// mountains at the pass, or continue Gandalf beyond the broken bridge.
// The retreat follows the same narrow ledges back to the fork, skirting
// the steep ribs of the mountain.
const redhorn=[
 [606.65,357.06],[608.31,357.35],[610.68,356.02],[612,356.12],[613.7,356.68],
 [614.69,356.34],[615.69,357.33],[617.7,357.56],[619.04,357.32],[621.12,358.34],
 [622.95,359.32],[623.41,360.45],[624.59,361.15],[624.97,361.97],[626.7,361.4]
];
const toBridge=[
 'Rivendell',[626.34,262.67],[621,273],[621,277.3],[619,282.68],[612.3,290.37],
 [606.7,303.28],[600,310],[596.68,317.68],[592,324.67],[589,331],[588.67,338],
 [590,342.67],'Eregion',
 climb('Eregion',[592.34,350.01],[593.68,349.05],[595.14,349.48],[597.31,350.71],
  [599.67,351],[600.68,352.67],[601.97,353.73],[602.93,354.59],[603.76,354.36],
  [604.54,355.27],[604.89,356.34],redhorn[0]),
 climb(...redhorn),climb(...redhorn.slice().reverse()),
 climb(redhorn[0],[605.1,357.9],[601.76,358.7],[600.65,359.98],[598.03,362.02],
  [597.01,363.67],[594.35,364.34],[592.01,367.04],[589.02,368.68],[586.68,370.93],
  [586.02,373.3],[586,375.3],[586.57,377.7],[586.03,379.37],'Sirannon'),
 'Sirannon',[592.4,382.1],'Stair Falls',[599.9,380.4],'The Watcher’s Pool',
 portal('Doors of Durin'),[607.6,380.3],[612.2,377.9],[616.8,379.5],[620.2,377.1],
 'Twenty-first Hall','Moria','Chamber of Mazarbul',[626.3,374.1],'Second Hall of Moria',
 'Bridge of Khazad-dûm'
];
const boatStart=[695.1,414.2];
const fellowship=[
 ...toBridge,'First Hall of Moria',portal('Dimrill Gate'),
 // Follow the eastern bank on foot. Cross the narrow outflow once.
 climb('Dimrill Gate',[635.92,373.43],[637.03,374.21],[637.82,375.02],[638.56,375.94],
  [638.47,376.72],[637.74,378.18],'Mirrormere','Durin’s Stone',[637.61,381.55],
  [638.38,381.96],[639.53,382.43],[639.33,383.86],[638.5,384.51],[636.83,384.86],[635.8,385.5]),
 [635.9,392.4],[635,397.1],'Nimrodel',[639.4,405.6],
 [648.6,405.2],'Silverlode',[658.5,402.5],'Cerin Amroth','Lothlórien',
 'Caras Galadhon',[682.5,411.1],[686.8,413.1],
 stream('Celebrant','Haven of Lórien',boatStart),
 stream('Anduin',boatStart,'North Undeep','South Undeep','Anduin','Sarn Gebir'),
 // The company portages on the west bank around the rapids.
 [763.5,565.1],[763.9,568.9],[765.3,571.1],
 stream('Anduin',[767.3,571.7],'Argonath','Nen Hithoel',[770,589.6]),'Parth Galen'
];
const hill=['Parth Galen','Amon Hen','Seat of Seeing',[767.2,593.8],'Parth Galen'];
itinerary('Boromir','#3b3d73',{
 'To Amon Hen':[...fellowship,'Amon Hen',[766,594.7],'Boromir']
});

// Books IV and VI. They hide in sight of the Black Gate. They never enter
// Mordor there or walk into Minas Morgul. The pass is north of that city.
const footsteps=[
 ...hill,[770,590.2],[772.7,590.0],[775.5,591.5],[779,593.8],
 [781.8,590.2],[780.5,586.4],[784.8,584.6],[786.4,579.3],[790,576.9],
 [795.2,579.8],[797.5,577.3],[802,578.8],[803.8,583.1],[810.3,585.8],
 [817,585.1],[822.1,588.8],[825.3,588.1],'Dead Marshes',
 [834.3,591.4],[840.3,593.6],[843.2,591.1],[849.8,592.8],'Noman-lands',
 [860.5,589.3],[866.6,590.6],[871.4,594.1],[868.8,593.7],[864.4,595.4],
 [859.2,596.5],[854.1,603.6],[849.9,609.8],[849,619.5],[846.3,626.2],
 [846.9,632.4],[844.6,636.5],'Henneth Annûn',[849,655.2],[849.3,663.8],
 [851,673.4],[853.5,676.6],road(5,[853.8,678.6],'Cross-roads'),
 road(22,'Cross-roads',[857.7,680.4],[862.8,678.45]),
 // Cross the lower ledge before the steeper returns of the Winding Stair.
 climb([862.8,678.45],[863.52,677.58],[865.49,676.72],[866.63,676.57],
  'Stairs of Cirith Ungol',[869.78,676.49],[870.07,676.38],[869.66,676.23],
  [868.86,675.83],[868.71,675.57],[869.3,675.7],[871.01,675.77],
  [871.61,675.23],[871.51,675.12],[870.4,674.8],[870.28,674.66],
  [870.82,674.37],[871.1,674.1]),portal([871.1,674.1]),
 'Shelob’s Lair',portal([875.2,670.54]),'Shelob','Cirith Ungol',
 'Tower of Cirith Ungol','Silent Watchers',
 climb('Silent Watchers',[882.68,670.03],[883.39,667.58],[883.23,665.98],
  [882.33,665.07],[882.88,664.55],[882.43,663.01],[883.33,658.73],
  [883.31,654.13],[882.64,648.61],[881.07,645.03],[880.91,641.56],
  [881.37,638.08],[880.79,636.71],[881.96,635.01],[882.12,632.56],
  [884.04,629.17],[886.98,626.41],[891.65,624.71],[893.74,624.63],'Isenmouthe'),
 [900.7,623.7],[908.1,625.3],[919.6,628.8],[921.6,631.1],
 // Traverse the shoulders of the cone, turning back across the grade
 // before the final approach to the rim.
 climb([920.4,636.6],[919.96,637.65],[921.18,639.87],[921.1,640.4],
  [919.42,641.25],[919.62,641.72],[920.75,642.99],[921.1,643.41],
  [919.73,644.36],[918.66,644.92],[916.86,645.85],[916.49,646.36],
  [918.09,646.96],[918.4,647.21],[917.27,648.5],[917.05,649.33],
  [917.82,650.91],[916.81,651.38],[917.4,651.89],'Mount Doom'),'Sammath Naur'
];

// Among the Rohirrim. Shared sections use precisely the same vertices so
// that paths can be toggled without differences in their geography.
const chase=[
 'Parth Galen',[764.1,588.1],[763.3,585.8],'East Wall of Rohan',
 [748.3,578.1],[744.9,574.4],[736.2,571.4],[724.6,561.4],'Eastemnet',
 [708.5,541.8],[702.8,538.3],[694.1,534.6],[687.4,529.4],
 [675.4,526.3],[666.8,520.8],[660.7,516.9],[656.2,513.8]
];
const fangornEdge=[653.4,511.3];
const toEdoras=[fangornEdge,[655.3,516.1],[655.7,520.8],[649.2,548.2],[648,564.8],
 [644.3,578.9],[643.7,590.2],[642.5,599.1],'Edoras'];
const fork=[604.3,578.9];
const helm=[road(23,fork,'Deeping-coomb','Helm’s Dike','Hornburg','Helm’s Deep')];
const deep=[road(2,'Edoras',fork),...helm];
const fords=[road(2,fork,'Fords of Isen')];
const orthanc=[road(19,'Fords of Isen','Isengard','Orthanc')];
const deepToIsengard=[...reverse(helm),...fords,road(19,'Fords of Isen','Isengard')];
const parley=[...deepToIsengard,road(19,'Isengard','Orthanc')];
const camp=[road(19,'Isengard',[570.6,538.55]),[567.2,541.6],'Dol Baran'];
const leaveOrthanc=[road(19,'Orthanc','Isengard'),...camp];
const rideOut=['Dol Baran',[566.5,548.1],road(19,[568.7,548.35],'Fords of Isen')];
const harrowdale=[road(20,'Edoras','Harrowdale','Underharrow','Dunharrow')];

// Book V. The Grey Company takes the Paths of the Dead, then rides
// through the southern fiefs and sails upstream from Pelargir. The Rohirrim
// under Théoden use the secret way through Drúadan Forest instead.
const southernRoad=[
 ...reverse(fords),...helm,...reverse(helm),road(2,fork,[613,584]),
 [625.5,603.1],[632.9,608.2],[635.8,613.4],road(20,'Harrowdale','Underharrow','Dunharrow'),
 climb('Dunharrow',[648.64,624.19],[648.96,625.06],[649.77,625.93],'Dimholt',
  [650.26,627.46],[649.31,628.57],[649.53,629.52],'Dwimorberg'),
 portal('Dwimorberg'),'Paths of the Dead',portal([644,646.4]),
 climb([644,646.4],[642.24,647.71],[642.09,649.47],[641.96,650.65],
  [641.77,651.51],[641.68,652.78],'Erech'),
 [643.1,657.8],[650.6,663.2],'Tarlang’s Neck',[661.5,678.2],[669.1,687.9],
 'Calembel',[680.8,700.4],[686.3,696.4],road(7,[691.3,695.03],'Ethring',[707,704],[716,728],'Linhir','Pelargir'),
 stream('Anduin','Pelargir',[831.6,696.3]),'Harlond','Battle of the Pelennor Fields','Minas Tirith'
];
const capital=[road(2,'Edoras','Great West Road','Anórien','Minas Tirith')];
const woses=[
 road(2,'Edoras','Great West Road','Anórien',[787.6,655]),
 [794.6,658.8],[796.1,664.6],'Stonewain Valley','Drúadan Forest','Grey Wood',
 [818.7,667.5],[826.9,675.2],'Rammas Echor','Battle of the Pelennor Fields',
 'Houses of Healing','Minas Tirith'
];
const shadowfax=[...rideOut,road(2,'Fords of Isen','Edoras'),...capital];
const gate=[
 road(2,'Minas Tirith','Great Gate of Minas Tirith','Causeway','Osgiliath'),
 road(5,'Osgiliath','Cross-roads','Southward Road','Battle of the Morannon')
];
const hunters=[
 ...fellowship,'Amon Hen','Boromir',...chase,...toEdoras,...deep,...parley,
 ...leaveOrthanc,...rideOut,...southernRoad,...gate
];

// Each line stops at the goal of the expedition. Later visits, the
// homeward journeys and the farewell at the Havens belong to the timeline.
itinerary('Frodo & Sam','#a32f26',{
 'To Mount Doom':[...shire,...strider,...fellowship,...footsteps]
});
itinerary('Aragorn','#0d544c',{
 'To the Morannon':['Bree',...strider,...hunters]
});

// Pippin leaves Bag End with Frodo. Merry meets the three at the ferry.
// The two separate at Dol Baran and follow different routes to Gondor.
itinerary('Merry & Pippin','#955a09',{
 'Together':[
  ...shire.slice(shire.indexOf('Bucklebury Ferry')),
  ...strider,...fellowship,'Boromir',...chase,[647.3,509.4],[635,509.6],
  'Merry and Pippin meet Treebeard',[626,497.2],[623,490.2],'Wellinghall',
  [620.7,484.3],'Entmoot',[608.1,499.6],[596,505.1],[587.7,514.5],
  [580.5,517.6],'Isengard',...camp
 ],
 'Merry':[...rideOut,...reverse(fords),...helm,...reverse(helm),
  road(2,fork,[613,584]),[623,603],[634.7,614.9],road(20,'Harrowdale','Dunharrow'),
  ...reverse(harrowdale),...woses],
 'Pippin':[...shadowfax,...gate]
});
itinerary('Gimli & Legolas','#90406b',{
 'To the Morannon':hunters
});

// The Grey and the White are two journeys separated by the fight on
// Celebdil. Travelling with Gwaihir is represented by a continuous arc.
const greenway=[road(2,'Bree','Greenway','Tharbad','Fords of Isen')];
itinerary('Gandalf the Grey','#334350',{
 'The summons':[
  'Bag End',[332,269.5],road(10,[333.6,270.7],[333.614251,274.943485]),road(0,[333.614251,274.943485],'Waymeet'),
  road(3,'Waymeet','Southfarthing','Longbottom','Sarn Ford'),[386.4,322.9],[376.8,317.6],[362.5,309],
  [365.6,316.1],road(3,[371,324],'Sarn Ford',[420,330]),
  road(2,[420,330],'Bree'),road(18,...pony),road(18,...pony.slice().reverse()),...greenway,...orthanc
 ],
 'The pursuit':[
  'Orthanc',[591.8,541.9],[624,568.9],'Edoras',road(2,'Edoras','Fords of Isen','Tharbad',[420,330]),
  road(3,[420,330],'Sarn Ford','Longbottom','Southfarthing','Waymeet'),
  [330.2,272.6],'Hobbiton',road(9,'Hobbiton','Bywater','Bywater Road'),
  road(0,'Bywater Road','Brandywine Bridge'),road(13,'Brandywine Bridge','Crickhollow'),
  road(13,'Crickhollow',[375.78125,267.87109375]),[379.5,264.5],road(0,[382,261.1],'Bree'),
  road(18,...pony),road(18,...pony.slice().reverse()),road(0,'Bree',[490,252]),
  'Weathertop',[484.1,229.9],[479.6,212.4],[503.9,192.4],[526.4,196.6],
  [547.3,178.5],[567.8,169.6],[592.1,174.8],[604.9,196.1],[609.4,216.2],
  [617.8,232.6],[624.4,243.3],'Rivendell'
 ],
 'The Fellowship':[...toBridge,'Endless Stair',portal('Celebdil')]
});
itinerary('Gandalf the White','#2a5797',{
 'To the Morannon':[
  'Celebdil',[653.6,389.3],'Lothlórien','Caras Galadhon',[678.8,429.2],
  [691.7,449.1],[678.4,459.7],[659.1,476.8],[648.1,493.2],...toEdoras,
  road(2,'Edoras','Fords of Isen'),[584.8,567.4],[592.1,582.7],
  [602.7,586.1],'Hornburg','Helm’s Deep',...parley,...leaveOrthanc,...shadowfax,...gate
 ],
 'The rescue':['Battle of the Morannon',[901.6,617.6],'Mount Doom']
});

// Preserve the order expected by the map's journey and quest controls.
const order=['Thorin and Company','Frodo & Sam','Aragorn','Merry & Pippin','Boromir','Gimli & Legolas','Gandalf the Grey','Gandalf the White'];
const result=order.map(name=>routes.find(r=>r.name===name));
// Check book-specific invariants in addition to the generic vertex tests.
assert(result.every(Boolean));
const [outbound]=result[1].stops;
function inOrder(stops,names){
 let prev=-1;
 for(const name of names){
  const i=stops.indexOf(name,prev+1);
  assert(i>prev,'Missing or misordered stop '+name);
  prev=i;
 }
}
inOrder(outbound,['Bag End','Woody End','Bamfurlong','Bucklebury Ferry','Crickhollow',
 'Old Man Willow','Tom Bombadil’s House','Barrow-downs','Bree','Midgewater Marshes',
 'Weathertop','Last Bridge','Ford of Bruinen','Rivendell','Moria','Bridge of Khazad-dûm',
 'Lothlórien','Sarn Gebir','Argonath','Parth Galen','Dead Marshes','Henneth Annûn',
 'Cross-roads','Cirith Ungol','Isenmouthe','Mount Doom','Sammath Naur']);
assert(!outbound.includes('Brandywine Bridge'));
// Verify the endpoints of every leg, including both branches at Dol Baran.
const endings=[
 ['Battle of Five Armies'],['Sammath Naur'],['Battle of the Morannon'],
 ['Dol Baran','Minas Tirith','Battle of the Morannon'],['Boromir'],['Battle of the Morannon'],
 ['Orthanc','Rivendell','Celebdil'],['Battle of the Morannon','Mount Doom']
];
for(const [i,r] of result.entries()){
 assert.deepEqual(r.stops.map(stops=>stops.at(-1)),endings[i],r.name+' destinations');
 assert.deepEqual(r.lines.map(line=>line.at(-1)),endings[i].map(xy),r.name+' final coordinates');
 const passages=['Goblin-town','Erebor','Moria','Shelob’s Lair','Paths of the Dead'];
 for(const [j,stops] of r.stops.entries()){
  const interiors=stops.filter(name=>passages.includes(name));
  assert.equal(r.tunnels[j].length,interiors.length,r.name+' tunnel count');
  for(const [k,[a,b]] of r.tunnels[j].entries()){
   assert(r.lines[j].slice(a+1,b).some(p=>distance(p,xy(interiors[k]))<1e-8),
    r.name+' tunnel missing '+interiors[k]);
  }
 }
}
for(const [i,r] of result.entries())if(i!==3){
 for(let j=1;j<r.lines.length;j++)assert.deepEqual(r.lines[j-1].at(-1),r.lines[j][0],r.name+' leg seam');
}
assert.deepEqual(result[3].lines[0].at(-1),result[3].lines[1][0]);
assert.deepEqual(result[3].lines[0].at(-1),result[3].lines[2][0]);
write(out+'/paths.json',JSON.stringify(result)+'\n');
for(const r of result)console.log(r.name,r.lines.map(l=>l.length).join(', '),'points');
