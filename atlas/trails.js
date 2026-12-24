import {project} from './camera.js';

// The ray from a surface point toward the viewer keeps its screen x and y.
// Moving a map unit closer also changes the perspective divisor. Solve for
// the corresponding horizontal drift and vertical rise in camera space.
export function visibility(v,altitude){
 const c=Math.cos(v.bearing),s=Math.sin(v.bearing),k=v.perspective/v.z;
 return (x,y,h,u,w)=>{
  if(!v.lift)return true;
  const drift=(v.w*.5-u)*k,rise=(v.cos+(w-v.h*.5)*k)/v.lift;
  if(rise>3.5)return true;
  const dx=s+c*drift,dy=c-s*drift;
  // Let the trail clear grass, foliage and the relief grid's rounding noise.
  // Leave the mountain skyline opaque even at a very oblique viewing angle.
  const bias=.78+Math.max(0,2.4-v.z)*.46,stop=(42.5-h-bias)/rise;
  for(let d=.7;d<stop;d+=d<15?.57:1.04){
   const X=x+d*dx,Y=y+d*dy;
   if(X<0||Y<0||X>1300||Y>975)break;
   if(altitude(X,Y)>h+bias+rise*d)return false;
  }
  return true;
 };
}

export function paintRoutes(ctx,v,paths,settings,altitude){
 const visible=visibility(v,altitude);
 function sample(x,y){
  const h=altitude(x,y),[u,w]=project(v,x,y,h);
  if(u< -24||w< -24||u>v.w+24||w>v.h+24)return null;
  return visible(x,y,h,u,w)?[u,w]:null;
 }
 for(const i of settings.routes){
  const path=paths[i],choice=settings.leg.get(i)??-1;
  for(const [j,line] of path.lines.entries()){
   if(choice!==-1&&choice!==j)continue;
   ctx.beginPath();ctx.lineJoin='round';ctx.lineCap='round';
   const tunnels=path.tunnels[j];
   let pen=false;
   function vertex(x,y){
    const p=sample(x,y);
    if(!p){pen=false;return}
    if(pen)ctx.lineTo(...p);else ctx.moveTo(...p);
    pen=true;
   }
   vertex(...line[0]);
   for(let n=1;n<line.length;n++){
    if(tunnels.some(([a,b])=>n>a&&n<=b)){
     pen=false;
     if(tunnels.some(([,b])=>n===b))vertex(...line[n]);
     continue;
    }
    const [x,y]=line[n-1],dx=line[n][0]-x,dy=line[n][1]-y;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)*Math.min(4,Math.max(1,v.z*.72))));
    for(let q=1;q<=steps;q++)vertex(x+dx*q/steps,y+dy*q/steps);
   }
   ctx.lineWidth=5.1;ctx.strokeStyle='#ffedbde8';ctx.stroke();
   ctx.lineWidth=2.8;ctx.strokeStyle=path.color;ctx.stroke();
  }
 }
}
