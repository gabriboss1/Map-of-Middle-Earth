// Landmark miniatures in local east, south, height coordinates.
// Geometry continues below grade so buttresses meet the ground on a slope.
const {cos,sin,PI,hypot}=Math,turn=2*PI;
const limestone='#ded1b5',ivory='#fff4d8',grey='#a8a598',slate='#495866';
const iron='#41424a',ash='#69645b',charcoal='#28262b',bronze='#a76c39',gold='#e3b05f';
const jade='#98e3cb',ember='#ff823d',shadow='#252021';
const grayRock='#716e67',sand='#b7a785',moss='#717347';
const each=(n,fn)=>{for(let i=0;i<n;i++)fn(i*turn/n,i)};
const polar=(x,y,r,a)=>[x+r*cos(a),y+r*sin(a)];

// A closed lathe profile shares its edges between courses. This keeps
// shadow bands, flared cornices and parapets cheap at the atlas scale.
function profile(b,x,y,n,steps,rot=0){
 let last;
 for(const [z,r,color] of steps){
  const next=[];
  each(n,a=>next.push([...polar(x,y,r,a+rot),z]));
  if(!last)b.face(next.slice().reverse(),color);
  else each(n,(_,i)=>{
   const j=(i+1)%n;
   b.face([last[i],last[j],next[j],next[i]],color);
  });
  last=next;
 }
 b.face(last,steps.at(-1)[2]);
}

// Arch-shaped inset flush with a vertical face. The angle is the outward
// direction, not the long axis of the wall.
function inset(b,x,y,z,w,h,ang,c=shadow){
 const point=(u,v)=>[x-u*sin(ang),y+u*cos(ang),z+v];
 if(w<.18)b.face([point(-w/2,0),point(w/2,0),point(w/2,h),point(-w/2,h)],c);
 else b.face([point(-w/2,0),point(w/2,0),point(w/2,.74*h),point(.27*w,.93*h),
              point(0,h),point(-.27*w,.93*h),point(-w/2,.74*h)],c);
}
function lights(b,x,y,z,r,n,w,h,c=shadow,rot=0){
 const d=r*cos(PI/n)+.012;
 each(n,a=>{
  const angle=a+PI/n+rot;
  inset(b,...polar(x,y,d,angle),z,w,h,angle,c);
 });
}

// A tapered watchtower with a projecting crown. Cap colors denote a
// roof, otherwise the crown has merlons and a recessed fighting platform.
function tower(b,x,y,z,r,h,c,cap=null,window=shadow,n=8){
 const top=z+h;
 profile(b,x,y,n,[
  [z,1.21*r,c],[z+.55*r,r,c],[top-.47*r,r,c],
  [top-.27*r,1.16*r,ash],[top,1.16*r,c]
 ]);
 lights(b,x,y,top-1.28*r,r,n,.26*r,.63*r,window);
 if(cap)b.tube(x,y,top,r*1.28,0,r*1.84,cap,n);
 else each(n,a=>b.box(...polar(x,y,.91*r,a),top-.02,.40*r,.48*r,.41*r,c,a));
}
function pennant(b,x,y,z,s,c){
 b.tube(x,y,z,.048*s,.034*s,1.7*s,bronze,5);
 const a=[x+.86*s,y-.18*s,z+1.54*s],d=[a[0],a[1],a[2]-.56*s];
 b.face([[x,y,z+1.66*s],a,d,[x,y,z+1.1*s]],c);
 b.face([a,[x+1.46*s,y+.04*s,z+1.37*s],d],c);
 b.tube(x,y,z+1.66*s,.09*s,0,.24*s,gold,5);
}

// Walls can be stepped across a valley or broken into sections.
function wall(b,x,y,x1,y1,z,top,w,c,teeth=0){
 const dx=x1-x,dy=y1-y,l=hypot(dx,dy),a=Math.atan2(dy,dx);
 b.box((x+x1)/2,(y+y1)/2,z,l+.035,w,top-z,c,a);
 if(!teeth)return;
 b.box((x+x1)/2,(y+y1)/2,top-.16,l+.045,w*1.13,.14,c,a);
 for(let i=0;i<teeth;i++){
  const t=(i+.5)/teeth;
  b.box(x+dx*t,y+dy*t,top-.015,l/teeth*.53,w,.26,c,a);
 }
}

// Each wedge has a slightly different surviving height. Using the same
// angular cuts on neighboring blocks keeps the edge of a ruin unbroken.
function ruins(b,x,y,r,w,z,heights,palette,rot=0){
 const n=heights.length;
 each(n,(a,i)=>{
  const t=a+rot,u=t+turn/n,h=heights[i];
  if(h===null)return;
  const foot=[polar(x,y,r,t),polar(x,y,r,u),polar(x,y,r-w,u),polar(x,y,r-w,t)];
  const low=foot.map(p=>[...p,z]),high=foot.map(p=>[...p,h]);
  const c=palette[i%palette.length];
  b.face(low.slice().reverse(),c);
  b.face(high,c);
  for(let k=0;k<4;k++){
   const j=(k+1)%4;
   if(k%2){
    const neighbor=heights[(i+(k===1?1:n-1))%n];
    if(neighbor!==null&&neighbor>=h)continue;
    const base=neighbor??z;
    b.face([[...foot[k],base],[...foot[j],base],high[j],high[k]],c);
   }else b.face([low[k],low[j],high[j],high[k]],k===2?palette.at(-1):c);
  }
 });
}

// Narrow townhouses with hipped roofs, seen from above and from the
// street. Leave off the hidden floors and ceilings of these little blocks.
function block(b,x,y,z,w,d,h,cap,stone,roof,a,lit=1){
 const c=cos(a),s=sin(a);
 const pt=(u,v,k)=>[x+c*u-s*v,y+s*u+c*v,z+k];
 const p=w*.5,q=d*.5,g=Math.max(0,p-q*.76);
 for(const sign of [-1,1]){
  const u=p*sign,v=q*sign;
  b.face([pt(-p,v,0),pt(p,v,0),pt(p,v,h),pt(-p,v,h)],stone);
  b.face([pt(u,-q,0),pt(u,q,0),pt(u,q,h),pt(u,-q,h)],stone);
  b.face([pt(-p*1.04,v*1.1,h),pt(p*1.04,v*1.1,h),pt(g,0,h+cap),pt(-g,0,h+cap)],roof);
  b.face([pt(u*1.04,-q*1.1,h),pt(u*1.04,q*1.1,h),pt(g*sign,0,h+cap)],roof);
 }
 for(let k=0;k<lit;k++){
  const u=w*((k+.5)/lit-.5)*.8,v=-q-.006;
  const r=Math.min(w*.24/lit,.036);
  b.face([pt(u-r,v,h*.43),pt(u+r,v,h*.43),pt(u+r,v,h*.8),pt(u-r,v,h*.8)],'#444245');
 }
}

// See The Return of the King, V.1. The lowest gate faces east. The
// others alternate SE and NE until the final gate, again facing east.
function minasTirith(b){
 const chalk='#eee7d8',pearl='#f4f1e7',oak='#55483e',dark='#36393c';
 const walls=['#414144','#c7c1af','#dfd8c6','#cfc8ba','#d8d1c3','#e5dfcf',chalk];
 const masonry=['#d1c7af','#d8d5ca','#ebe2cf','#beb4a6','#e4dac8'];
 const tiles=['#7b7166','#5b636b','#a08571','#606e79','#6c6460','#938477','#62666b','#8b918e'];
 // The walled shoulder of Rath Dínen joins the upper city to Mindolluin.
 const low=[[-6.3,-.93,-1.7],[-3.63,-.52,-1.7],[-3.63,.66,-1.7],[-6.3,1.08,-1.7]];
 const high=[[-6.17,-.55,2.7],[-3.63,-.28,2.7],[-3.63,.35,2.7],[-6.17,.66,2.7]];
 each(4,(_,i)=>{const j=(i+1)%4;b.face([low[i],low[j],high[j],high[i]],grayRock)});
 b.face(high,grey);
 for(const s of [-1,1]){
  wall(b,-6.12,.53*s,-3.96,.28*s,2.57,2.86,.13,'#b3ac9d',8);
  for(let i=0;i<4;i++)block(b,-5.9+i*.43,s*(.32-.042*i),2.69,.32,.21,.23,.09,limestone,ash,0,0);
 }
 const rings=Array.from({length:7},(_,i)=>({
  x:-1.84-i*.103,r:4.43-.551*i,z:.54+.551*i,n:44-i*4,gate:i===0||i===6?0:(i%2?1:-1)*PI/4
 }));
 for(const [i,{x,r,z,n,gate}] of rings.entries()){
  const stone=walls[i],coping=i?pearl:'#747478';
  const base=i?z-.58:-2.1;
  // A thin drip course between the parapet and the outward-battered wall.
  const drum=(a,h,d)=>[...polar(x,0,d,a),h];
  const d=cos(PI/n);
  each(n,(a,j)=>{
   const u=a+PI/n,v=a-PI/n;
   const section=t=>[drum(t,base,r+.047),drum(t,z-.092,r),drum(t,z-.065,r+.039),drum(t,z,r+.039)];
   const left=section(v),right=section(u);
   for(let k=0;k<3;k++)b.face([left[k],right[k],right[k+1],left[k+1]], [stone,i?'#99948c':charcoal,coping][k]);
   b.face([left[3],right[3],[x,0,z]],i===6?chalk:'#bcb39e');
   if(cos(a-gate)>.974||cos(a)<-.972) return;
   if(i!==0&&j%3!==0){
    inset(b,...polar(x,0,r*d+.025,a),z-.36,.054,.151,a,slate);
   }else if(j%2===0){
    const [ex,ey]=polar(x,0,r*d-.023,a);
    b.box(ex,ey,z-.04,.104,.18,.142,coping,a);
   }
  });
  const [gx,gy]=polar(x,0,r*d+.034,gate);
  if(i===6){
   // The upper entrance emerges from the tunnel onto the court.
   b.box(gx+.074,gy,z-.014,.189,.414,.418,chalk);
   inset(b,gx+.178,gy,z+.006,.267,.324,0,ash);
   inset(b,gx+.186,gy,z+.006,.174,.259,0,shadow);
   b.box(gx+.075,gy,z+.391,.246,.478,.074,ivory);
   for(const s of [-1,1])b.box(gx+.114,gy+s*.19,z,.182,.087,.55,pearl);
   break;
  }
  if(i===0){
   // Great Gate and darker flanking bastions.
   b.box(gx,gy,-1.46,.24,.89,2.24,'#696967');
   inset(b,gx+.128,gy,-.09,.61,.8,gate,'#a4a295');
   inset(b,gx+.134,gy,-.1,.48,.72,gate,'#201e1e');
   // The exterior causeway is fitted to the road after the city scales.
   for(const s of [-1,1]){
    const y=s*.485;
    profile(b,gx,y,8,[[-1.46,.257,dark],[.62,.209,'#535457'],[.7,.26,ash],[.92,.26,'#878681'],[.94,.26,grey]]);
    lights(b,gx,y,.42,.225,8,.047,.142,dark);
    each(5,t=>b.box(...polar(gx,y,.187,t),.91,.094,.1,.132,grey,t));
    for(let k=0;k<2;k++)b.box(gx+.139,s*.12,.11+.22*k,.014,.19,.023,'#817868');
   }
   for(let j=1;j<16;j++){
    const a=turn*j/16;
    if(j===8)continue;
    const [bx,by]=polar(x,0,r,a);
    profile(b,bx,by,6,[[-1.87,.21,dark],[.55,.16,'#484749'],[.63,.21,ash],[.75,.21,'#878781']],a);
    inset(b,...polar(bx,by,.178,a),.27,.048,.149,a,shadow);
   }
  }else{
   b.box(gx,gy,z-.55,.16,.41,.682,stone,gate);
   b.box(gx,gy,z+.117,.203,.47,.074,pearl,gate);
   inset(b,...polar(gx,gy,.086,gate),z-.556,.263,.485,gate,oak);
   inset(b,...polar(gx,gy,.092,gate),z-.556,.185,.427,gate,shadow);
  }
  // Individually sized blocks vary in depth, ridge height and slate.
  // Leave wedge-shaped squares beside gates and a lane round the spur.
  const count=[46,39,34,29,23,17][i];
  each(count,(a,j)=>{
   a+=.29*i+.011*sin(2.42*j);
   if(cos(a-gate)>.982||cos(a)>0&&Math.abs(sin(a))*r<.61||cos(a)<0&&Math.abs(sin(a))*r<.54)return;
   const h=i*67+j*41,k=h%7;
   const radius=r-.254-.026*k+.044*cos(a);
   const [u,v]=polar(x,0,radius,a);
   if(k===1&&j%2){
    // Slender square turrets punctuate the otherwise low roofscape.
    const height=.55+.19*sin(h);
    b.box(u,v,z-.03,.22,.22,height,masonry[h%5],a);
    b.tube(u,v,z+height-.035,.187,.041,.219,tiles[h%8],4,a+PI/4);
    inset(b,...polar(u,v,.113,a),z+height-.22,.058,.127,a,slate);
    return;
   }
   const width=turn*radius/count*(.72+.036*k);
   const depth=.215+.042*(h%3);
   block(b,u,v,z-.016,width,depth,.176+.024*k,.083+(h%4)*.022,masonry[h%5],tiles[h%8],a+PI/2,h%2+1);
  });
 }
 // Five tunnels interrupt the long vertical faces of the stone keel.
 // Its top is the walkway of the seventh wall above them.
 const crest=rings[6].z,tip=rings[1].x+rings[1].r,tail=-1.52;
 const half=x=>.073+.102*(tip-x);
 const line=(x,s,z)=>[x,s*half(x),z];
 for(const s of [-1,1]){
  for(let i=1;i<=5;i++){
   const r=rings[i],next=rings[i+1];
   const u=r.x+r.r,v=next.x+next.r;
   const a=(u+v)*.5;
   b.face([line(v,s,r.z-.04),line(u,s,r.z-.04),line(u,s,crest),line(v,s,crest)],i%2?'#bcb8ac':'#c6c1b6');
   const ang=s*(PI/2-.102);
   inset(b,a,s*(half(a)+.008),r.z-.015,.343,.416,ang,ivory);
   inset(b,a,s*(half(a)+.014),r.z-.015,.244,.347,ang,'#534f4a');
   const t=[line(v,s,crest),line(u,s,crest),line(u,s,crest+.1),line(v,s,crest+.1)];
   b.face(t,chalk);
  }
  const front=tip-.08;
  b.box((front+tail)*.5,s*(half(front)+half(tail))*.5,crest-.04,tip-tail,.054,.168,pearl,-s*.102);
 }
 b.face([line(tip,-1,rings[1].z-.04),line(tip,1,rings[1].z-.04),line(tip,1,crest+.12),line(tip,-1,crest+.12)],chalk);
 b.face([line(tip,-1,crest),line(tip,1,crest),line(tail,1,crest),line(tail,-1,crest)],limestone);
 for(let i=0;i<9;i++){
  const a=tip-.15-i*.348;
  for(const s of [-1,1])b.box(a,s*half(a),crest+.104,.137,.071,.089,pearl,-s*.102);
 }
 // Upper court, royal hall, green fountain and the silver White Tree.
 const {x,z}=rings[6];
 for(const s of [-1,1]){
  block(b,x-.1,s*.69,z,.84,.29,.432,.207,chalk,'#82878a',s>0?PI:0,3);
  block(b,x-.672,s*.27,z,.691,.344,.503,.163,pearl,'#9b948b',PI/2,2);
  b.tube(x+.178,s*.672,z,.158,.15,.65,chalk,7);
  b.tube(x+.178,s*.672,z+.65,.175,0,.24,'#858d90',7);
 }
 const pool=x+.666;
 b.tube(pool,0,z,.234,.234,.044,pearl,12);
 b.tube(pool,0,z+.044,.188,.188,.009,'#6a9586',12);
 b.tube(pool,0,z+.041,.042,.022,.337,chalk,5);
 each(6,(a,i)=>{
  const t=[...polar(pool,0,.094,a),z+.29+.041*(i%3)];
  const end=[...polar(pool,0,.177,a),z+.429+.046*(i%4)];
  b.face([[pool,0,z+.15],t,end,[pool,0,z+.23]],pearl);
 });
 // White Tower of Ecthelion, banner and high arcaded lantern.
 profile(b,x,0,12,[[z,.42,chalk],[z+.35,.311,pearl],[z+.466,.271,ivory],
  [z+1.328,.224,pearl],[z+1.421,.297,'#b3b0a7'],[z+1.52,.297,pearl],
  [z+1.552,.222,chalk],[z+1.887,.222,pearl],[z+1.94,.264,grey],
  [z+2.03,.256,pearl],[z+2.13,.14,'#bfcbcb'],[z+2.171,.064,ivory]]);
 lights(b,x,0,z+1.594,.226,12,.066,.235,slate);
 each(6,a=>{
  const [u,v]=polar(x,0,.255,a);
  b.tube(u,v,z+.334,.073,.038,1.077,chalk,4,a);
  inset(b,...polar(x,0,.251,a+PI/6),z+.91,.068,.258,a+PI/6,slate);
 });
 pennant(b,x,0,z+2.125,.409,'#ede9db');
}

// The ring has just one open gateway. Roads radiate from a low octagonal
// stair at the foot of the four joined shafts of Orthanc.
function isengard(b){
 const basalt='#655d55',obsidian='#373843',glint='#696f7a';
 b.tube(0,0,-1.47,4.59,4.49,1.66,'#5d5948',32);
 // Inner lodgings and the vented iron covers of Saruman's smithies.
 each(24,(a,i)=>{
  if(i===5||i===6)return;
  a+=PI/24;
  for(const r of [3.911,4.525]){
   const [x,y]=polar(0,0,r,a);
   inset(b,x,y,.282,.251,.416,a,shadow);
  }
  b.box(...polar(0,0,4.186,a),.864,.349,.258,.233,basalt,a);
 });
 for(let i=0;i<8;i++){
  const t=2.395-.14*i;
  b.box(0,t,.144,.515,.156,.116+.047*i,glint);
 }
 const wallHeights=Array.from({length:24},(_,i)=>i===5||i===6?null:.97+.08*cos(i*1.6));
 ruins(b,0,0,4.55,.61,-1.29,wallHeights,[basalt,'#474749',ash,iron]);
 each(8,(a,i)=>{
  b.box(...polar(0,0,2.4,a),.185,3.16,.33,.047,'#a1937b',a);
  if(i===2)return;
  const [x,y]=polar(0,0,3.3,a+PI/8);
  b.tube(x,y,.18,.59,.53,.27,ash,7);
  b.tube(x,y,.445,.40,.39,.025,i%2?'#a4562d':charcoal,7);
  for(let j=-2;j<=2;j++){
   b.box(x-.126*j*sin(a),y+.126*j*cos(a),.468,.828-.04*j*j,.083,.05,iron,a);
  }
  if(i%2===0){
   const [u,v]=polar(0,0,2.431,a+.49);
   profile(b,u,v,6,[[.15,.28,iron],[1.032,.142,ash],[1.123,.207,iron],[1.197,.207,charcoal]]);
  }
 });
 for(const x of [-1.12,1.12]){
  b.box(x,4.06,-.9,.97,.76,2.30,iron);
  b.box(x,4.06,1.38,1.14,.91,.2,basalt);
 }
 b.box(0,4.03,1.02,1.58,.69,.38,basalt);
 profile(b,0,0,8,[[.15,1.56,basalt],[.41,1.55,basalt],[.43,1.29,ash],[.62,1.27,basalt]]);
 each(4,a=>{
  // Interlocked crystal columns, each terminating in a separate horn.
  const [x,y]=polar(0,0,.62,a+.32);
  profile(b,x,y,5,[[.57,.79,obsidian],[2.12,.62,glint],[5.49,.47,obsidian],
   [5.66,.57,glint],[6.52,.46,obsidian]],a+.32);
  b.tube(x,y,6.51,.46,0,2.29,obsidian,5,a+.32);
  const ang=a+.32;
  for(const s of [-1,1]){
   const [u,v]=polar(0,0,1.137,ang+s*.177);
   b.tube(u,v,.624,.147,.053,4.771,iron,5,ang);
   b.tube(u,v,5.394,.056,.005,.757,glint,5,ang);
  }
  b.box(...polar(0,0,1.08,ang),.62,.21,.23,3.35,iron,ang);
  for(const z of [1.459,2.433,3.427])inset(b,...polar(x,y,.659-.042*z,ang),z,.123,.446,ang,shadow);
  inset(b,...polar(x,y,.524,ang+PI/5),4.54,.12,.43,ang+PI/5,'#ffb350');
  inset(b,...polar(x,y,.524,ang-PI/5),4.54,.12,.43,ang-PI/5,'#ffb350');
 });
 b.tube(0,0,1,.76,.76,5.51,iron,8);
 b.tube(0,0,6.44,.72,.72,.13,glint,8);
 b.box(0,1.18,3.46,1.11,.57,.17,glint);
 b.box(0,1.37,3.61,1.12,.15,.22,obsidian);
 for(const x of [-.49,.49])b.box(x,1.18,3.61,.14,.53,.23,obsidian);
}

// A many-tiered dark keep. The red light is behind the iron windows of
// the topmost chamber, seen through the tall slots between the ribs.
function baradDur(b){
 const soot='#443f46',rock='#5d5351';
 // Successive curtains, uneven bastions and narrow winches fill the
 // lower slopes of the Black Tower around its many platforms.
 const top=Array.from({length:32},(_,i)=>i===7||i===8?null:.976+.259*sin(i*1.591));
 ruins(b,0,0,4.068,.31,-1.143,top,[charcoal,iron,soot,rock]);
 each(16,(a,i)=>{
  if(i===4)return;
  const [x,y]=polar(0,0,3.922,a);
  const h=1.45+.359*cos(i*2.7)+(i%2)*.547;
  profile(b,x,y,5,[[-1.43,.414,iron],[h-.247,.231,rock],[h-.16,.309,ash],[h,.296,charcoal]],a);
  b.tube(x,y,h,.297,.036,.526,soot,5,a);
  inset(b,...polar(x,y,.278,a),h-.694,.114,.331,a,i%3?'#bc6e3b':shadow);
 });
 profile(b,0,0,10,[[-2.2,4.37,ash],[.56,3.81,rock],[1.08,3.19,iron],
  [1.32,3.18,soot],[2.6,2.07,charcoal],[2.85,2.07,ash],[3.58,1.43,soot]]);
 each(8,(a,i)=>{
  const [x,y]=polar(0,0,2.81,a);
  const h=[3.56,2.25,2.54,3.84,4.62,3.82,5.08,3.42][i];
  profile(b,x,y,6,[[-1.45,.82,soot],[h-.52,.46,rock],[h-.34,.61,ash],[h,.57,charcoal]],a);
  b.tube(x,y,h,.57,0,i%3?.84:1.35,iron,6,a);
  lights(b,x,y,h-1.08,.54,6,.16,.34,i%2?ember:'#c46134',a);
 });
 profile(b,0,0,10,[[2.28,1.80,iron],[5.37,1.04,soot],[5.64,1.23,ash],[5.86,1.24,iron],
  [6.82,.91,soot],[7.07,1.24,iron],[7.29,1.24,ash],[7.31,.86,iron],
  [8.14,.86,'#ab3a24'],[8.3,1.12,iron],[8.58,1.11,soot]]);
 each(10,a=>{
  const [x,y]=polar(0,0,.89,a);
  b.box(x,y,7.27,.33,.33,1.36,charcoal,a);
  b.tube(x,y,8.59,.28,0,.72,iron,4,a);
  b.box(...polar(0,0,1.21,a),3.29,.29,.26,2.77,iron,a);
  const [u,v]=polar(0,0,1.635,a+PI/10);
  b.tube(u,v,2.816,.214,.129,1.728,charcoal,5,a);
  b.tube(u,v,4.544,.147,0,.67,ash,5,a);
  inset(b,...polar(0,0,1.147,a+PI/10),6.152,.125,.432,a+PI/10,'#b67b50');
 });
 lights(b,0,0,7.46,.86,10,.21,.51,'#ffb653');
 b.box(.02,3.26,-1.1,1.28,1.80,2.43,soot);
 inset(b,.02,4.18,-.07,.82,1.26,PI/2,charcoal);
}

// The city of the Moon retains its pale stone. On the high tower a
// corbelled, many-faced lantern has luminous windows on every side.
function morgul(mesh){
 // The road turns south over Morgulduin. Set the north face of the gate
 // directly at its end, keeping the outer battlements clear of the water.
 const b=align(mesh,0,3.98,PI/2);
 const pale='#c6d1c7',stone='#86948d',verdigris='#526c69',metal='#475455';
 profile(b,0,0,24,[[-1.41,4.18,stone],[.56,3.87,stone],[.67,4,metal],[.86,3.97,pale]]);
 profile(b,.31,0,20,[[.83,2.77,stone],[1.68,2.57,pale],[1.78,2.68,verdigris],[1.92,2.64,pale]]);
 // Small hipped roofs, lancet openings and rings of spiked ramparts.
 each(24,(a,i)=>{
  if(Math.abs(a-PI)<.29)return;
  const [x,y]=polar(0,0,3.797,a);
  const h=i%4===0?2.23:1.32+.142*cos(i*2.7);
  const r=i%4===0?.285:.196;
  profile(b,x,y,5,[[-.83,r*1.35,stone],[h-.154,r,pale],[h-.105,r*1.3,verdigris],[h,r*1.27,pale]],a);
  b.tube(x,y,h,r,0,.526+sin(i)*.138,stone,5,a);
  inset(b,...polar(x,y,r*1.06,a),h-.642,.096,.392,a,metal);
  const ang=a+PI/24;
  block(b,...polar(0,0,3.36+.145*cos(a),ang),.818,.623,.356,.41+(i%3)*.116,.264,pale,verdigris,ang+PI/2,2);
  if(i%2!==0){
   block(b,...polar(.31,0,2.02,a),1.904,.861,.473,.489+(i%3)*.12,.357,stone,metal,a+PI/2,3);
  }
  inset(b,...polar(0,0,3.998,ang),.13,.098,.278,ang,shadow);
 });
 lights(b,.31,0,1.08,2.714,20,.17,.465,verdigris);
 for(const s of [-1,1]){
  tower(b,-3.56,s*.621,-.69,.374,2.70,pale,verdigris,jade,8);
  tower(b,1.41,s*1.54,1.82,.299,1.72,stone,verdigris,shadow,6);
 }
 b.box(-3.74,0,-.31,.68,1.07,1.84,pale);
 inset(b,-4.10,0,0,.71,1.31,PI,metal);
 inset(b,-4.112,0,0,.545,1.207,PI,shadow);
 profile(b,.29,0,16,[[1.83,1.43,stone],[2.58,1.21,pale],[2.71,1.25,metal],[2.84,.889,stone],
  [3.02,.654,pale],[4.96,.622,pale],[5.24,.748,stone],[5.46,1.019,verdigris],
  [5.51,1.054,pale],[5.62,.878,iron],[6.26,.878,metal],[6.38,1.01,pale],[6.51,.97,pale],
  [6.65,.779,verdigris],[6.79,.356,verdigris]]);
 lights(b,.29,0,3.75,.65,16,.129,.748,verdigris);
 lights(b,.29,0,5.69,.886,16,.236,.526,'#acd5bb');
 each(8,a=>{
  b.tube(...polar(.29,0,.848,a),6.49,.136,0,.66,pale,5);
  b.tube(...polar(.29,0,.649,a),2.828,.133,.079,2.304,stone,5,a);
  inset(b,...polar(.29,0,1.244,a+PI/16),2.015,.207,.445,a+PI/16,metal);
 });
}

function morannon(b){
 const graphite='#4d4744',red='#c76645';
 // Local transverse axis follows the line between the two spurs.
 // The angle in siting.js turns the passage onto the road through the pass.
 b.box(0,0,-1.5,4.09,.49,4.02,charcoal);
 for(const side of [-1,1]){
  // Twin leaves, bands, hinges and a voussoir arch above their meeting.
  for(const hand of [-1,1]){
   b.box(hand*.82,side*.26,-.4,1.601,.081,2.79,'#282728');
   for(let i=0;i<6;i++)b.box(hand*(.077+i*.271),side*.324,-.4,.057,.046,2.837,graphite);
   for(const z of [.416,1.683]){
    b.box(hand*.822,side*.353,z,1.559,.046,.115,ash);
    for(let i=0;i<4;i++)b.box(hand*(.16+i*.383),side*.392,z+.023,.062,.047,.061,iron);
   }
  }
  for(let i=0;i<16;i++){
   const pt=(j,k)=>[cos(PI*j/16)*(1.648+k),side*.408,1.585+sin(PI*j/16)*(.764+k)];
   b.face([pt(i,0),pt(i,.25),pt(i+1,.25),pt(i+1,0)],i%3?graphite:ash);
  }
  const x=2.44*side;
  // Step the outer curtain up into the folds of both mountain spurs.
  // The buried ends are intentional. The last visible step varies with
  // the depth and direction of the rock face on either side of the pass.
  wall(b,x,0,side*4.82,-.67,-1.52,2.24,.89,iron,6);
  for(let k=0;k<6;k++){
   const u=4.82+.53*k,v=-.67-.136*k,top=2.24+.174*k;
   wall(b,side*u,v,side*(u+.55),v-.143,-1.6,top,.89,k%2?graphite:iron,2);
   for(const face of [-1,1]){
    b.box(side*u,v+face*.41,-1.25,.182,.258,top+1.12,graphite);
    b.box(side*u,v+face*.49,top-.33,.224,.335,.167,ash);
   }
  }
  profile(b,x,0,8,[[-1.86,1.26,ash],[.72,1.16,graphite],[1.97,.88,iron],
   [4.13,.77,graphite],[4.42,.98,ash],[4.82,.98,iron],[5.11,.72,graphite]]);
  lights(b,x,0,3.22,.84,8,.18,.60,red);
  each(6,a=>b.tube(...polar(x,0,.84,a),4.80,.24,0,.74,charcoal,4,a));
  b.tube(x,0,4.97,.67,0,1.41,iron,8);
  // The road ascends from Dagorlad but is nearly level behind the gate.
  // Drape each paving stone on the actual road after turning the gate.
  // End the flagstones at the tread width of the adjoining track.
  for(let j=0;j<7;j++){
   const radius=1.44-j*.128,y=side*(.486+.185*j);
   const edge=(row,col)=>[(1.475-.148*row)*(col/4-1),side*(.39+.185*row),0];
   for(let k=0;k<8;k++){
    const p=[edge(j,k),edge(j,k+1),edge(j+1,k+1),edge(j+1,k)];
    b.path(p,(j+k)%3===0?'#77695b':j%2?'#766957':'#6d6354');
   }
   for(const a of [-1,1])if(!(j%2)){
    const top=side<0?.58:.58-.019*j*j;
    b.box(a*(radius+.064),y,-1,.125,.178,top+1,graphite);
    b.tube(a*(radius+.064),y,top,.085,.012,.231,iron,4,PI/4);
   }
  }
  for(const s of [-1,1]){
   b.box(x,s*.89,-.42,.40,.37,3.4,graphite);
   for(let i=0;i<4;i++){
    const u=(3.418+i*.461)*side,v=s*.467-(.32+i*.134);
    b.box(u,v,-.574,.16,.22,2.49,graphite);
    inset(b,u,v+s*.123,1.204,.079,.487,s*PI/2,shadow);
   }
  }
 }
 b.box(0,0,2.44,3.88,.75,.22,ash);
 for(let i=-4;i<=4;i++)b.tube(i*.365,0,2.64,.17,0,.6-(i%2)*.1,iron,4);
}

function dolGuldur(b){
 const mossRock='#716950',charred='#423c35';
 profile(b,0,0,11,[[-1.2,4.52,moss],[.66,3.85,mossRock],[1.08,3.31,ash]]);
 ruins(b,0,0,3.42,.55,.53,[1.91,2.48,2.77,2.11,null,1.36,2.27,1.83,2.32,2.09,2.14,3.08,2.83,2.54,1.83,2.26], [ash,mossRock,'#655850',iron]);
 for(const [x,y,h,r] of [[-2.45,.52,3.96,.79],[-1.54,-1.38,5.17,.77],[.36,-.75,6.48,1.1],[2.27,.79,3.11,.92]]){
  profile(b,x,y,7,[[.8,1.33*r,ash],[h-.79,.72*r,charred],[h-.47,.93*r,mossRock],[h,.82*r,charred]]);
  lights(b,x,y,h-1.51,.86*r,7,.2,.58,'#dc9a44');
  const top=[.73,.42,.35,1.04,.89,.16,.55].map(v=>h+v*r);
  ruins(b,x,y,.81*r,.27*r,h-.03,top,[charred,ash,mossRock,iron]);
 }
 block(b,-.25,1.53,.94,2.52,1.23,1.43,.884,ash,iron,PI+.25,6);
 each(17,(a,i)=>{
  if(Math.abs(a-PI/2)<.38)return;
  const [x,y]=polar(0,0,3.32,a);
  const h=1.479+.754*sin(i*1.173);
  b.tube(x,y,-.55,.37,.14,h+.524,i%2?mossRock:charred,5,a);
  b.tube(x,y,h-.05,.18,0,.353,iron,5,a);
  const [u,v]=polar(0,0,2.611,a);
  block(b,u,v,.82,.729,.574,.587+.437*cos(i*2.7),.386,mossRock,charred,a+PI/2,2);
 });
 for(const s of [-1,1])b.box(s*.66,3.23,.09,.47,.79,2.46,ash);
 b.box(0,3.23,2.24,1.72,.79,.53,mossRock);
 for(let i=0;i<3;i++)inset(b,(i-1)*.34,3.65,2.29,.17,.40,PI/2,iron);
}

// The Hornburg guards the northern way in. The Deeping Wall crosses the
// stream with a low culvert and returns into the far side of the valley.
function helmsDeep(b,ground){
 const stone='#c6b28a',rock='#908267';
 profile(b,-1.92,.17,10,[[-1.85,3.01,ash],[1.42,2.38,rock],[1.97,2.28,stone]]);
 ruins(b,-1.92,.17,2.35,.43,1.30,[3.11,2.80,2.88,2.81,2.72,3.11,2.95,2.90,3.11,3.22,3.08,2.8,2.76,null,3.14,3.34], [stone,sand,stone,rock]);
 tower(b,-2.62,.31,1.71,.768,3.83,limestone,null,slate,12);
 lights(b,-2.62,.31,3.34,.775,12,.083,.301,ash);
 pennant(b,-2.62,.31,5.48,.61,'#345440');
 block(b,-1.26,.83,1.89,1.85,.89,1.09,.51,stone,'#735d4d',-.9,4);
 block(b,-2.678,1.58,1.89,1.423,.614,.952,.355,sand,ash,.36,3);
 each(32,(a,i)=>{
  if(i===26||i===27||i===28)return;
  const [x,y]=polar(-1.92,.17,2.342,a);
  const h=2.724+.074*cos(2.22*i);
  if(i%4===0)b.tube(x,y,.23,.271,.148,h-.122,stone,6);
  else inset(b,x,y,2.142,.092,.331,a,ash);
 });
 // Keep the stone spur locked into the western shoulder of the dale.
 // The gatehouse sits on the end of the ramp above the Deeping-road.
 for(const [x,y,z] of [[-4.04,.23,2.22],[-3.72,1.13,2.27],[-3.42,1.77,2.31]]){
  profile(b,x,y,6,[[-.82,1.1,ash],[z-.42,.74,grayRock],[z,.48,rock]],x);
 }
 for(const x of [-2.055,-.445])tower(b,x,-1.70,-.83,.48,4.24,stone,null,shadow,9);
 b.box(-1.25,-1.78,1.88,1.02,.58,1.33,stone);
 inset(b,-1.25,-2.083,1.97,.747,1.02,-PI/2,shadow);
 inset(b,-1.25,-2.086,1.973,.587,.923,-PI/2,'#674f3d');
 b.box(-1.25,-2.094,1.983,.029,.02,.899,ash);
 for(let i=0;i<3;i++)b.box(-1.25,-1.94,3.18,.155,.20,.223,limestone);
 // Sloping stone causeway with a level landing at the gate. Its last
 // course sinks into the approaching road, away from the watercourse.
 const deck=(u,v,h=0)=>{
  const x=-1.25+u-.875375*v,y=-1.855-3.32*v;
  const road=ground(x*cos(.25)-y*sin(.25),x*sin(.25)+y*cos(.25));
  const w=Math.min(1,Math.max(0,(v-.48)/.52));
  const top=(2.014-1.91*v)*(1-w)+w*(road+.021);
  return [x,y,top+h];
 };
 for(let i=0;i<11;i++){
  const a=i/11,d=(i+1)/11;
  for(const s of [-1,1]){
   const u=s*.388,w=s*.293;
   b.face([deck(0,a),deck(0,d),deck(u,d),deck(u,a)],i%2?sand:stone);
   b.face([deck(u,a,-2.5),deck(u,d,-2.5),deck(u,d,.18),deck(u,a,.18)],i%3?rock:ash);
   b.face([deck(u,a,.18),deck(u,d,.18),deck(w,d,.18),deck(w,a,.18)],limestone);
   b.face([deck(w,a),deck(w,d),deck(w,d,.18),deck(w,a,.18)],stone);
  }
 }
 // The wall walk is recessed behind a crenellated parapet. Its end
 // projects well into the eastern spur, past the last visible merlon.
 wall(b,-.28,-1.01,1.11,-1.01,.832,1.99,.65,rock);
 wall(b,1.09,-1.01,3.82,-1.01,-1.68,1.99,.65,sand);
 wall(b,3.74,-1.01,5.93,.03,-1.93,1.99,.65,stone);
 for(const s of [-1,1]){
  const a=s*.275;
  wall(b,-.28,-1.01+a,3.80,-1.01+a,1.96,2.13,.14,stone,s===-1?11:0);
  wall(b,3.79-.429*a,-1.01+.9*a,5.93-.429*a,.03+.9*a,1.96,2.13,.14,stone,s===-1?7:0);
 }
 // A low, open barrel vault spanning the Deeping-stream.
 for(let i=0;i<10;i++){
  const pt=(j,d,y)=>[.679+d*cos(j*PI/10),y,.558+d*.746*sin(j*PI/10)];
  const near=-.661,far=-1.349;
  for(const y of [near,far])b.face([pt(i,.372,y),pt(i+1,.372,y),pt(i+1,.531,y),pt(i,.531,y)],i%2?limestone:sand);
  b.face([pt(i,.372,near),pt(i,.372,far),pt(i+1,.372,far),pt(i+1,.372,near)],ash);
 }
 b.box(.094,-1.01,-.74,.441,.674,1.578,sand);
 for(const x of [.18,1.171,2.31,3.82]){
  b.box(x,-1.03,-.92,.23,.89,2.91,stone);
  b.box(x,-1.05,1.87,.29,.955,.135,limestone);
 }
 for(const x of [1.32,1.77,2.82,3.27]){
  inset(b,x,-.668,1.31,.13,.47,PI/2,ash);
  inset(b,x,-1.35,1.31,.13,.47,-PI/2,ash);
 }
 b.box(2.31,-1.01,1.81,3.11,.71,.12,rock);
 // Stone steps descend on the sheltered side of the curtain.
 for(let i=0;i<9;i++){
  const top=1.99-.165*i;
  b.box(3.55-.187*i,-.435,-.13,.192,.45,top+.13,rock);
  b.box(3.55-.187*i,-.435,top-.051,.192,.468,.056,limestone);
 }
}

// A ruined circular watchpost on the summit, with rubble in the open
// eastern quadrant. The low ring is intentionally roofless.
function weathertop(b){
 const clay='#917957',cap='#b59e78';
 profile(b,0,0,12,[[-2.85,3.91,ash],[.27,3.53,clay],[.54,3.27,'#817c4b']]);
 const remnant=[.71,.94,1.31,1.2,.89,.73,null,null,.83,1.02,1.27,1.60,1.84,2.17,3.37,2.97,2.89,2.44,1.96,2.32,1.88,1.71,1.35,.91];
 ruins(b,0,0,3.13,.77,.24,remnant,[sand,'#92846b',cap,grey,grayRock],-.7);
 for(const i of [1,3,9,10,12,16,19,21]){
  const a=(i+.5)*turn/remnant.length-.7;
  b.box(...polar(0,0,3.01,a),.08,.72,.52,remnant[i]+.14,clay,a);
 }
 for(let i=0;i<18;i++){
  const a=2.78*i+.54,d=.88+(i*7%11)*.19;
  b.box(...polar(0,0,d,a),.52,.25+.16*(i%3),.31,.10+.12*(i%4),[cap,clay,ash][i%3],.66*i);
 }
 // Broken stones from the watchtower and the scorched ring at its foot.
 each(37,(a,i)=>{
  const [x,y]=polar(0,0,2.378+.481*sin(1.34*i),a);
  b.box(x,y,.457,.183+(i%3)*.094,.157,.181+.112*sin(3.12*i),[clay,ash,cap][i%3],a+.416);
 });
 b.tube(-.21,.33,.51,.69,.56,.14,'#413932',8);
 each(9,(a,i)=>b.box(...polar(-.21,.33,.527,a),.581,.183,.118,.145,i%2?ash:clay,a+.935));
}

// Fragments of the northern capital with a long ruined curtain, a stepped
// breach and the two surviving gables of a hall.
function fornost(b){
 const weathered='#a09377',lichen='#888669';
 profile(b,0,0,10,[[-1.38,4.57,grayRock],[.22,4.22,moss],[.36,3.97,lichen]]);
 ruins(b,0,0,4,.48,-.41,[1.38,.64,1.44,.95,null,null,.74,1.81,1.55,1.44,.76,1.99,2.02,1.77,1.10,1.69,1.51,1.76,.94,.71], [lichen,sand,weathered,ash]);
 for(const [x,y,z] of [[-2.75,.54,3.72],[2.67,-.48,2.03],[-.64,-2.72,4.01]]){
  profile(b,x,y,8,[[.13,1.1,grey],[z-.8,.92,weathered],[z-.61,1.01,ash],[z,.98,grey]]);
  ruins(b,x,y,1,.41,z-.11,[z+.27,z+.46,z+.06,z+.29,z+.74,z+.63,z+.92,z+.44], [sand,weathered,grey,ash]);
  lights(b,x,y,z-1.42,.97,8,.27,.54);
 }
 for(const s of [-1,1]){
  const x=s*1.56;
  b.box(x,.13,.25,.38,2.11,1.43,weathered);
  b.box(x,.12,1.65,.38,1.71,.35,sand);
  b.box(x,.14,1.97,.38,.84,.42,sand);
  for(const t of [-1,1])b.box(s*.84,t*1.12,.29,.4,.4,.99+(s===t?.46:0),grey);
  b.box(s*.79,3.54,.02,.56,.93,1.92,weathered);
 }
 b.box(-.65,-1.22,.28,2.17,.29,1.58,sand);
 arcade(b,-1.491,1.097,.344,1.486,4,.754,[weathered,sand,ash],2);
 arcade(b,-.56,-1.132,.341,1.07,3,.756,[weathered,lichen,ash],1);
 each(29,(a,i)=>{
  const [x,y]=polar(0,0,3.328-.367*sin(i),a);
  b.box(x,y,.296,.233+.144*sin(i),.284,.218+.152*sin(i*4.789),i%2?ash:lichen,a-.452);
 });
 for(let i=0;i<9;i++)b.box(1.02*cos(i*2.6),1.69*sin(i*1.21),.31,.33,.49,.30,i%2?lichen:weathered,i*.8);
}

// Place a building around a local axis without rotating the terrain.
// This also keeps the normals used for sunlight in map coordinates.
function align(mesh,east,south,a){
 const c=cos(a),s=sin(a);
 const xy=(x,y)=>[east+c*x-s*y,south+s*x+c*y];
 return {
  face(poly,color){mesh.face(poly.map(([x,y,z])=>[...xy(x,y),z]),color)},
  box(x,y,z,w,d,h,color,angle=0){mesh.box(...xy(x,y),z,w,d,h,color,angle+a)},
  tube(x,y,z,r0,r1,h,color,n,angle=0){mesh.tube(...xy(x,y),z,r0,r1,h,color,n,angle+a)}
 };
}

// Ruined arcades have open bays. Some of the arches are broken, leaving
// individual stones projecting from the surviving spring of the arch.
function arcade(b,x,y,z,height,count,width,colors,broken=0){
 const r=width*.404,d=width*.148,t=height-r;
 for(let j=0;j<=count;j++){
  const u=x+j*width;
  const h=t*(j===count&&broken ? .52 : 1);
  b.box(u,y,z,width*.197,2*d,h,colors[j%2]);
  b.box(u,y,z+h-.06,width*.241,2.38*d,.073,colors[1]);
  if(j===count)continue;
  const point=(i,radius,side)=>[u+width*.5-radius*cos(i*PI/6),y+side*d,z+t+radius*sin(i*PI/6)];
  for(let i=0;i<6;i++){
   if(j===count-1&&broken&&i>=broken)break;
   const lower=[point(i,r,-1),point(i+1,r,-1),point(i+1,r,1),point(i,r,1)];
   const upper=[point(i,r+.084,-1),point(i+1,r+.084,-1),point(i+1,r+.084,1),point(i,r+.084,1)];
   b.face(lower,colors[2]);b.face(upper,colors[1]);
   for(const k of [0,2])b.face([lower[k],lower[k+1],upper[k+1],upper[k]],colors[i%3===0?1:0]);
   if(j===count-1&&broken&&i===broken-1)b.face([lower[1],upper[1],upper[2],lower[2]],colors[2]);
  }
 }
}

// Osgiliath's ruined districts hug the Anduin on either side of the
// broken crossing. Leave both approaches and the channel itself open.
function osgiliath(mesh){
 const b=align(mesh,0,0,-.209);
 const pale='#ded2b7',worn='#aea492',stone='#928873';
 for(const side of [-1,1]){
  const x=side*2.9;
  b.box(x,0,-1.62,2.44,6.41,2.37,worn);
  b.box(side*1.89,0,-1.55,.44,6.77,2.27,stone);
  for(const s of [-1,1]){
   b.box(side*1.61,s*2.19,-1.34,.27,2.68,2.17,worn);
   b.box(side*1.61,s*2.19,.81,.3,2.73,.099,pale);
   const v=s*(1.71+side*.22);
   // House walls roughly follow the streets north and south.
   for(let j=0;j<4;j++){
    const u=side*(3.46+.33*sin(j*2.2));
    b.box(u,s*(1.04+j*.46),.693,.22,.46,.64+.44*cos(j*2.05),stone);
   }
   for(let j=0;j<8;j++){
    const u=side*(2.05+.175*j),y=s*(2.94+.14*sin(j*.79));
    b.box(u,y,.73,.208,.22,.103+(j*7%5)*.064,j%2?worn:stone,j*.87);
   }
   ruins(b,side*1.97,s*.922,.301,.135,.706,[1.34,1.52,1.64,1.23,.99,1.16,1.44,1.49],[grey,pale,stone],s);
   b.box(side*3.89,v,.68,.145,1.64,1.04,worn);
   for(let j=-1;j<2;j++)inset(b,side*3.968,v+.41*j,1.225,.17,.34,side>0?0:PI,ash);
  }
  arcade(b,x-.92,1.14,.72,1.11,3,.62,[pale,worn,ash],side===1?2:0);
  arcade(b,x-.92,2.69,.72,.92,3,.62,[worn,stone,ash],side===-1?3:0);
  b.box(x-.28,1.14,1.885,1.46,.21,.115,pale);
  ruins(b,x-.22,1.91,.612,.21,.71,[1.36,1.22,.91,.93,.97,1.14,1.52,1.92,1.77,1.46],[worn,pale,stone]);
 }
 // The old tower is gone. One broken drum preserves a high colonnade.
 profile(b,-2.83,-1.88,12,[[.68,1.15,stone],[.86,1.01,pale],[.97,.945,worn],[1.08,.923,pale]]);
 const heights=[1.36,1.22,1.15,1.11,1.52,2.12,2.57,2.9,2.81,2.24,2.16,1.66];
 ruins(b,-2.83,-1.88,.901,.181,1.04,heights,[pale,limestone,worn,stone]);
 each(12,(a,j)=>{
  const [x,y]=polar(-2.83,-1.88,.896,a),h=heights[j];
  b.tube(x,y,1.02,.083,.061,h-1,worn,5);
  b.box(x,y,h,.164,.146,.1,limestone,a);
 });
 for(let i=0;i<3;i++)b.box(-2.74,-.87+i*.126,.71,.64,.159,.285-i*.09,worn);
 // An eastern hall with a roofless wall and empty window arches.
 arcade(b,1.99,-1.07,.71,1.33,3,.622,[pale,worn,ash]);
 b.box(2.917,-1.07,2.106,2.047,.238,.124,worn);
 arcade(b,1.99,-1.07,2.222,.68,3,.622,[pale,worn,ash],2);
 b.box(2.95,-2.754,.72,1.688,.24,1.76,stone);
 for(let j=0;j<4;j++)inset(b,2.323+j*.42,-2.882,1.38,.22,.66,-PI/2,ash);
}

function dolAmroth(b){
 const marine='#4b6273',copper='#607f7f',chalk='#e6e1d3',white='#eae6d3';
 // Sea cliffs, bastions and the small port below the prince's castle.
 profile(b,.03,.13,19,[[-4.2,3.98,grayRock],[-.33,3.72,ash],[.19,3.63,sand],[.38,3.61,limestone]]);
 each(14,(a,i)=>{
  if(sin(a)>.61)return;
  const [x,y]=polar(0,0,3.5,a);
  b.tube(x,y,-4.35,.863,.39,4.384+.26*sin(i*1.56),i%2?'#8f8a7b':'#9e9179',6,a);
 });
 const levels=Array.from({length:24},(_,i)=>i===5?null:1.027+.12*sin(2.31*i));
 ruins(b,0,.09,3.55,.234,.31,levels,[limestone,'#dad6c9','#d6d1c3',sand]);
 each(24,(a,i)=>{
  if(i===5)return;
  a+=PI/24;
  inset(b,...polar(0,.09,3.529,a),.528,.096,.277,a,slate);
  const c=[marine,copper,'#847566','#9e8072','#727374'][i%5];
  block(b,...polar(0,.09,2.952+.086*sin(i),a),.346,.622,.505,.72+.18*sin(2.53*i),.316,chalk,c,a+PI/2,2);
  if(i%4===0){
   const [x,y]=polar(0,.09,3.43,a);
   tower(b,x,y,.164,.25,1.763+.364*cos(i),white,marine,slate,6);
  }
 });
 profile(b,0,-.17,14,[[.341,2.43,sand],[1.41,2.184,limestone],[1.478,2.26,grey],[1.58,2.233,chalk]]);
 for(const [x,y,r,h] of [[-1.94,.104,.343,2.36],[1.83,-.739,.347,2.14],[.31,-2.14,.28,2.59],[-1.42,-1.59,.243,2.173],[1.31,1.348,.321,1.721],[-1.043,1.54,.254,1.592]]){
  tower(b,x,y,1.225,r,h,white,marine);
 }
 // Sea-facing gallery with open arches beneath the princely hall.
 block(b,.058,-.168,1.548,2.778,1.139,1.12,.617,chalk,copper,0,5);
 arcade(b,-1.08,.777,1.522,.756,4,.531,[white,limestone,grey]);
 b.box(-.017,.61,2.352,2.299,.59,.122,white);
 for(const side of [-1,1]){
  block(b,.093+side*1.272,.651,1.553,1.187,.394,.682,.204,chalk,marine,PI/2,3);
  b.tube(side*1.166,-.168,2.707,.254,.198,.618,limestone,8);
  b.tube(side*1.166,-.168,3.325,.241,0,.404,marine,8);
 }
 tower(b,-.508,-.77,1.45,.484,3.163,white);
 pennant(b,-.536,-.727,4.576,.631,'#355d85');
 b.box(.469,3.432,.18,.763,.369,1.142,limestone,-.131);
 inset(b,.49,3.624,.348,.396,.786,PI*.46,shadow);
 for(let i=0;i<5;i++)b.box(.507,3.64+i*.187,-1.834,.53,.195,2.207-i*.094,sand);
}

// Weathered rock buttresses. Offset rings form broken ridges and seams
// of scree. Snow clings only to the ledges and gullies near the crest.
function crag(b,x,y,r,h,seed,snow=true){
 const n=14,shelf=[0,.18,.27,.54,.58,.79,.97],radii=[1.11,1,.831,.66,.54,.296,.074];
 const rock=['#79776f','#767369','#6c6965','#616464','#777670','#72736e','#838076'];
 const drifts=['#d0d0c8','#babfba','#a8adaa','#e0e0d8'];
 let last;
 for(let j=0;j<shelf.length;j++){
  const t=shelf[j],ring=[];
  each(n,(a,i)=>{
   a+=seed;
   const d=r*(radii[j]+.066*cos(i*4.9+j+seed))*(.864+.123*sin(i*2.88-seed)+.08*cos(4.6*i));
   const u=x+d*cos(a)+r*.238*t*cos(seed),v=y+d*sin(a)+r*.231*t*sin(seed);
   ring.push([u,v,j?h*(t+.026*sin(i*2.493+seed)+.036*cos(i*4.73+seed+j)):-2.62]);
  });
  if(last)each(n,(_,i)=>{
   const k=(i+1)%n;
   const light=snow&&(j===6||j===5&&sin(i*4.76)>0);
   b.face([last[i],last[k],ring[i]],light&&j===6?drifts[(i+j)%4]:rock[(i*3+j)%7]);
   b.face([ring[i],last[k],ring[k]],light?drifts[i%4]:rock[(i+j+3)%7]);
  });
  last=ring;
 }
 b.face(last,snow?drifts[0]:ash);
}
function erebor(b){
 // The summit and the Celduin are entirely terrain. The local origin
 // is the sill of the doorway above the outlet of the underground river.
 const dark='#444d54',granite='#808581',cream='#bdbcab',verdigris='#526f6b';
 const leaf='#363739',brass='#ca9b53',glint='#ffce80';
 // A recessed opening, with paired doors in shadow at the back. The
 // stone jambs return into the mountain behind the drawn surface.
 b.box(0,-.466,-.51,2.21,.85,3.54,dark);
 b.box(0,-.027,-.13,1.85,.126,2.66,'#151819');
 for(const s of [-1,1]){
  b.box(s*.35,.063,.17,.664,.076,1.75,leaf);
  for(let j=0;j<4;j++)b.box(s*(.087+j*.16),.111,.176,.038,.042,1.748,verdigris);
  for(const z of [.378,1.06,1.71]){
   b.box(s*.36,.139,z,.62,.042,.058,bronze);
   for(const x of [.139,.537])b.tube(s*x,.173,z+.004,.031,.03,.046,brass,5);
  }
  // Successively wider frames have cut upper corners, with an inset
  // dark line separating the stone courses from the copper moulding.
  for(const [w,z,h,q,y,c] of [
   [.68,1.66,2.07,.091,.331,brass],[.771,1.70,2.16,.144,.386,granite],
   [.915,1.76,2.304,.083,.433,verdigris],[.998,1.804,2.387,.128,.468,cream]
  ]){
   b.box(s*(w+.5*q),y*.5-.045,-.36,q,y+.09,z+.36,c);
   const p=(a,d,v)=>[s*a,v,d];
   const edge=[[w,z],[w-h+z,h],[0,h]];
   const outer=[[w+q,z],[w-h+z+.42*q,h+q],[0,h+q]];
   for(let j=0;j<2;j++){
    const a=edge[j],d=edge[j+1],A=outer[j],D=outer[j+1];
    b.face([p(...a,y),p(...d,y),p(...D,y),p(...A,y)],c);
    b.face([p(...a,y),p(...d,y),p(...d,-.14),p(...a,-.14)],dark);
    b.face([p(...A,y),p(...D,y),p(...D,-.14),p(...A,-.14)],c);
   }
  }
  const x=s*1.214;
  b.box(x,-.64,-1.06,.536,2.25,3.84,granite);
  b.box(x,.423,-.67,.419,.547,3.23,dark);
  b.box(x,.677,-.12,.286,.149,2.49,granite);
  b.box(x,.763,.325,.052,.045,1.778,brass);
  b.box(x,.346,-.556,.608,1.184,1.004,cream);
  b.box(x,.236,2.392,.684,1.157,.163,verdigris);
  b.box(x,-.251,2.555,.557,1.875,.27,cream);
  b.box(x,-.413,2.825,.41,1.841,.186,dark);
  for(const z of [.63,2.11]){
   b.face([[x-.155,.8,z],[x,.8,z-.177],[x+.155,.8,z],[x,.8,z+.177]],brass);
   b.face([[x-.08,.812,z],[x,.812,z-.106],[x+.08,.812,z],[x,.812,z+.106]],verdigris);
  }
  for(let i=0;i<(s<0?4:3);i++){
   const u=s*(1.654+.326*i),v=.19-.24*i,h=2.23-.368*i;
   b.box(u,v-1,-1.41,.379,2,h+1.41,granite);
   b.box(u,v-.947,h-.15,.448,2.147,.18,i%2?cream:ash);
   inset(b,u,v+.012,h-.839,.115,.427,PI/2,shadow);
  }
 }
 b.box(0,-.418,2.52,2.07,1.863,.186,verdigris);
 b.box(0,-.495,2.706,1.786,1.985,.181,granite);
 b.box(0,-.613,2.887,1.31,2.164,.137,cream);
 b.box(0,-.681,3.024,.944,2.271,.111,dark);
 // Faceted keystone over the centre joint of the doors.
 const corners=[[0,.567,2.209],[.206,.567,2.582],[0,.567,2.936],[-.206,.567,2.582]];
 for(let i=0;i<4;i++)b.face([corners[i],corners[(i+1)%4],[.012,.692,2.59]],i%2?brass:glint);
 // Build the bridge as individual open spans. The automatic footings
 // used for ordinary stairs would close the waterway underneath them.
 function slab(y,d,z,h,w,color,x=0){
  const rim=k=>[[x-w/2,y-d/2,k],[x+w/2,y-d/2,k],[x+w/2,y+d/2,k],[x-w/2,y+d/2,k]];
  const top=rim(z),bottom=rim(z-h);
  b.face(top,color);b.face(bottom,dark);
  for(let i=0;i<4;i++){const j=(i+1)%4;b.face([top[i],top[j],bottom[j],bottom[i]],color)}
 }
 // The river passes beneath an eleven-stone arch in the middle of
 // the landing. The central joint of the doors marks its centreline.
 for(const s of [-1,1]){
  b.box(s*.946,1.022,-2.61,.564,1.165,1.686,dark);
  b.box(s*.95,1.655,-2.34,.565,.178,1.07,granite);
  for(let j=0;j<4;j++)b.box(s*.963,1.671,-2.211+.241*j,.559,.169,.217,j%2?granite:grey);
  b.box(s*.949,1.675,-1.296,.578,.232,.111,cream);
 }
 for(let j=0;j<11;j++){
  const stone=(i,y,r)=>{
   const a=PI*i/11;
   return [cos(a)*r,y,-1.286+(.022+r)*sin(a)];
  };
  const p=y=>[stone(j,y,.666),stone(j+1,y,.666),stone(j+1,y,.859),stone(j,y,.859)];
  const front=p(j===5?1.805:1.766),back=p(1.548);
  b.face(front,j===5?cream:j%2?granite:ash);
  for(let k=0;k<3;k++)b.face([front[k],back[k],back[k+1],front[k+1]],dark);
  const spring=i=>[1.23*cos(i*PI/11),1.729,-.346];
  b.face([stone(j,1.729,.855),stone(j+1,1.729,.855),spring(j+1),spring(j)],grey);
  b.face([stone(j,1.548,.666),stone(j+1,1.548,.666),stone(j+1,.354,.666),stone(j,.354,.666)],dark);
 }
 for(const s of [-1,1]){
  b.box(s*1.044,1.648,-1.26,.374,.169,.912,grey);
  b.box(s*.948,1.672,-.22,.55,.192,.189,verdigris);
  b.box(s*.948,1.672,-.031,.574,.217,.092,cream);
 }
 slab(1.327,.692,-.166,.216,1.889,granite,.271);
 slab(1.702,.117,-.156,.116,2.492,cream);
 for(let i=0;i<6;i++){
  const t=i/5;
  slab(.239+t*.745,.154,.246-.302*t,.487-.102*t,1.862-.428*t,i%2?granite:grey);
 }
 // Western steps descend to the dry road at 860.035, 173.042.
 for(let i=0;i<6;i++){
  const x=-.723-i*.104;
  b.box(x,1.267,-1.53,.107,.624,1.263-.102*i,i%2?granite:grey);
 }
 b.box(1.084,1.277,-.185,.235,.596,.394,dark);
 b.box(1.084,1.277,.209,.269,.622,.073,cream);
}
// Only the West-door belongs on the surface. Its face looks across the
// pool, with both holly trees growing on the shore beside the threshold.
function moria(mesh){
 const b=align(mesh,.087,0,PI/2-.117);
 const wall='#48484a',dark='#343842',silver='#c5d3d5',blue='#89adb7';
 crag(b,-1.47,-1.04,1.31,3.257,.54,false);
 crag(b,.33,-1.52,1.724,4.157,4.2,false);
 crag(b,1.414,-1.188,1.305,3.127,3.13,false);
 b.box(0,-.655,-.748,2.214,1.271,3.072,wall);
 b.box(0,-.117,.089,1.742,.339,2.092,dark);
 b.box(0,-.048,-.55,1.937,.822,.711,'#74736d');
 b.box(0,.281,-.813,1.592,.438,.882,grey);
 const crest=1.477;
 for(let i=0;i<16;i++){
  const pt=(j,r)=>[r*cos(PI*j/16),.066,crest+r*sin(PI*j/16)];
  b.face([pt(i,.671),pt(i,.717),pt(i+1,.717),pt(i+1,.671)],silver);
 }
 // Inlaid crown and seven stars on the stone.
 for(let i=0;i<7;i++){
  const a=PI*(i+1)/8;
  const x=.415*cos(a),z=crest+.403*sin(a);
  b.face([[x-.035,.066,z],[x,.066,z+.048],[x+.035,.066,z],[x,.066,z-.048]],silver);
 }
 b.face([[-.235,.066,1.476],[-.186,.066,1.332],[.186,.066,1.332],[.235,.066,1.476]],blue);
 for(let i=-1;i<=1;i++)b.face([[i*.145-.077,.066,1.454],[i*.145,.066,i?1.54:1.605],[i*.145+.077,.066,1.454]],silver);
 for(const s of [-1,1]){
  const x=.694*s;
  b.box(x,.066,.213,.044,.018,1.277,silver);
  b.box(x,.066,.164,.133,.024,.094,blue);
  b.box(x,.066,1.442,.159,.024,.077,silver);
  b.box(.462*s,.064,.276,.024,.017,1.041,blue);
  for(let i=0;i<4;i++){
   const h=.55+i*.19;
   b.face([[.461*s,.069,h],[.276*s,.069,h+.205],[.445*s,.069,h+.079]],silver);
  }
  // Narrow holly crowns set against the much colder rock.
  const u=s*1.167;
  b.tube(u,.348,-1.26,.105,.061,2.147,'#473c32',7);
  each(7,(a,i)=>{
   const [x,y]=polar(u,.348,.168+(i%2)*.074,a);
   const z=.617+.096*(i%3);
   b.tube(x,y,z,.114,.218,.268,'#333f31',6,a);
   b.tube(x,y,z+.266,.218,.057,.408+.11*cos(i*5.87),'#455139',6,a);
  });
  b.tube(u,.351,1.02,.224,.017,.504,'#505937',7);
 }
}

const models=new Map([
 ['Minas Tirith',minasTirith],['Isengard',isengard],['Minas Morgul',morgul],
 ['Barad-dûr',baradDur],['Helm’s Deep',helmsDeep],['Dol Guldur',dolGuldur],
 ['Black Gate',morannon],['Fornost',fornost],['Osgiliath',osgiliath],
 ['Dol Amroth',dolAmroth],['Weathertop',weathertop],['Erebor',erebor],['Moria',moria]
]);
export function citadel(name,b,ground=()=>0){
 const draw=models.get(name);
 if(!draw)return false;
 draw(b,ground);
 return true;
}
