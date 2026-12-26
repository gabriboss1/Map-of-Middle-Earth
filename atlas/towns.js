// Local relief models. +x points east, +y south and +z above the ground.
// Roof ridges, masts, trunks, barrel vaults and even the door furniture
// belong to the same 3D space as the terrain. There are no camera-facing sprites.
const tau=2*Math.PI, {cos,sin}=Math;
const ivory='#d9ccb0', pale='#b9b29f', rock='#837b68', white='#f4ebd8', slate='#58616a';
const tile='#9e6045', chestnut='#764633', reed='#a57b4a', gold='#d5a755', thatch='#b99a61';
const green='#41665c', fir='#304f40', timber='#63432e', beam='#493326', oak='#946e46', glow='#daae72';
const leaf='#78844e', lime='#93a65d', olive='#526537', grass='#899647', dark='#25262b';

// Keep small clusters of buildings in a local coordinate system. This lets
// the same joinery follow a longhouse, a street corner or a curved hillside.
function frame(b,x,y,z,s=1,a=0){
 const c=cos(a),t=sin(a),p=(u,v,h)=>[x+s*(u*c-v*t),y+s*(u*t+v*c),z+s*h];
 return {
  face:(vs,hue)=>b.face(vs.map(v=>p(...v)),hue),
  path:(vs,hue)=>b.path(vs.map(v=>p(...v)),hue),
  tube:(u,v,h,r,q,l,hue,n,k=0)=>b.tube(...p(u,v,h),s*r,s*q,s*l,hue,n,a+k),
  box:(u,v,h,w,d,l,hue,k=0)=>b.box(...p(u,v,h),s*w,s*d,s*l,hue,a+k),
  house:(u,v,h,w,d,l,r,hue,roof,k=0)=>b.house(...p(u,v,h),s*w,s*d,s*l,s*r,hue,roof,a+k)
 };
}
// Flat woodwork and overlap strips sit in the plane of a wall. Use only two
// triangles where a beam is flush with the plaster or timber behind it.
function trim(b,x,y,z,u,h,w,color){
 const r=.5*w/Math.hypot(u-x,h-z),dx=(h-z)*r,dz=(x-u)*r;
 b.face([[x-dx,y,z-dz],[x+dx,y,z+dz],[u+dx,y,h+dz],[u-dx,y,h-dz]],color);
}
function ribbon(b,points,width,hue){
 for(let i=1;i<points.length;i++){
  const [x,y,z]=points[i-1],[u,v,h]=points[i];
  const d=width*.5/Math.hypot(u-x,v-y),dx=(v-y)*d,dy=(x-u)*d;
  if(z>.15||h>.15){
   b.face([[x-dx,y-dy,z],[x+dx,y+dy,z],[u+dx,v+dy,h],[u-dx,v-dy,h]],hue);
   if(i>1)b.tube(x,y,z-.015,.5*width,.5*width,.015,hue,7);
   continue;
  }
  // Sample dirt lanes independently of the level cottage floors.
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)*3));
  const point=(k,s)=>[x+(u-x)*k/n+s*dx,y+(v-y)*k/n+s*dy,0];
  for(let k=0;k<n;k++)b.path([point(k,-1),point(k,1),point(k+1,1),point(k+1,-1)],hue);
  if(i>1)b.path(Array.from({length:8},(_,k)=>[x+width*.5*cos(k*tau/8),y+width*.5*sin(k*tau/8),0]),hue);
 }
}
// A series of elliptical sections. Non-level or asymmetric sections give the
// hulls their sheer, and the grassy roofs a bank that recedes on three sides.
function loft(b,n,sections,colors){
 let last;
 sections.forEach(([x,y,z,rx,ry,rise=0],i)=>{
  const ring=Array.from({length:n},(_,j)=>{
   const a=tau*j/n;
   return [x+rx*cos(a),y+ry*sin(a),z+rise*cos(a)**4];
  });
  if(last)for(let j=0;j<n;j++){
   const k=(j+1)%n, c=colors[i-1];
   b.face([last[j],last[k],ring[k]],c);
   b.face([last[j],ring[k],ring[j]],c);
  }
  if(!i)b.face([...ring].reverse(),colors[0]);
  last=ring;
 });
 b.face(last,colors[colors.length-1]);
}
// Round windows face south and sit just proud of the wall.
function disc(b,x,y,z,r,color,n=12){
 b.face(Array.from({length:n},(_,i)=>[x+r*cos(tau*i/n),y,z+r*sin(tau*i/n)]),color);
}
// Small lobes with irregular silhouettes break a crown into sunlit sprays.
// A deterministic phase keeps the foliage rooted as the camera turns.
function crown(b,x,y,z,r,c){
 const seed=x*6.71-y*3.93+z,pt=(a,h,rad)=>{
  const w=r*rad*(1+.19*sin(5*a+seed));
  return [x+w*cos(a),y+w*.9*sin(a),z+r*(h+.16*cos(a*3+seed))];
 };
 const foot=[x,y,z-.11*r],tip=[x+.14*r*cos(seed),y+.22*r*sin(seed),z+1.35*r];
 for(let i=0;i<6;i++){
  const a=seed+tau*i/6,k=a+tau/6;
  const A=pt(a,.41,.88),B=pt(k,.41,.88),C=pt(a+.4,1,.69),D=pt(k+.4,1,.69);
  b.face([foot,B,A],c);
  b.face([A,B,D,C],c);
  b.face([C,D,tip],c);
 }
 // Smaller fans break up the outer edge, including the autumn trees in
 // the valley. Anchor them to the wood in the model's own coordinates.
 const pigment=parseInt(c.slice(1),16);
 const colours=[-.21,-.09,.086,.173].map(gain=>'#'+[16,8,0].map(shift=>
  Math.min(255,Math.round((pigment>>shift&255)*(1+gain))).toString(16).padStart(2,'0')).join(''));
 for(let i=0;i<24;i++){
  const a=seed+i*2.39996,t=(i+.5)/24,rad=.96*Math.sqrt(1-(2*t-1)**2);
  const branch=pt(a,.14+1.18*t,rad*.57);
  const left=pt(a-.24,.06+1.31*t,rad*.98);
  const right=pt(a+.22,.15+1.25*t,rad*1.04);
  const spray=pt(a,.23+1.24*t,rad*(1.09+.13*sin(i*7.6+seed)));
  b.face([branch,right,left],colours[i%2]);
  b.face([left,right,spray],colours[(i+1)%3+1]);
 }
}
function tree(b,x,y,z,h,c=leaf){
 b.tube(x,y,z-.43*h,.043*h,.016*h,h*1.07,timber,5);
 const alt=c===olive?'#617341':c===leaf?'#647541':c===lime?'#8f9b51':c;
 const phase=x*19+y*3+z;
 for(let i=0;i<3;i++){
  const a=phase+i*tau/3,r=h*(.16+.04*sin(a)),u=x+r*cos(a),v=y+r*sin(a);
  const mid=z+h*(.43+.073*cos(a));
  b.face([[x-.031*h,y,z+h*.26],[x+.031*h,y,z+h*.26],[u+.023*h,v,mid+h*.14],[u-.023*h,v,mid+h*.14]],timber);
  crown(b,u,v,mid,.228*h,i===1?c:alt);
 }
 crown(b,x-.023*h,y+.016*h,z+.59*h,.284*h,c);
}
function pine(b,x,y,z,h){
 b.tube(x,y,z,h*.045,h*.025,h*.54,timber,5);
 for(let i=0;i<4;i++){
  const k=.16+i*.166;
  b.tube(x,y,z+h*k,(.236-.042*i)*h,0,(.46-.032*i)*h,[fir,'#365841','#426644','#526d46'][i],8,.9*i);
 }
}
function chimney(b,x,y,z,h=.95){
 b.box(x,y,z,.33,.36,h,'#856049');
 b.box(x,y,z+h-.09,.4,.43,.13,'#6a4736');
 b.box(x,y,z+h+.05,.24,.25,.014,'#392b23');
}
function cottage(b,x,y,z,s,roof,a=0,wall=ivory,stack=false){
 const f=frame(b,x,y,z,s,a),k=.98+.11*sin(x*9+y*17),cap=roof===slate?.68:.84;
 f.box(0,0,-.17,1.8,1.24,k+.17,wall);
 if(z<.13)f.box(0,0,-1.28,1.83,1.254,1.347,rock);
 for(const side of [-1,1]){
  const end=.903*side,edge=.63*side;
  f.face([[end,-.62,k],[end,.62,k],[end,0,k+cap]],wall);
  f.face([[end,-.123,k],[end,.123,k],[end,.123,k+.32],[end,-.123,k+.32]],beam);
  f.face([[-1,edge*1.16,k-.13],[1,edge*1.16,k-.13],[1,0,k+cap],[-1,0,k+cap]],roof);
  trim(f,-1,edge*1.16,k-.13,1,k-.13,.11,timber);
  trim(f,-.91,edge,k*.1,.91,k*.1,.2,rock);
  for(const u of [-.84,.84]){
   trim(f,u,edge,0,u,k,.07,timber);
   trim(f,u*.53,edge,k*.35,u*.53,k*.76,.28,beam);
   trim(f,u*.53,side*.645,k*.4,u*.53,k*.67,.18,side*u>0?glow:slate);
  }
  trim(f,0,edge,0,0,k*.73,.34,timber);
 }
 if(stack)chimney(f,-.55,.14,k+.19,cap+.32);
}
function flag(b,x,y,z,h,color){
 b.tube(x,y,z,.04,.027,h,timber,5);
 const tip=[x+.99,y+.08,z+h-.36];
 const upper=[x+.4,y-.11,z+h+.04],lower=[x+.4,y-.11,z+h-.41];
 b.face([[x,y,z+h],[x,y,z+h-.45],lower,upper],color);
 b.face([upper,lower,tip],color);
}

// A turf bank, cut back for the front wall. The grass slopes all the way
// down at the sides and back, while a broad earthen lip shades the windows.
function hole(b,x,y,z,s,door,ground){
 const f=frame(b,x,y,z,s),n=18;
 f.box(0,-.91,-1.07,5.11,2.52,1.043,olive);
 let last;
 for(const [w,d,h,front,c] of [[4.21,3.04,-.13,.14,olive],[3.5,2.47,.72,.07,'#6e803c'],
  [2.83,2.16,1.76,.08,leaf],[2.67,2.04,1.97,.41,leaf],[2.28,1.73,2.3,.19,grass],[1.37,1,2.47,-.6,'#8c9853']]){
  const ring=Array.from({length:n},(_,i)=>{
   const a=tau*i/n,rx=w*cos(a)*(1+.04*cos(a*7));
   const ry=Math.min(front,-1.34+d*sin(a));
   // The sod rolls downhill at the flanks, while the doorway and
   // lintels retain level sills.
   const bank=ground&&h<1?Math.min(0,(ground(x+rx*s,y+ry*s)-z)/s):0;
   const edge=Math.min(1,Math.max(0,Math.abs(rx)-2.08,-ry-.51));
   return [rx,ry,h+edge*bank*(h<0?1:.49)+(ry<-.2?.14*sin(a*3+1):.03*cos(a*5))];
  });
  // Extend the turf bank into the hillside as well as the doorway.
  if(!last)last=ring.map(([u,v])=>[u*1.04,v*1.035,Math.min(-3.15,ground?(ground(x+u*s,y+v*s)-z)/s-.72:-3.15)]);
  for(let i=0;i<n;i++){
   const j=(i+1)%n;
   f.face([last[i],last[j],ring[j],ring[i]],c);
  }
  last=ring;
 }
 f.face(last,'#89954e');
 f.box(0,-.22,-.13,4.59,.77,1.88,'#c3ab80');
 f.box(0,.15,1.59,4.72,.24,.14,timber);
 for(const u of [-2.25,-1.04,1.04,2.25])trim(f,u,.188,0,u,1.64,.12,timber);
 for(const [r,v,c] of [[.941,.28,beam],[.838,.3,'#bf8e4e'],[.776,.33,door],[.087,.39,'#e1ba5c']])
  disc(f,0,v,.92,r,c,20);
 for(let i=-3;i<=3;i++){
  const u=i*.194+.089,h=Math.sqrt(.759**2-u*u);
  trim(f,u,.342,.92-h,u,.92+h,.023,'#243c30');
 }
 for(const u of [-1.62,1.62]){
  disc(f,u,.21,.94,.421,beam);
  disc(f,u,.23,.94,.334,'#b08756');
  for(const sign of [-1,1])trim(f,u+.127*sign,.25,.64,u+.127*sign,1.24,.037,timber);
  trim(f,u-.33,.26,.935,u+.33,.935,.052,timber);
  f.box(u,.3,.44,.99,.33,.083,timber);
 }
 for(let i=0;i<3;i++)f.box(.035*i,.46+.32*i,-.05,1.34-i*.054,.34,.21-.055*i,pale);
}
function fence(b,x,y,length,a=0){
 const f=frame(b,x,y,0,1,a),n=Math.ceil(length/.89);
 for(let i=0;i<=n;i++)f.box(length*i/n,0,-.47,.092,.105,1.01+.04*sin(i*2),timber);
 for(const h of [.16,.39])f.box(length/2,.045,h,length,.075,.09,oak);
}
// Mixed shrubs and flowers in a garden bed, with small gaps at either end.
function border(b,x,y,n){
 for(let i=0;i<n;i++){
  const u=x+i*.31,v=y+.135*sin(i*14+x),r=.18+.104*sin(i*47+y)**2;
  crown(b,u,v,-.033,r,i%2?olive:leaf);
  for(let k=0;k<2;k++){
   const h=r*(1.12+.32*k);
   const c=[ivory,'#bc6845',thatch,'#d7c77f'][(i*3+k)%4],a=u+.096*k,w=v+.102*sin(i);
   b.face([[a-.09,w+.03,h],[a,w+.09,h-.04],[a+.09,w-.03,h],[a,w-.09,h+.06]],c);
  }
 }
}
function shire(b,alone){
 const s=alone?1.08:.764,x=alone?.04:-.08;
 const f=frame(b,x,.68,0,s);
 hole(f,0,0,0,1,'#2e6348');
 chimney(f,-1.53,-1.06,1.57,1.64);
 chimney(f,1.7,-1.95,1.47,1.31);
 tree(f,.48,-1.87,2.29,2.01,olive);
 crown(f,1.16,-1.86,3.54,.66,leaf);
 crown(f,-.17,-2.14,3.64,.58,lime);
 for(const sign of [-1,1]){
  const u=sign*2.39;
  crown(f,u,.34,.04,.47,leaf);
  crown(f,u+sign*.46,.69,.01,.32,olive);
  border(f,sign<0?-2.49:1.04,.93,6);
  fence(f,sign*.67,1.97,2.47,sign>0?-.18:Math.PI+.19);
 }
 ribbon(f,[[.064,1.2,.049],[.07,1.93,.032],[.32,2.49,.018]],.88,'#b7a17b');
 if(alone){
  for(const x of [-3.23,3.31])tree(b,x,-2.64,-.03,1.98,leaf);
  return;
 }
 ribbon(b,[[.096,1.92,.025],[.32,2.48,.025],[2.76,2.79,.019],[4.18,2.59,.015]],.47,'#b49d79');
 ribbon(b,[[-3.79,2,.017],[-2.58,2.43,.017],[.28,2.48,.021]],.36,'#b49d79');
 // Smaller cottages clustered along the two approaches to the Hill.
 for(const side of [-1,1]){
  for(const [u,v] of [[3.31,.43],[2.6,-.26],[1.6,-2.61],[1.15,-3.02]])
   crown(b,side*u,v,.018,.49+.18*sin(u*8),u<2?leaf:olive);
  const c=side<0?reed:chestnut;
  cottage(b,3.62*side,-.72,0,.81,c,side*.6,ivory,true);
  cottage(b,2.74*side,-2.28,0,.66,slate,-side*.27);
  cottage(b,3.44*side,1.28,0,.65,thatch,side*.29);
  tree(b,4.22*side,-2.12,0,1.97+side*.37,side<0?leaf:olive);
 }
 tree(b,2.31,1.98,0,1.54,olive);
}
// Inn with a half-timbered upper storey and a hanging sign.
function inn(b,roof,s=1){
 const beamwork=(x,z,w,h)=>b.box(x*s,.99*s,z*s,w*s,.11*s,h*s,timber);
 b.house(0,-.34*s,0,4.6*s,2.54*s,2.21*s,1.38*s,ivory,roof);
 beamwork(0,.93,4.7,.16);beamwork(0,2.05,4.7,.14);
 for(let i=-2;i<=2;i++)beamwork(i,0,.11,2.16);
 for(const i of [-1.5,-.5,.5,1.5]){
  beamwork(i,1.32,.56,.56);
  b.box(i*s,1.06*s,1.39*s,.43*s,.06*s,.41*s,glow);
 }
 beamwork(-.5,0,.62,1);
 b.house(1.54*s,-.21*s,0,3.71*s,1.6*s,2.47*s,1.31*s,ivory,roof,tau/4);
 b.box(1.55*s,1.68*s,1.29*s,.7*s,.14*s,.78*s,timber);
 b.box(1.55*s,1.77*s,1.42*s,.52*s,.1*s,.54*s,glow);
 chimney(b,-1.41*s,-.61*s,2.51*s,1.68*s);
 b.box(-.87*s,1.59*s,1.74*s,.12*s,1.38*s,.14*s,beam);
 b.box(-.87*s,2.15*s,1.02*s,.88*s,.15*s,.7*s,green);
 disc(b,-.87*s,2.24*s,1.37*s,.21*s,ivory,8);
 const f=frame(b,0,0,0,s);
 for(const [y,x,z] of [[1.661,1.54,2.46],[-2.092,1.54,2.46]]){
  trim(f,x-.812,y,z,x+.812,z,.124,timber);
  trim(f,x,y,z,x,z+1.23,.093,timber);
  for(const side of [-1,1]){
   trim(f,x+.81*side,y,z,x,y>0?3.77:3.71,.105,timber);
   trim(f,x+.46*side,y,z,x+.46*side,z+.557,.091,oak);
  }
  trim(f,x,y,.07,x,1.09,.61,beam);
 }
 for(const side of [-1,1]){
  const e=frame(f,side*2.321,-.34,0,1,-side*tau/4);
  for(const u of [-1.19,-.57,.57,1.19])trim(e,u,0,0,u,2.21,.095,timber);
  for(const h of [.97,2.14])trim(e,-1.27,0,h,1.27,h,.14,timber);
  for(const u of [-.339,.339])trim(e,u,0,1.27,u,1.83,.47,beam);
  trim(e,-1.23,0,2.16,0,3.52,.097,timber);
  trim(e,1.23,0,2.16,0,3.52,.097,timber);
  trim(e,0,0,2.13,0,3.52,.13,timber);
 }
 for(const x of [-1.88,-.96,-.09,.83,1.73]){
  trim(f,x,-1.62,0,x,2.17,.094,timber);
  trim(f,x+.27,-1.625,1.18,x+.27,1.83,.29,beam);
 }
 trim(f,-2.28,-1.62,.93,2.28,.93,.138,timber);
 for(const x of [-1.47,-.28]){
  f.house(x,.52,2.36,.91,.71,.467,.36,ivory,roof,tau/4);
  trim(f,x,.994,2.438,x,2.792,.33,beam);
  trim(f,x,1,2.52,x,2.72,.23,glow);
 }
 f.box(-.49,1.14,0,1.17,.49,.11,pale);
}
function bree(b){
 // The Old Road winds through the hedge to the inn yard. Narrower outbuildings
 // sit on the back of the plots and leave a view through both town gates.
 ribbon(b,[[-.16,4.96,.033],[.04,3.3,.037],[1.68,2.46,.035],[3.46,1.56,.03],[4.67,.42,.02]],.86,'#ab9269');
 ribbon(b,[[.04,3.3,.028],[-1.28,2.47,.026],[-2.81,.06,.021]],.56,'#ac966c');
 inn(b,chestnut,.971);
 for(const [i,[x,y,a]] of [[-3.4,-1.5,-.91],[-1.4,-3.4,-.31],[.92,-3.6,.19],[3.3,-1.83,.89],
  [3.58,-.16,1.45],[2.46,3.33,-.77],[-2.65,3,.43],[-3.97,.78,1.6],
  [-1.23,3.53,.39],[1.46,3.93,-.33],[2.11,-2.91,.54],[-2.68,-2.88,-.44]].entries()){
  cottage(b,x,y,0,i<8?.81+.09*(i%3):.58,[tile,reed,slate,chestnut][i%4],a,ivory,i%3===0);
 }
 for(const [x,y,c] of [[-3.26,1.73,olive],[2.64,-3.36,leaf],[-2.93,-2.76,leaf],[3.12,2.41,olive]])tree(b,x,y,0,2.46,c);
 for(let i=1;i<18;i++){
  if(i===4)continue;
  const a=i*tau/18, r=4.78+.12*cos(3*a);
  const x=r*sin(a),y=r*cos(a);
  b.box(x,y,-.09,1.79,.396,.61+.073*sin(i*8),olive,-a);
  if(i%3===1)crown(b,x,y,.23,.44,leaf);
 }
 for(const [x,y,a] of [[0,4.67,0],[4.52,.83,-1.39]]){
  const g=frame(b,x,y,0,1,a);
  for(const s of [-1,1])g.box(s*.66,0,-.12,.172,.181,1.16,timber);
  g.house(.998,-.03,-.05,.86,.848,.871,.45,timber,slate);
  g.box(0,0,.91,1.48,.184,.131,oak);
 }
}

// Elven towers have recurved, overhanging roofs, lanterns and bright finials.
function spire(b,x,y,z,r,h,roof=green){
 b.tube(x,y,z,r*.83,r*.65,h*.54,ivory,8);
 b.tube(x,y,z+.54*h,r*.72,r,.055*h,pale,8);
 b.tube(x,y,z+.595*h,r*.81,r*.81,h*.145,slate,8);
 for(let i=0;i<6;i++)b.tube(x+r*.75*cos(i*tau/6),y+r*.75*sin(i*tau/6),z+h*.59,r*.13,r*.11,h*.16,white,4);
 b.tube(x,y,z+.74*h,r*1.16,r*.51,.081*h,roof,8);
 b.tube(x,y,z+.821*h,r*.51,r*.055,.18*h,roof,8);
 b.tube(x,y,z+h,r*.103,.015,.07*h,gold,5);
}
function arcade(b,x,y,z,length){
 // A row of paired lancets along the south loggia.
 for(let i=0;i<5;i++){
  const px=x-length*.4+i*length*.2,w=length*.078;
  b.face([[px-w,y,z],[px-w,y,z+.86],[px,y,z+1.23],[px+w,y,z+.86],[px+w,y,z]],slate);
  b.face([[px-.042,y+.018,z],[px-.042,y+.018,z+1],[px+.042,y+.018,z+1],[px+.042,y+.018,z]],pale);
 }
}
function rivendell(b){
 // Twin cliffs flank a gorge, with a low, gently rising arch to the house.
 loft(b,13,[[0,-1.34,-1.05,4.58,2.85],[0,-1.34,.17,4.33,2.65],[.18,-1.5,.87,3.98,2.46],[.11,-1.4,1.3,3.82,2.41]],[rock,'#917f69','#a59879']);
 b.house(0,-1.15,1.24,5.25,2.11,1.63,1.26,ivory,'#567c70');
 arcade(b,0,-.076,1.5,4.64);
 b.box(0,.01,1.35,5.15,.42,.15,white);
 b.box(0,-1.15,4.08,5.65,.15,.13,gold);
 b.house(.12,-1.19,1.3,3.44,1.72,2.11,1.53,white,green,tau/4);
 disc(b,.12,.55,3.39,.45,slate);
 disc(b,.12,.57,3.39,.32,glow);
 spire(b,-2.62,-.68,1.13,.77,4.52);
 spire(b,2.32,-1.83,1.19,.67,5.21);
 spire(b,3.22,.84,0,.54,3.98);
 for(const [x,y,z,h,c] of [[-3.54,1.34,0,3.65,'#a76b3e'],[3.17,2.23,0,2.75,'#bf8641'],[-1.88,-3.11,.7,3.61,olive]])
  tree(b,x,y,z,h,c);
 // The curved arcade carries its own sloping stone deck and parapets.
 const arch=(t,side,height)=>[-3.02+6.03*t,1.16+4.29*t*(1-t)+side*.36,.82+3.26*t*(1-t)+height];
 for(let i=0;i<12;i++){
  const a=i/12,k=(i+1)/12;
  b.face([arch(a,-1,.01),arch(a,1,.01),arch(k,1,.01),arch(k,-1,.01)],pale);
  for(const s of [-1,1]){
   const under=t=>-.68+.5*Math.sin(Math.PI*((t*3)%1));
   b.face([arch(a,s,0),arch(a,s,under(a)),arch(k,s,under(k)),arch(k,s,0)],ivory);
   b.face([arch(a,s,.09),arch(a,s,.167),arch(k,s,.167),arch(k,s,.09)],white);
   b.box(...arch(a,s,0),.061,.066,.181,ivory);
  }
  if(i%4===0)b.tube(...arch(a,0,-1.62),.276,.371,1.14,rock,7);
 }
 b.tube(...arch(1,0,-1.62),.276,.371,1.14,rock,7);
 for(const side of [-1,1]){
  const x=side*3.015;
  b.box(x,1.16,-1.02,.656,.86,1.844,rock);
  for(let i=0;i<8;i++){
   const h=.83-.105*i;
   b.box(x+side*(.35+.163*i),1.16,-1.17,.185,.747,h+1.17,pale);
  }
 }
 b.box(0,1.13,1.32,.81,2.1,.17,pale);
 for(const side of [-1,1]){
  const rear=frame(b,0,-2.221,1.521,1,Math.PI);
  if(side===-1)arcade(rear,0,0,0,4.73);
  for(const u of [.551,1.309,2.01]){
   b.house(side*u,-.29,3.027,1.007,.591,.336,.462,ivory,green,tau/4);
   trim(b,side*u,.227,3.061,side*u,3.382,.248,slate);
  }
  b.house(side*1.76,-2.679,1.213,1.414,1.12,1.03,.74,pale,green,tau/4);
  tree(b,side*3.76,-2.466,.02,2.583,side<0?'#976337':olive);
 }
}
function mallorn(b){
 const stands=[[-2.89,-1.43,4.1],[2.54,-1.67,4.68],[2.88,1.49,3.11],[-1.85,2.33,2.53],[0,-.27,5.29]];
 for(const [i,[x,y,h]] of stands.entries()){
  const hue=['#a68530','#b09b36','#bf963c','#b69238','#d4b852'][i];
  b.tube(x,y,0,.426,.184,h,'#aaa389',8);
  for(let j=0;j<5;j++){
   const a=j*tau/5,d=j%2?.83:1.04;
   const limb=frame(b,x,y,0,1,a);
   limb.face([[.15,-.21,h*.45],[.24,.19,h*.45],[d,.11,h-.22],[d,-.11,h-.22]],pale);
  }
  b.tube(x,y,h-.56,.26,1.19,.45,timber,9);
  b.tube(x,y,h-.12,1.22,1.26,.15,reed,9);
  b.tube(x,y,h+.03,.73,.68,.73,ivory,7);
  b.tube(x,y,h+.76,1.04,.08,.51,green,7);
  crown(b,x+.05,y-.63,h+.86,1.42,hue);
  crown(b,x-.92,y+.07,h+.45,.94,hue);
  for(let j=0;j<4;j++){
   const a=j*tau/4+i;
   crown(b,x+1.02*cos(a),y+.92*sin(a),h+.62+.36*cos(a*3),.756,j%2?hue:'#ad923b');
  }
  if(i!==4){
   const [u,v,w]=stands[(i+1)%4],z=h-.51,q=w-.51;
   const deck=t=>[x+t*(u-x),y+t*(v-y),z+t*(q-z)-.86*t*(1-t)];
   for(let j=0;j<4;j++){
    const [x0,y0,z0]=deck(j/4),[x1,y1,z1]=deck((j+1)/4);
    b.box((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,Math.hypot(x1-x0,y1-y0)+.03,.34,.14,oak,Math.atan2(y1-y0,x1-x0));
   }
  }
 }
}
// The Golden Hall looks north over the plain. The louver sits above
// the central hearth, with clerestory openings along the eastern eave.
function longhouse(b,z,royal){
 const paint=royal?'#dcae52':thatch,edge=royal?'#ad7f3a':'#866136';
 const f=royal?frame(b,0,0,z,1,Math.PI):frame(b,0,0,z);
 f.box(0,-.7,-.07,3.98,5.02,.37,rock);
 f.box(0,-.7,.3,4.1,5.18,.12,pale);
 f.box(0,-.98,.42,3.16,4.22,1.52,oak);
 for(const side of [-1,1]){
  const y=side>0?1.14:-3.1,q=side*.035;
  f.face([[-1.59,y,1.91],[1.59,y,1.91],[0,y,3.45]],timber);
  for(const x of [-1.52,-.96,-.56,.56,.96,1.52]){
   trim(f,x,y+q,.41,x,2.04,.13,timber);
   trim(f,x,y+q*1.1,1.85,x,2.06,.19,edge);
  }
  trim(f,-1.7,y+q,1.95,1.7,1.95,.18,edge);
  for(const sign of [-1,1]){
   trim(f,sign*1.77,y+q,1.74,0,3.47,.14,edge);
   trim(f,sign*.91,y+q,1.98,0,2.77,.099,oak);
  }
  // The roof is layered to catch the light along the thatch and bargeboards.
  const e=side*1.82;
  f.face([[e,-3.39,1.78],[e,1.59,1.78],[0,1.59,3.53],[0,-3.39,3.53]],paint);
  f.box(e,-.9,1.64,.077,5,.155,edge);
  for(const v of [-3.4,1.594]){
   trim(f,e,v,1.71,-side*.26,3.74,.117,edge);
   trim(f,side*1.43,v,1.95,0,3.329,.068,oak);
   if(royal)trim(f,-side*.217,v,3.691,-side*.399,3.66,.102,gold);
  }
  for(let i=0;i<6;i++){
   const h=-3.02+i*.82;
   f.box(side*1.594,h,.42,.113,.11,1.48,timber);
   if(i<5&&(!royal||side<0)){
    const X=side*1.59;
    f.face([[X,h+.15,1.26],[X,h+.65,1.26],[X,h+.65,1.62],[X,h+.15,1.62]],beam);
    const Y=side*1.61;
    f.face([[Y,h+.22,1.33],[Y,h+.58,1.33],[Y,h+.58,1.52],[Y,h+.22,1.52]],glow);
   }
  }
  f.box(side*1.27,1.46,.38,.76,.44,.28,pale);
 }
 f.box(0,-.91,3.48,.142,5.17,.142,edge);
 f.box(0,-.96,3.18,.75,1.17,.63,beam);
 f.house(0,-.96,3.78,1.41,.961,.06,.36,oak,paint,tau/4);
 for(const x of [-.35,.35])for(const y of [-1.55,-.97,-.39])f.box(x,y,3.25,.09,.08,.51,edge);
 f.box(0,1.18,.42,1.02,.11,1.45,beam);
 for(const side of [-1,1]){
  trim(f,.24*side,1.25,.46,.24*side,1.78,.42,timber);
  for(const z of [.61,1.53])trim(f,side*.457,1.27,z,side*.162,z,.062,edge);
 }
 for(let i=0;i<5;i++)f.box(0,1.94+i*.243,-.14-i*.081,1.84,.249,.46,pale);
 if(royal)flag(f,.01,1.48,3.4,1.18,green);
}
function edoras(b){
 // The rampart follows the lower shoulder of the hill. Leave the north
 // section open for the stair rising to the green terrace and stone steps.
 // Shape the bank and the timberwork from one outline, so neither floats
 // away from the other as the palisade rises and falls over the shoulder.
 const trace=i=>{
  const a=(i-.5)*tau/26;
  const r=4.28+(.31*sin(a*3)+.19*cos(a*5)-.16*sin(a*4))*Math.abs(sin(a));
  return [r*sin(a),.19-(r+.23)*cos(a),(i===0||i===1)?.177:.653+.16*cos(a*3+.68)];
 };
 let previous;
 for(const [w,z,v,c] of [[.923,-2.36,0,rock],[1.019,-1.01,0,'#817953'],[1.066,-.17,.23,'#7d8249'],
   [1,0,1,'#898a4c'],[.93,.77,.3,'#878549'],[.58,1.014,0,'#969550'],[.495,1.74,0,'#788143'],[.44,1.83,0,'#a2a360']]){
  const ring=Array.from({length:26},(_,i)=>{
   const [x,y,h]=trace(i);
   // Cut the turf under the flight of steps between the gate towers.
   const Y=y*w+.31*(1-w),level=z+h*v;
   const notch=Y< -4.4?-1.12:1.52+.55*(Y+2.04);
   return [x*w,Y,i>1?level:Math.min(level,notch)];
  });
  if(previous)for(let i=0;i<26;i++){
   const j=(i+1)%26;
   b.face([previous[i],previous[j],ring[j],ring[i]],c);
  }
  previous=ring;
 }
 b.face(previous,'#a2a360');
 longhouse(frame(b,0,.217,1.785,.692),0,true);
 const road=Array.from({length:25},(_,i)=>[2.62*sin(tau*i/24),.21-2.67*cos(tau*i/24),1.041]);
 for(let i=1;i<road.length;i++)ribbon(b,[road[i-1],road[i]],.45,'#ae966b');
 for(let i=0;i<12;i++){
  const a=(i+.5)*tau/12;
  if(i===0||i===11)continue;
  const [u,v]=trace(a*26/tau+.5);
  const r=Math.min(3.21+.231*cos(i*27),Math.hypot(u,v-.19)-.776);
  const x=r*sin(a),y=.16-r*cos(a);
  cottage(b,x,y,.96,.68+.102*cos(i*7),[reed,thatch,chestnut,reed][i%4],a+.31*sin(i),i%2?oak:'#b69364');
 }
 for(let i=1;i<26;i++){
  const [x,y,q]=trace(i),[u,v,p]=trace((i+1)%26);
  const a=Math.atan2(v-y,u-x),len=Math.hypot(u-x,v-y);
  const f=frame(b,(x+u)*.5,(y+v)*.5,0,1,a),h=(p+q)*.5+.677+.061*sin(i*7);
  f.box(0,0,.32,len+.074,.166,h-.32,'#73573d');
  trim(f,-len*.5,-.086,h-.04,len*.5,h-.04,.087,oak);
  trim(f,-len*.5,-.088,.45,-len*.5,h+.092,.103,timber);
  for(const t of [-.26,0,.26])trim(f,t*len,-.087,.58,t*len,h-.097,.036,timber);
 }
 for(const side of [-1,1]){
  const x=.862*side;
  gateTower(b,x,-4.066);
  // A pair of small houses just behind the gate.
  cottage(b,1.45*side,-2.62,.94,.561,reed,-side*.54,oak);
 }
 for(let i=0;i<9;i++)b.box(0,-2.04-i*.257,1.415-i*.146,1.04,.274,.32,i%3?pale:'#ac9f85');
 b.box(0,-1.828,1.44,1.04,.212,.405,pale);
 b.box(0,-4.07,1.69,1.28,.45,.16,timber);
}
function gateTower(b,x,y){
 b.box(x,y,.23,.736,.724,1.46,timber);
 b.box(x,y,1.61,.918,.83,.146,oak);
 b.box(x,y,1.76,.66,.68,.394,beam);
 b.tube(x,y,2.15,.793,.02,.57,reed,4,Math.PI/4);
 for(const side of [-1,1])b.box(x+side*.297,y-.341,1.72,.079,.084,.44,oak);
}
function beorn(b){
 longhouse(b,0,false);
 for(let i=1;i<15;i++){
  const a=i*tau/15;
  b.box(4.44*sin(a),4.44*cos(a),0,1.93,.77,1.21,olive,-a);
 }
 for(const [x,y] of [[-3,1.62],[-2.94,-.56],[2.77,-1.55]])pine(b,x,y,0,3.46);
 for(const y of [.35,1.46,2.55]){
  b.tube(2.49,y,0,.45,.39,.7,reed,8);
  b.tube(2.49,y,.7,.39,.13,.28,thatch,8);
 }
}

// A cedar hull, high prow and stern, and a triangular sail broken into
// four changing planes to catch light across its belly.
function ship(b,x,y,pelargir){
 const sail=pelargir?'#423e3d':white;
 loft(b,10,[[x,y,.03,1.96,.37,.09],[x,y,.47,2.52,.62,.44],[x,y,.53,2.58,.63,.54]],[pelargir?timber:oak,reed]);
 b.tube(x,y,.44,.087,.047,3.8,timber,6);
 b.box(x+.32,y,.93,3.29,.1,.11,oak);
 const peak=[x+.11,y,3.93], foot=[[x-.93,y,1],[x-.2,y+.46,.88],[x+.67,y+.64,.91],[x+1.49,y+.58,1.08],[x+2.01,y+.18,1.33]];
 for(let i=1;i<foot.length;i++)b.face([peak,foot[i-1],foot[i]],sail);
 b.face([[x-.09,y,3.72],[x-1.11,y,.94],[x-2.28,y,1.11]],pelargir?slate:'#ede4c4');
 for(const side of [-1,1]){
  const end=side*2.39+x;
  trim(b,x,y-.06,3.87,end,1,.038,timber);
  b.tube(end,y,.87,.08,.04,.579,oak,5);
  for(let i=-1;i<2;i++){
   const k=i*.85;
   trim(b,k+x,y+.579*side,.23,k+x,.476,.093,beam);
  }
 }
 flag(b,x,y,3.92,.53,pelargir?tile:green);
}
function port(b,pelargir=false){
 b.box(0,-1.62,-.09,7.92,3.51,.94,pale);
 b.box(0,.15,.69,8.35,.55,.31,ivory);
 for(const side of [-1,1]){
  b.box(3.75*side,1.64,.01,.79,3.66,.84,pale);
  b.box(3.75*side,1.64,.84,.96,3.67,.17,ivory);
  if(pelargir){
   b.box(3.75*side,3.01,.92,1.12,1.1,1.55,ivory);
   b.tube(3.75*side,3.01,2.44,1,.04,.94,tile,4,.79);
  }else{
   b.tube(3.75*side,3,.97,.45,.28,.96,ivory,8);
   b.tube(3.75*side,3,1.92,.26,.1,.59,gold,6);
  }
 }
 if(pelargir){
  for(let i=0;i<5;i++){
   cottage(b,-3+i*1.52,-.72,.84,.81,[tile,slate,chestnut][i%3]);
   cottage(b,-3+i*1.52,-2.36,.84,1.04,[slate,tile,chestnut][i%3],tau/4);
  }
  b.box(-1.51,-2.65,.85,1.65,1.45,3.19,pale);
  b.tube(-1.51,-2.65,4.04,1.41,.03,1.42,tile,4,.79);
 }else{
  b.house(.12,-1.23,.84,5.01,2.1,1.42,1.23,white,'#567c70');
  arcade(b,.12,-.16,.98,4.83);
  spire(b,-2.72,-1.97,.8,.86,5.51);
  spire(b,2.66,-1.42,.8,.73,3.95);
  spire(b,-.81,-2.97,.85,.58,4.36);
 }
 for(const side of [-1,1]){
  for(let i=0;i<5;i++){
   const u=side*3.438;
   b.tube(u,.42+i*.681,.99,.067,.067,.33,oak,5);
  }
  for(let i=0;i<4;i++)b.box(side*2.89,.38+i*.201,.41-i*.15,.74,.24,.286,pale);
  if(!pelargir){
   const f=frame(b,0,-2.298,.966,1,Math.PI);
   if(side<0)arcade(f,0,0,0,4.84);
   b.house(side*1.526,-1.72,.87,3.26,1.07,1.63,.93,pale,green,tau/4);
   for(const u of [-.312,0,.312]){
    const x=side*1.526+u;
    trim(b,x,-.062,1.03,x,2.382,.203,slate);
    trim(b,x,-.047,2.084,x,2.36,.107,glow);
   }
   for(const i of [1,2,3]){
    const x=side*(i*.438+.287);
    b.house(x,-.467,2.541,.821,.387,.154,.307,pale,green,tau/4);
   }
  }else{
   const f=frame(b,-1.51,-2.65,0,1,side*tau/4);
   for(const u of [-.344,0,.344])trim(f,u,.832,3.24,u,3.87,.17,slate);
  }
 }
 b.box(-2.87,.22,1.016,.624,.514,.454,oak);
 b.box(-2.29,.21,1,.417,.352,.293,timber);
 ship(b,-.19,2.68,pelargir);
}
// Lake-town stands directly on piles. Cut an actual opening through the
// market square for its pool and a waterway leading out to the lake.
function lakeTown(b){
 const rim=[];
 for(let i=0;i<32;i++){
  const k=i%8,t=(i/8)|0;
  let u=[(4-k)/4,-1,(k-4)/4,1][t],v=[1,(4-k)/4,-1,(k-4)/4][t];
  const r=1.27/Math.hypot(u,v);
  const x=3.87*u,y=3.29*v,dx=r*u,dy=r*v;
  rim.push([Math.abs(x)<1.01&&y>0?Math.sign(x)*.56:x,y,Math.abs(dx)<.41&&dy>0?Math.sign(dx)*.56:dx,dy]);
 }
 for(let i=0;i<32;i++){
  if(i===3||i===4)continue;
  const [x,y,a,c]=rim[i],[u,v,d,e]=rim[(i+1)%32];
  b.face([[x,y,1.2],[u,v,1.2],[d,e,1.2],[a,c,1.2]],i%2?'#966f49':oak);
  b.face([[x,y,.84],[u,v,.84],[u,v,1.2],[x,y,1.2]],timber);
  b.face([[a,c,.84],[d,e,.84],[d,e,1.2],[a,c,1.2]],timber);
  if(i!==12)b.tube(x*.973,y*.968,-.53,.109,.085,1.91,timber,5);
  if(i%3===0)b.tube(a*1.04,c*1.04,-.42,.09,.08,1.72,timber,5);
 }
 const hut=(x,y,s,h,a,roof)=>{
  const f=frame(b,x,y,1.19,s,a);
  f.house(0,0,0,1.69,1.19,h,.96,oak,roof,tau/4);
  for(const side of [-1,1]){
   const y=side*.865;
   trim(f,0,y,.09,0,.81,.39,beam);
   trim(f,-.649,y,h,.649,h,.12,timber);
   trim(f,0,y,h-.05,0,h+.31,.271,beam);
   trim(f,0,y*1.011,h+.03,0,h+.24,.166,glow);
   for(const u of [-.54,.54]){
    trim(f,u,y,0,u,h,.09,timber);
    trim(f,1.14*u,y,h-.087,0,h+.94,.093,timber);
   }
  }
 };
 for(const side of [-1,1]){
  const x=side*2.39;
  hut(x,-2.36,.98,1.52,0,chestnut);
  hut(side*3.23,-1.47,.93,1.04,side*.11,reed);
  hut(side*2.08,-1.07,.69,1.41,0,slate);
  hut(side*3.08,1.63,.93,1.481,side*.12,chestnut);
  hut(side*1.91,1.86,.83,1.14,0,slate);
  b.box(side*.57,2.246,.84,.12,2.18,.36,timber);
  for(let i=0;i<5;i++)b.box(side*1.53,3.38+i*.19,.872-i*.17,1.02,.21,.26,oak);
  for(const u of [.98,2.07])b.tube(side*u,4.18,-.34,.097,.083,1.1,timber,5);
 }
 hut(2.94,-.13,.91,1.36,tau/4,thatch);
 // Leave a clear approach to the western bridge at [-3.87, 0, 1.2].
 for(const y of [-.54,.54])b.box(-3.53,y,1.2,.39,.2,1.135,timber);
 b.house(-3.53,0,2.29,1.59,.78,.28,.59,timber,reed,tau/4);
 b.house(0,-2.41,1.19,3.17,1.37,1.96,1.06,oak,chestnut);
 for(let i=-2;i<=2;i++){
  const u=i*.621;
  trim(b,u,-1.706,1.42,u,2.32,.42,beam);
  trim(b,u,-1.706,2.58,u,2.977,.34,dark);
  trim(b,u,-1.681,2.62,u,2.92,.21,glow);
 }
 b.box(0,-1.66,2.39,3.23,.16,.126,timber);
 b.box(.42,-2.51,3.22,1.05,1.04,1.66,timber);
 b.box(.42,-2.51,4.45,1.251,1.25,.182,oak);
 b.box(.42,-2.51,4.63,.826,.83,.44,beam);
 b.tube(.42,-2.51,5.04,.996,.047,1.26,chestnut,4,Math.PI/4);
 flag(b,.42,-2.51,6.21,.878,'#975335');
}
function dale(b){
 // The palace faces a little market. Let the street continue between the
 // red roofs at the river end rather than enclosing the town in a ring.
 ribbon(b,[[-3.97,.41,.122],[-1.52,.796,.117],[.31,1.3,.114],[1.23,2.77,.101],[2.43,4.14,.087]],.701,'#ac9774');
 ribbon(b,[[.31,1.3,.105],[2.36,.71,.097],[4.27,.892,.088]],.54,'#b3a282');
 b.box(-.23,-1.34,-.21,3.54,2.41,2.334,ivory);
 b.box(-.23,-1.34,2.08,3.72,2.56,.19,pale);
 b.house(-.23,-1.34,2.27,3.71,2.53,.125,1.11,ivory,slate);
 b.box(.74,-1.72,2.44,1.23,1.23,2.39,pale);
 b.box(.74,-1.72,4.59,1.45,1.45,.17,ivory);
 b.tube(.74,-1.72,4.76,1.211,.03,1.61,chestnut,4,Math.PI/4);
 for(let i=0;i<4;i++){
  const g=frame(b,.74,-1.72,3.41,1,i*tau/4);
  for(const u of [-.24,.24]){
   trim(g,u,.627,.3,u,1.11,.232,beam);
   trim(g,u,.64,.34,u,.72,.135,glow);
  }
  g.box(0,.63,.184,1.28,.116,.14,ivory);
 }
 for(const x of [-1.52,-.88,-.24,.4,1.04]){
  const h=.729;
  b.face([[x-.24,-.11,0],[x-.24,-.11,h],[x,-.11,h+.21],[x+.24,-.11,h],[x+.24,-.11,0]],beam);
  b.box(x,-.11,1.31,.362,.105,.62,slate);
  trim(b,x,-.044,1.44,x,1.78,.256,glow);
  if(x<0){
   b.house(x,-.42,2.59,.84,.581,.226,.421,pale,slate,tau/4);
   trim(b,x,.012,2.62,x,2.91,.211,beam);
  }
  for(const y of [-3.02,2.34]){
   const u=x*1.03-.21;
   if(y<0||x<.3)cottage(b,u,y,.01,.593,tile,tau/4);
  }
 }
 for(const [i,[x,y,a]] of [[-2.37,3.03,-.31],[-3.16,1.86,.19],[-3.83,-.76,tau/4],
  [-2.84,-1.94,.04],[-2.81,-3.22,.32],[2.48,-2.98,.61],[2.24,-1.08,-.14],
  [3.65,-1.72,1.69],[3.86,.043,.245],[3.17,2.48,.728],[-.76,3.59,-.121],[.713,3.65,1.421]].entries()){
  cottage(b,x,y,.01,.816+.11*cos(i*8),[tile,reed,slate,chestnut][i%4],a,ivory,i%3===0);
 }
 for(const x of [-2.54,2.18]){
  b.box(x,1.24,.02,1.07,.473,.44,timber);
  for(const u of [-.44,.44])b.box(x+u,1.114,.397,.088,.09,.495,timber);
  b.face([[x-.56,.92,1],[x+.56,.92,1],[x+.56,1.61,.71],[x-.56,1.61,.71]],x<0?tile:thatch);
 }
 tree(b,-3.9,.97,.02,1.85,olive);
 tree(b,1.51,-3.31,.02,1.76,leaf);
 flag(b,.74,-1.72,6.21,.83,'#a14932');
}
function mill(b){
 b.house(-.94,-.35,0,3.65,2.79,2.09,1.72,ivory,reed,tau/4);
 chimney(b,-1.79,-.56,2,1.85);
 b.box(-.96,1.52,0,.94,.13,1.44,timber);
 for(const side of [-1,1]){
  const y=side>0?1.506:-2.196;
  trim(b,-2.375,y,2.032,.5,2.032,.142,timber);
  for(const k of [-1,1]){
   trim(b,-.94+1.316*k,y,.036,-.94+1.316*k,2.159,.134,timber);
   trim(b,-.94+1.34*k,y,2.08,-.94,3.73,.14,timber);
  }
 }
 for(const i of [-1.34,.653]){
  b.box(-2.36,i,.1,.132,.124,.789,rock);
  b.box(-2.358,i,1.09,.117,.444,.551,timber);
 }
 b.box(-.94,-.35,-1.19,3.672,2.821,1.517,rock,tau/4);
 disc(b,-.96,1.54,2.31,.48,oak);
 disc(b,-.96,1.58,2.31,.31,glow);
 b.box(1.46,-.21,.89,2.26,1.52,.6,timber);
 const x=1.84,z=1.7;
 disc(b,x,.73,z,1.51,timber,18);
 for(let i=0;i<12;i++){
  const a=i*tau/12,q=a+.11;
  const p=(angle,y,r)=>[x+r*cos(angle),y,z+r*sin(angle)];
  b.face([p(a,-.42,1.72),p(q,-.42,1.72),p(q,.83,1.72),p(a,.83,1.72)],oak);
  b.face([p(a,-.42,1.73),p(a,.83,1.73),p(a,.83,1.42),p(a,-.42,1.42)],timber);
  b.face([p(a,.87,1.65),p(q,.87,1.65),p(q,.87,.28),p(a,.87,.28)],reed);
 }
 disc(b,x,.95,z,.37,beam);
 tree(b,-3.22,-1.74,0,3.42);
}
function woodlandGate(b){
 loft(b,11,[[0,-.36,0,4.93,3.63],[.21,-.51,1.4,4.32,3.04],[.61,-1,3.27,3.13,2.48],
  [-.52,-1.22,4.32,1.41,1.61]],[rock,leaf,grass]);
 b.box(0,2.87,-.481,2.46,1.56,2.72,oak);
 b.box(0,3.66,0,1.93,.11,2.21,green);
 b.box(0,2.99,2.19,2.91,1.84,.39,pale);
 for(const x of [-1.13,1.13])b.box(x,2.88,0,.39,1.96,2.28,ivory);
 {
  // The Forest River bridge meets the south wall directly beneath the gate.
  for(const [i,[x,y,z]] of [[-2.01,-.11,3.03],[1.28,-.48,3.62],[3.62,1,1.11],[-3.14,1.32,1.08],
   [-1.62,2.11,1.66],[2.12,2.27,1.45],[3.42,-.75,2.01],[.23,1.49,2.64],[-3.89,-1.028,.76]].entries())
   tree(b,x,y,z,2.45+.661*cos(i),i%2?olive:leaf);
  for(const side of [-1,1]){
   const x=side*1.162;
   b.tube(x,3.533,.09,.158,.155,2.38,pale,7);
   b.tube(x,3.533,2.44,.233,.058,.72,slate,6);
   trim(b,.91*side,3.752,1.78,0,2.348,.163,ivory);
   trim(b,.57*side,3.778,.13,.57*side,1.76,.073,oak);
   trim(b,.031*side,3.788,.09,.031*side,2.231,.043,beam);
   trim(b,.22*side,3.777,.694,.22*side,1.041,.087,gold);
  }
  b.house(0,3.01,2.49,1.7,2.69,.13,.48,pale,leaf,Math.PI/2);
 }
}

// The Front Porch is the cave by the pass. Goblin-town itself lies
// below the mountain. A rock brow hides part of the unlit passage.
function porch(b){
 const shale=['#7a8084','#8d9090','#555f64','#727575','#9fa2a2','#495259'];
 const ring=[[-1.28,-.43],[-1.12,.61],[-1.02,1.08],[-.65,1.63],
   [-.07,1.81],[.28,1.74],[.87,1.52],[1.17,.77],[1.22,-.43]];
 const P=ring.map(([x,z],i)=>[x,.31+.19*sin(i*3),z]);
 const Q=ring.map(([x,z],i)=>[x*1.72,.52+.24*cos(i*7),z*1.43+.09*cos(i*11)]);
 const R=Q.map(([x,y,z],i)=>[1.23*x+.29*sin(i*7),-.64-.25*sin(i*3),1.37*z-.15]);
 const U=P.map(([x,y,z])=>[.73*x,-.23,z*.89]);

 b.face(P.map(([x,y,z])=>[x,y-.044,z]),'#171a20');
 b.face(U,'#0b1115');
 for(let i=1;i<P.length;i++){
  const j=i-1;
  b.face([P[j],P[i],U[i],U[j]],'#272a2e');
  b.face([P[j],Q[i],P[i]],shale[(i+2)%6]);
  b.face([Q[i],P[j],Q[j]],shale[(i+4)%6]);
  b.face([Q[j],Q[i],R[j]],shale[i%6]);
  b.face([Q[i],R[j],R[i]],i===5||i===4?'#d8dcdd':shale[(i+1)%6]);
  b.face([R[j],R[i],[.38,-1.69,-.8]],shale[(i+4)%6]);
 }
 // Split slabs frame the mouth, with an apron of loose scree at the lip.
 for(let i=0;i<34;i++){
  const s=i%2?1:-1,t=(i>>1)/17,x=s*(1.52+.58*cos(17*i)+.57*(1-t));
  const size=.21+.44*(1-t)**3,y=.58+1.36*t+.37*cos(29*i);
  const h=size*(.87+.66*sin(7*i)+.4*(1-t));
  b.tube(x,y,-1.72,size*1.35,size,1.72+h,shale[(i+3)%6],5,i);
  b.tube(x,y,h,size,.11*size,size*.44,shale[(i+2)%6],5,i);
 }
 b.face([[-1,.35,.08],[1,.35,.08],[.74,2.1,-.38],[-.94,1.86,-.38]],'#555552');
}

// The smiths' city in Eregion is a ruin. Each pier and surviving course
// belongs to its own terrace, with fallen voussoirs down the slope.
function smithsCity(b,g){
 const limestone=['#b5b3a5','#aaab9c','#c3beac','#888d7e','#a3a289'];
 const foot=g;
 for(let i=0;i<24;i++){
  if(i===2||i===6||i===7||i===18||i===19)continue;
  const a=i*tau/24+.11,x=3.74*cos(a),y=2.75*sin(a),base=foot(x,y);
  const angle=Math.atan2(2.75*cos(a),-3.74*sin(a));
  const len=.223*Math.hypot(2.75*cos(a),3.74*sin(a));
  const height=.18+.88*(.55+.47*cos(11*i))+.55*(y<0);
  b.box(x,y,base-1.6,len+.12,.51,1.62+height,limestone[i%5],angle);
  b.box(x+.12*cos(angle),y+.12*sin(angle),base+height,len*.66,.43,.22,limestone[(i+1)%5],angle);
  if(i%3===0)b.box(x,y,base-1.1,.29,.71,1.22+height,pale,angle);
 }
 const col=[-.24,-.11,.1,.04,.47];
 for(let i=0;i<5;i++){
  const x=(i-2)*1.12,y=-.74,z=foot(x,y),H=col[i]+(i<3?2.32:.76);
  b.box(x,y,z-1.6,.59,.62,1.77,rock);
  b.tube(x,y,z+.17,.31,.29,.19,pale,8);
  b.tube(x,y,z+.36,.212,.157,H-.36,limestone[i],9);
  b.box(x,y,z+H,.47,.54,.19,ivory);
  if(i===4)continue;
  const ramp=foot(x+1.12,y)-z;
  for(let k=0;k<8;k++){
   if((i===2&&k>2)||(i===3&&k<6))continue;
   const stone=(j,r,d)=>[x+.56-r*cos(j*Math.PI/8),y+d,z+H+.14+sin(j*Math.PI/8)*r+j*.125*(ramp+col[i+1]-col[i])];
   const p=(r,d)=>[stone(k,r,d),stone(k+1,r,d)];
   for(let d of [-.176,.176])b.face([...p(.36,d),...p(.586,d).reverse()],limestone[(i+k)%5]);
   for(let r of [.36,.586])b.face([...p(r,-.176),...p(r,.176).reverse()],pale);
   if((i===2&&k===2)||(i===3&&k===6)){
    const j=i===2?3:6;
    b.face([stone(j,.36,-.176),stone(j,.586,-.176),stone(j,.586,.176),stone(j,.36,.176)],rock);
   }
  }
 }
 for(let i=0;i<33;i++){
  const x=3.21*sin(i*4.8),y=.62+1.58*cos(i*2.7),v=.22+.101*cos(i*19);
  b.box(x,y,foot(x,y)-.41,v*1.54,v,.42+.14*sin(i*13)+v*.4,limestone[i%5],i*.468);
 }
 for(const [x,y,h] of [[-2.6,.39,1.88],[2.98,1.05,2.17],[-1.3,1.85,.94]])tree(b,x,y,foot(x,y),h,olive);
}

// Preserve regional differences and vary the site plan for smaller places.
const rohan=new Set(['Aldburg','Grimslade','Underharrow','Upbourn']);
const stone=new Set(['Calembel','Linhir','Combe','Archet','Staddle']);
export function village(name,b,ground=()=>0){
 // Give each outlying cottage its own plinth on a hillside. The ridge
 // beam remains horizontal even when the path follows a steep slope.
 const foundation=(x,y,s)=>Math.max(ground(x,y),ground(x+.62*s,y),ground(x-.62*s,y),ground(x,y-.46*s),ground(x,y+.46*s))*.8;
 let seed=1;
 for(const ch of name)seed=Math.imul(seed^ch.codePointAt(0),16777619)>>>0;
 const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const riders=rohan.has(name),shire=!riders&&!stone.has(name);
 const roofs=riders?[reed,thatch,chestnut]:[tile,reed,slate,chestnut];
 const hill=shire&&next()<.55;
 if(hill)hole(b,-.12,.43,foundation(0,0,1.12),.61+next()*.14,[green,'#91402a','#af793a'][Math.floor(next()*3)],ground);
 else cottage(b,0,-.52,foundation(0,-.52,1.5),1.52,roofs[0],next()*.33,riders?timber:ivory,true);
 const count=shire?3+Math.floor(next()*3):6;
 const fork=next()>.5?1:-1;
 ribbon(b,[[.11,.63,.03],[-.17*fork,1.65,.022],[.47*fork,3.23,.019],[.33*fork,4.52,.012]],.68,'#b19a75');
 ribbon(b,[[.47*fork,3.22,.013],[1.82*fork,2.1,.018],[2.5*fork,.81,.016]],.48,'#a99673');
 for(let i=0;i<count;i++){
  const a=.87+(tau-1.74)*(i+.17+next()*.61)/count;
  const r=(hill?3.29:2.66)+next()*.82,x=r*sin(a),y=r*cos(a);
  const sz=.63+next()*.38,base=foundation(x,y,sz);
  if(base>=.13)b.box(x,y,base-1.6*sz,sz*1.52,sz*1.04,sz*1.62,rock,-a);
  cottage(b,x,y,base,sz,roofs[Math.floor(next()*roofs.length)],-a+.34*next(),riders?oak:ivory,i%3===0);
 }
 if(shire)for(const u of [-2.7,-2.16,-1.62]){
  const h=.14+next()*.129;
  b.box(u,2.24,ground(u,2.24)-.031,.368,1.91,h,next()>.5?'#7b8942':'#908548',-.17);
 }
 tree(b,-2.31,2.36,ground(-2.31,2.36)+.18,2.1+next()*.91,olive);
 tree(b,2.32,-2.49,ground(2.32,-2.49)+.18,2.38+next(),leaf);
 fence(b,-2.83,3.51,1.76,-.133);
 return true;
}
export function town(name,b,ground=()=>0){
 switch(name){
  case 'Hobbiton':shire(b,false);break;
  case 'Bag End':shire(b,true);break;
  case 'Bree':bree(b);break;
  case 'Rivendell':case 'Last Homely House':rivendell(b);break;
  case 'Edoras':edoras(b);break;
  case 'Meduseld':longhouse(b,0,true);break;
  case 'Beorn’s Hall':beorn(b);break;
  case 'Caras Galadhon':mallorn(b);break;
  case 'Esgaroth':lakeTown(b);break;
  case 'Dale':dale(b);break;
  case 'Grey Havens':case 'Forlond':case 'Harlond of Lindon':case 'Edhellond':port(b);break;
  case 'Pelargir':case 'Harlond':port(b,true);break;
  case 'White Towers':case 'Elostirion':
   spire(b,-2.09,.3,0,.99,4.84,slate);
   spire(b,0,-1.02,0,1.29,6.83,slate);
   spire(b,2.14,.47,0,.91,4.21,slate);
   break;
  case 'Hobbiton Mill':mill(b);break;
  case 'The Prancing Pony':case 'Ivy Bush':case 'Bridge Inn':case 'Green Dragon':case 'Golden Perch':case 'Floating Log':
   inn(b,name==='Green Dragon'?green:name==='Golden Perch'?thatch:chestnut,1.37);
   tree(b,-3.28,-2.11,0,3.49);
   fence(b,-3.49,2.76,1.82,.042);
   border(b,-3.15,2.37,5);
   ribbon(b,[[-.63,1.58,.024],[-.53,2.77,.018],[.15,3.97,.016]],1,'#b09a71');
   break;
  case 'Great Smials':case 'Brandy Hall':case 'Lockholes':
   hole(b,0,.67,0,1.34,name==='Great Smials'?tile:oak,ground);
   chimney(b,1.71,-.53,2.42,1.8);
   chimney(b,-1.69,-.61,2.41,1.8);
   break;
  case 'Front Porch':porch(b);break;
  case 'Elvenking’s Hall':woodlandGate(b);break;
  case 'Bamfurlong':case 'Cotton’s Farm':case 'Crickhollow':case 'Rhosgobel':case 'Old Grange':
   cottage(b,-.71,-.6,0,1.86,thatch,-.17);
   chimney(b,-1.58,-.38,2.17,1.87);
   cottage(b,1.97,.18,.01,1.25,reed,1.32);
   tree(b,-3.22,.58,.01,3.04);
   tree(b,1.88,-1.93,0,3.88,olive);
   for(let j=0;j<5;j++)b.box(-3.43+j*.431,2.65,-.04,.367,2.43,.17,j%2?olive:'#847346',-.14);
   fence(b,1.291,3.21,2.81,-.22);
   fence(b,-4.04,3.82,2.12,-.073);
   ribbon(b,[[-.67,.43,.024],[-.17,2.01,.018],[.26,3.9,.016]],.81,'#b29a73');
   break;
  case 'Ost-in-Edhil':smithsCity(b,ground);break;
  case 'Annúminas':case 'Lond Daer':case 'Tharbad':
   for(let i=0;i<8;i++){
    const a=i*tau/8,h=1.48+.92*cos(a*3),x=3.43*cos(a),y=3.43*sin(a),z=ground(x,y);
    b.box(x,y,z-1.5,1.98,.59,h+1.5,rock,a+tau/4);
    b.box(x,y,z+h,1.16,.52,.45,pale,a+tau/4);
   }
   for(let i=0;i<5;i++){
    const x=-2+i,h=1.98+sin(2*i+1),z=ground(x,-.56);
    b.tube(x,-.56,z-.68,.34,.26,h+.68,pale,8);
    b.box(x,-.56,z+h,.62,.62,.26,ivory);
   }
   tree(b,.69,1.91,ground(.69,1.91),2.73,olive);
   break;
  default:return false;
 }
 return true;
}
