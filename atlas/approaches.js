// Gates are measured in model space. Landings are surveyed points on the
// atlas roads, so the far end stays on the same road as the model scales.
export function approaches(name,b,s,ground){
 const V=s*.81;
 function ramp(start,via,end,width,color,kerb=0,steps=false,trail=false){
  const [u,v,z]=start,[x,y]=end,ax=u*s,ay=v*s;
  const dx=via[0]-ax,dy=via[1]-ay,ex=x-via[0],ey=y-via[1];
  const n=Math.max(6,Math.ceil(7*(Math.hypot(dx,dy)+Math.hypot(ex,ey))));
  const deck=[],lo=ground(x,y),base=z*V;
  for(let i=0;i<=n;i++){
   const t=i/n,q=1-t;
   const a=ax+dx*t*(2-t)+ex*t*t,c=ay+dy*t*(2-t)+ey*t*t;
   const du=q*dx+t*ex,dv=q*dy+t*ey;
   const w=(width*s*q+(trail?.114:.264)*t)/Math.max(.0001,Math.hypot(du,dv));
   const cross=[];
   for(const k of [-1,-.77,0,.77,1]){
    const X=a-k*dv*w,Y=c+k*du*w;
    const h=ground(X,Y),f=t*t*t;
    const grade=base*q+lo*t;
    const top=Math.max(h,grade)*(1-f)+h*f+.014-(trail?.13*f*f:0);
    cross.push({x:X/s,y:Y/s,z:top/V,bottom:(Math.min(h,top)-.19)/V});
   }
   deck.push(cross);
  }
  for(let j=1;j<=n;j++){
   const p=deck[j-1],r=deck[j];
   const lip=kerb*Math.min(1,(n-j)/3),previous=kerb*Math.min(1,(n-j+1)/3);
   const upper=(pt,l=0)=>[pt.x,pt.y,pt.z+l];
   const foot=pt=>[pt.x,pt.y,pt.bottom];
   for(let i=0;i<4;i++){
    const a=p[i],d=p[i+1],e=r[i+1],f=r[i];
    const edge=i===0||i===3,L=edge?lip:0;
    const A=upper(a,edge?previous:0),D=upper(d,edge?previous:0),E=upper(e,L),F=upper(f,L);
    if(steps&&j<n){
     E[2]=D[2];F[2]=A[2];
     b.face([E,F,upper(f,L),upper(e,L)],'#897965');
    }
    b.face([A,D,E,F],trail?color:edge&&kerb?'#d1c5ae':j%4?color:'#b2a183');
    if(edge){
     b.face([A,F,foot(f),foot(a)],'#81796b');
     b.face([D,E,foot(e),foot(d)],'#81796b');
    }
   }
  }
 }
 if(name==='Minas Tirith'){
  // Turn south onto the first bend of the Osgiliath road.
  ramp([2.692,0,.032],[3.26*s,.051],[4.4241,1.0701],.239,'#c4b598',.069);
 }else if(name==='Edoras'){
  // The foot of the north stair opens onto the transverse road.
  ramp([0,-4.185,.514],[0,-4.63*s],[0,-2.951],.519,'#bfb39d',0,true);
 }else if(name==='Isengard'){
  ramp([0,3.98,.241],[-.074*s,4.91*s],[-.7981,5.8205],.533,'#9b8d78',.045);
 }else if(name==='Fornost'){
  ramp([0,3.65,.375],[0,4.37*s],[1.6301,4.071],.412,'#a79471');
 }else if(name==='Rivendell'){
  // The bottom steps of the arcade lead to the ford and the High Pass.
  ramp([-4.48,1.16,.104],[-4.7*s,2.44*s],[-3.2484,4.0852],.375,'#b99f74');
  ramp([4.48,1.16,.104],[5.01*s,.785*s],[4.7836,-.8508],.375,'#b99f74');
 }else if(name==='Bree'){
  ramp([-.11,4.67,.035],[-.24*s,5.21*s],[-.8719,5.3588],.43,'#ac926b');
  ramp([4.53,.81,.033],[5.22*s,.737*s],[5.2631,.2998],.41,'#ac926b');
 }else if(name==='Moria'){
  ramp([-.39,.055,.074],[-.857*s,.02],[-.54734,-.95938],.34,'#9d9688');
 }else if(name==='Dol Guldur'){
  // Where no atlas highway is mapped, fade a short local track into
  // the ground beyond the gateway. Keep it inside the model's plot.
  ramp([0,3.12,1.084],[0,4.59*s],[1.18*s,5.87*s],.427,'#83786b',.07,true,true);
 }else if(name==='Barad-dûr'){
  ramp([.02,4.16,.032],[-.04*s,5.21*s],[-1.08*s,6.81*s],.408,'#75675c',.06,false,true);
 }else if(name==='Beorn’s Hall'){
  ramp([0,2.945,.013],[0,4.39*s],[.25*s,6.17*s],.372,'#b29975',0,false,true);
 }else if(name==='Dol Amroth'){
  ramp([.507,4.024,.223],[.507*s,4.59*s],[.958*s,5.57*s],.266,'#bda983',0,true,true);
 }
}
