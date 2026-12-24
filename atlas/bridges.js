// Surface crossings are built in the same frame and depth buffer as their
// settlement. The named pins are also usable when the building layer is off.
export const crossingPins=new Set(['Brandywine Bridge','Last Bridge','Bucklebury Ferry','Tharbad','Ethring']);
export const crossings=new Map([
 // Heading clockwise from east, endpoints along that axis in map units.
 ['Brandywine Bridge',['stonebows',-.108,-2.87,2.87]],
 ['Last Bridge',['last',.16,-2.74,2.74]],
 ['Bucklebury Ferry',['ferry',-.13,-2.14,2.14]],
 ['Ethring',['ringlo',.519146,-1.47,1.47]],
 ['Tharbad',['ruin',.99,-3.0,3.0]],
 ['Hobbiton Mill',['mill',1.31,-1.15,1.22]],
 ['Elvenking’s Hall',['elven',1.39,-1.87,1.85]],
 ['Osgiliath',['ruin',-.209,-1.93,1.93]],
 ['Minas Morgul',['morgul',1.466,-4.58,-.06]],
 ['Esgaroth',['timber',0,-4.98,-2.69]]
]);

export function crossing(b,name,scale,ground){
 const [kind,angle,L,R]=crossings.get(name);
 const co=Math.cos(angle),si=Math.sin(angle),width=R-L;
 const point=(u,y,z)=>[(co*u-si*y)/scale,(si*u+co*y)/scale,z/(.81*scale)];
 const face=(pts,fill)=>b.face(pts.map(p=>point(...p)),fill);
 const box=(x,y,z,w,d,h,fill)=>b.box(...point(x,y,z),w/scale,d/scale,h/(scale*.81),fill,angle);
 const pillar=(x,y,z,r,h,fill)=>b.tube(...point(x,y,z),r/scale,r*.92/scale,h/(scale*.81),fill,7);
 const wood='#806149',cap='#b8976b',oak='#634730',iron='#433d32';
 const stone=kind==='morgul'||kind==='elven'?'#c5c6b6':kind==='last'?'#aaa89c':'#b8a689';
 const trim=kind==='morgul'?'#deece0':'#ded1b2',worn='#8d816d';
 const shore=u=>ground(u*co,u*si);
 const ruined=kind==='ruin',city=name==='Osgiliath';
 const start=city?.75*.81*scale:shore(L)+.047;
 const end=city?.75*.81*scale:kind==='timber'?1.2*.81*scale:shore(R)+.047;
 const deck=t=>{
  const q=(t-L)/width;
  return start+(end-start)*q+(kind==='timber'?0:city?.108:kind==='mill'?.107:kind==='morgul'?.26:.36)*4*q*(1-q);
 };
 const half=kind==='timber'?.31:kind==='mill'?.22:kind==='elven'?.28:.39;
 function timber(a,z,y,w,h,foot){
  const n=Math.max(2,Math.round((z-a)/.136)),d=(z-a)/n;
  for(let i=0;i<n;i++){
   const u=a+d*(i+.5);
   box(u,y,h(u)-.095,d*.966,w,.095,i%3===0?'#ab8660':'#987451');
  }
  for(const s of [-1,1]){
   const v=y+w*.42*s;
   const count=1+Math.ceil((z-a)/.82);
   for(let j=0;j<count;j++){
    const u=a+(z-a)*j/(count-1),k=h(u);
    pillar(u,v,foot,.041,k-foot+.19,oak);
    pillar(u,v,k+.18,.042,.022,cap);
    if(j){
     const x=u-(z-a)/(count-1),mid=(h(x)+k)/2;
     box((x+u)/2,v,mid-.158,u-x,.063,.071,wood);
     if(kind==='timber')box((x+u)/2,v,mid+.119,u-x,.05,.043,cap);
    }
   }
  }
 }
 function lamp(x,y,z){
  pillar(x,y,z,.024,.37,iron);
  box(x,y,z+.36,.116,.116,.14,kind==='morgul'?'#ccdfcb':'#ffce75');
  b.tube(...point(x,y,z+.5),.107/scale,.016/scale,.148/scale,iron,4,angle+Math.PI/4);
 }
 if(kind==='timber'){timber(L,R,0,.62,deck,-.36);return}
 if(kind==='ferry'){
  const high=Math.max(.16,shore(0)+.16);
  for(const s of [-1,1]){
   const tip=s*.9,end=s*2.15;
   const height=u=>high+((u-tip)/(end-tip))*(shore(end)+.053-high);
   timber(Math.min(tip,end),Math.max(tip,end),0,.69,height,-.43);
  }
  lamp(-1.6,.29,Math.max(high,shore(-1.6)));
  // A low flat-bottomed punt between separate landings, with a long pole.
  const floor=shore(0)+.095;
  box(0,0,floor-.13,1.14,.526,.13,oak);
  for(let i=0;i<10;i++)box((i-4.5)*.11,0,floor,.104,.48,.028,cap);
  for(const s of [-1,1]){
   box(0,.27*s,floor-.12,1.14,.06,.237,wood);
   box(s*.58,0,floor-.09,.06,.59,.19,oak);
   box(s*.37,0,floor+.09,.124,.5,.044,cap);
  }
  for(const y of [-.02,.02])face([[-.48,.18+y,floor],[.54,.18+y,floor+.58],[.59,.18+y,floor+.58],[-.43,.18+y,floor]],wood);
  return;
 }
 // Arched intrados, stone facings, coping courses and sunken abutments.
 const count=kind==='stonebows'||kind==='last'||ruined?3:1;
 const step=width/count;
 for(let i=0;i<count;i++){
  if(ruined&&i===1)continue;
  const a=L+i*step,c=a+.5*step;
  const n=count===3?14:21;
  const spring=Math.min(deck(c)-.27,shore(c)-.05);
  const pointAt=t=>{
   const u=c+(.5*t)*step;
   const arch=Math.sqrt(Math.max(0,1-(t/.83)**2));
   return [u,spring+(deck(u)-spring-.145)*arch,deck(u)];
  };
  for(let j=0;j<n;j++){
   const [x,h,d]=pointAt(j*2/n-1),[u,k,e]=pointAt((j+1)*2/n-1);
   const fill=j%5===3?worn:stone;
   face([[x,-half,h],[u,-half,k],[u,half,k],[x,half,h]],'#746b59');
   face([[x,-half,d],[u,-half,e],[u,half,e],[x,half,d]],j%3===0?'#af9f82':'#c3ad89');
   for(const s of [-1,1]){
    const y=s*half,v=y-s*.077;
    face([[x,y,h],[u,y,k],[u,y,e],[x,y,d]],fill);
    face([[x,y*1.013,h],[u,y*1.013,k],[u,y*1.013,k+.072],[x,y*1.013,h+.072]],j%2?stone:trim);
    if(ruined&&j%6<2)continue;
    const r=kind==='mill'?.074:ruined?.109:.146;
    for(const z of [y,v])face([[x,z,d],[u,z,e],[u,z,e+r],[x,z,d+r]],fill);
    face([[x,y,d+r],[u,y,e+r],[u,v,e+r],[x,v,d+r]],trim);
   }
  }
 }
 for(let i=0;i<=count;i++){
  const u=L+i*step,abut=i===0||i===count,h=deck(u);
  box(u,0,-1.25,abut?.28:.184,half*2+.046,1.25+h,stone);
  if(!abut)for(const s of [-1,1])pillar(u,s*half,-.39,.105,h+.31,worn);
  if(kind!=='mill')for(const s of [-1,1]){
   box(u,s*(half-.04),h-.022,.106,.114,.211,stone);
   box(u,s*(half-.04),h+.177,.136,.14,.037,trim);
  }
 }
 if(['stonebows','morgul','elven'].includes(kind)){
  lamp(L+.11,half-.049,deck(L+.11)+.16);
  lamp(R-.11,.05-half,deck(R-.11)+.16);
 }
 if(ruined)for(let i=0;i<7;i++){
  const u=(L+R)/2+.18*Math.sin(i*7),r=.064+i*.011;
  box(u,.24*Math.cos(i*9),shore(u)-.09,r,r,r+.013,worn);
 }
}
