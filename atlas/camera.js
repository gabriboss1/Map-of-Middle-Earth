// All layers share a right-handed camera in map units, with screen y down.
// Rotate before pitch. An atlas bearing of +90 degrees puts north at right.
export const WORLD_W=1300,WORLD_H=975;
export function unrotate(v,x,y){
 const c=Math.cos(v.bearing),s=Math.sin(v.bearing);
 return [c*x+s*y,c*y-s*x];
}
export function project(v,x,y,h){
 const c=Math.cos(v.bearing),s=Math.sin(v.bearing),dx=x-v.x,dy=y-v.y;
 const u=c*dx-s*dy,t=s*dx+c*dy;
 const k=v.z/Math.max(.33,1-v.perspective*t);
 return [v.w/2+u*k,v.h/2+(t*v.cos-h*v.lift)*k];
}
// Camera-space displacement at a known screen pixel and elevation.
function offset(v,px,py,h){
 const sx=px-v.w/2,sy=py-v.h/2;
 let t=(sy+v.z*v.lift*h)/(v.z*v.cos+sy*v.perspective);
 if(1-v.perspective*t<.33)t=(.33*sy/v.z+v.lift*h)/v.cos;
 return unrotate(v,sx*Math.max(.33,1-v.perspective*t)/v.z,t);
}
export function atHeight(v,px,py,h){
 const [dx,dy]=offset(v,px,py,h);
 return [v.x+dx,v.y+dy,h];
}
export function centerFor(v,[x,y,h],px,py){
 const d=offset(v,px,py,h);
 return [x-d[0],y-d[1]];
}
// Follow the viewing ray from above the highest vertex to sea level.
// Take the first intersection so that an occluded slope cannot steal a zoom.
export function pick(v,px,py,altitude){
 const position=h=>{
  const [dx,dy]=offset(v,px,py,h);
  return [v.x+dx,v.y+dy,h];
 };
 const base=position(0);
 if(!v.lift)return base;
 let last=42.51;
 const top=position(last);
 const steps=Math.max(2,Math.ceil(Math.hypot(top[0]-base[0],top[1]-base[1])*(v.z>=8?16:6)));
 function below(h){
  const [x,y]=position(h);
  return x>=0&&y>=0&&x<=WORLD_W&&y<=WORLD_H&&h<=altitude(x,y);
 }
 for(let step=1;step<=steps;step++){
  let h=42.51*(1-step/steps);
  if(below(h)){
   for(let j=0;j<20;j++){
    const mid=(last+h)/2;
    if(below(mid))h=mid;else last=mid;
   }
   return position(h);
  }
  last=h;
 }
 return base;
}
export function extent(v){
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const x of [0,v.w])for(const y of [0,v.h])for(const h of [0,42.5]){
  const [dx,dy]=offset(v,x,y,h);
  x0=Math.min(x0,v.x+dx);x1=Math.max(x1,v.x+dx);
  y0=Math.min(y0,v.y+dy);y1=Math.max(y1,v.y+dy);
 }
 return [Math.max(0,x0-2),Math.max(0,y0-2),Math.min(WORLD_W,x1+2),Math.min(WORLD_H,y1+2)];
}
