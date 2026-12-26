// Eregion and Hollin are two names for the same country. These small
// remains evoke its Third Age landscape. Ost-in-Edhil has its own mesh.
const {sin,cos,PI}=Math;
const pale='#beb8a0',stone='#928d7c',grey='#716f60',moss='#687043',bark='#47392a';
export function hollin(name,b,ground){
 const ridge=name==='Hollin Ridge',forge=name==='House of the Mírdain';
 if(!ridge&&!forge&&name!=='Eregion')return false;
 let state=forge?2451:ridge?1157:750;
 const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 function holly(x,y,k){
  const z=ground(x,y);
  b.tube(x,y,z-.32,.145*k,.077*k,1.94*k+.32,bark,7);
  for(let i=0;i<11;i++){
   const a=2.4*i,r=(1-i*.083)*(.53+.37*rnd()),u=x+k*r*cos(a),v=y+k*r*sin(a);
   const h=z+k*(.64+i*.154),s=k*(.43+.31*rnd())*(1-.025*i);
   const c=['#223d29','#314e2f','#365a37','#466334','#4a6837'][Math.floor(rnd()*3+i*.2)];
   b.tube(u,v,h,.55*s,s,s*.83,c,6,a);
   b.tube(u,v,h+.83*s,s,.18*s,s*1.03,c,6,a);
   if(i%3===0)b.tube(u,v+s*.95,h+s*.82,.08*k,.058*k,.13*k,'#ac3b23',5);
  }
 }
 if(ridge){
  // Follow the crest. Leave the path through the centre of the grove.
  for(let i=0;i<23;i++){
   const x=(i%2?1:-1)*(.74+Math.floor(i/2)*.48+.38*rnd());
   holly(x,-.28*x+2.35*(rnd()-.5),.64+.66*rnd());
  }
  for(let i=0;i<15;i++){
   const x=10*rnd()-5,y=-.28*x-1.6-.81*rnd();
   b.box(x,y,ground(x,y)-.27,.68,.49,.28+.44*rnd(),i%3?grey:moss,rnd());
  }
  return true;
 }
 function paving(x,y,u,v,r){
  const d=Math.hypot(u-x,v-y),n=Math.ceil(d*3);
  const p=(j,s)=>[x+(u-x)*j/n-(v-y)*s*r/d,y+(v-y)*j/n+(u-x)*s*r/d,0];
  for(let j=0;j<n;j++)b.path([p(j,-1),p(j+1,-1),p(j+1,1),p(j,1)],j%3?stone:'#ada58c');
 }
 function arch(x,y,r,broken){
  const top=Math.max(ground(x-r,y),ground(x+r,y))+1.73;
  for(const s of [-1,1]){
   const u=x+s*r,z=ground(u,y);
   b.box(u,y,z-.51,.73,.75,.81,grey);
   b.tube(u,y,z+.23,.29,.208,top-z-.23,pale,9);
   b.box(u,y,top-.24,.56,.58,.24,stone);
   for(let j=0;j<(broken?(s<0?5:3):7);j++){
    const p=(k,d,w)=>[x+s*cos(k*PI/14)*d,y+w,top+sin(k*PI/14)*d*1.36];
    const c=j%3?stone:pale;
    const ring=w=>[p(j,r-.19,w),p(j,r+.19,w),p(j+1,r+.19,w),p(j+1,r-.19,w)];
    const a=ring(-.22),d=ring(.22);
    b.face(a,c);b.face(d.slice().reverse(),c);
    for(let k=0;k<4;k++)b.face([a[k],a[(k+1)%4],d[(k+1)%4],d[k]],c);
   }
  }
 }
 function wall(x,y,n,dir){
  for(let i=0;i<n;i++){
   const u=x+.56*i*cos(dir),v=y+.56*i*sin(dir);
   if(i===3)continue;
   const h=ground(u,v);
   for(let j=0;j<1+Math.ceil((.4+.6*sin(i*.88))*2.3);j++){
    b.box(u,v,h-.37+j*.34,.57,.45,j?.37:.55,j===2?moss:i%2?grey:stone,dir);
   }
  }
 }
 paving(-.04,3.8,0,-2.36,.52);
 paving(-3.2,.35,3.15,.35,.37);
 arch(0,1.56,1.08,false);
 arch(0,-.8,1.08,true);
 wall(-2.41,-2.32,9,PI/2);wall(2.42,-2.32,9,PI/2);
 wall(-2.36,-2.35,9,0);
 if(forge){
  for(const x of [-1.47,1.47]){
   const y=-1.52,z=ground(x,y);
   b.tube(x,y,z-.48,.84,.64,1.38,grey,10);
   b.tube(x,y,z+.89,.48,.48,.044,'#232021',10);
   b.box(x,y-.51,z-.52,.67,.53,2.52,stone);
   b.box(x,y-.51,z+2,.65,.49,.32,'#443a35');
  }
 }else{
  wall(-4.84,2.97,6,-.22);
  for(let j=0;j<5;j++){
   const x=-4.06,y=j*1.08-2.19,z=ground(x,y);
   b.tube(x,y,z-.36,.29,.22,.71+rnd()*2.2,pale,8);
  }
 }
 for(let i=0;i<36;i++){
  const x=(.95+2.46*rnd())*(i%2?-1:1),y=5.86*rnd()-2.93;
  b.box(x,y,ground(x,y)-.2,.19+.52*rnd(),.35,.24+.26*rnd(),i%5===0?moss:i%3?pale:grey,rnd()*PI);
 }
 for(const [x,y] of [[-2.62,2.81],[3.26,-2.2],[3.42,1.4],[-3.61,-2.77]])holly(x,y,.71+.25*rnd());
 return true;
}
