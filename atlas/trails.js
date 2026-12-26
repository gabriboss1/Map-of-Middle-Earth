import {project} from './camera.js?v=17';

// Follow the same viewing ray as the camera. Past the perspective clamp,
// screen x no longer drifts sideways and the ray rises at the ortho slope.
export function visibility(v,altitude){
 const c=Math.cos(v.bearing),s=Math.sin(v.bearing),k=v.perspective/v.z;
 const near=v.perspective ? .67/v.perspective : Infinity;
 const close=Math.min(1,Math.max(0,(v.z-6)/26));
 const bias=.78+Math.max(0,2.4-v.z)*.46-.23*close;
 return (x,y,h,u,w)=>{
  if(!v.lift)return true;
  const drift=(v.w*.5-u)*k,rise=(v.cos+(w-v.h*.5)*k)/v.lift;
  if(rise>3.5)return true;
  const dx=s+c*drift,dy=c-s*drift;
  const bend=Math.max(0,near-(x-v.x)*s-(y-v.y)*c);
  // Let grass and foliage clear the trail. Sample nearby rock faces more
  // densely as they expand on screen, then step out to the distant ridges.
  const ceiling=42.5-h-bias,ortho=v.cos/v.lift;
  const stop=ceiling/Math.min(rise,ortho);
  for(let d=.7-close*.46;d<stop;d+=d<6 ? .57-close*.29 : d<15 ? .57 : 1.04){
   const t=Math.min(d,bend),rest=d-t;
   const up=t*rise+rest*ortho;
   if(up>ceiling)break;
   const X=x+t*dx+rest*s,Y=y+t*dy+rest*c;
   if(X<0||Y<0||X>1300||Y>975)break;
   if(altitude(X,Y)>h+bias+up)return false;
  }
  return true;
 };
}

// A bounded Hermite bend passes through every authored waypoint. Only the
// normal component is needed. Limit its offset to .04 atlas units (one
// eighth of a road half-width), and keep hairpins and tunnel mouths sharp.
function tangent(x,y,dx,dy){
 const dot=x*dx+y*dy;
 if(dot<=0)return 0;
 return Math.max(-.16,Math.min(.16,.5*(dx*y-dy*x)/Math.hypot(x,y)));
}

export function paintRoutes(ctx,v,paths,settings,altitude){
 if(!settings.routes.size)return;
 const visible=visibility(v,altitude),close=v.z>5;
 const c=Math.cos(v.bearing),s=Math.sin(v.bearing);
 const halfW=(v.w/2+24)/v.z,halfH=(v.h/2+24)/v.z;
 // Reject a whole segment only if both endpoints lie outside the same
 // frustum plane for every possible elevation. A ridge can move an otherwise
 // offscreen trail into view. Leave room for the curve and the stroke.
 function outside([x,y]){
  const u=c*(x-v.x)-s*(y-v.y),t=s*(x-v.x)+c*(y-v.y);
  const k=Math.max(.33,1-v.perspective*t),w=halfW*k+.2,h=halfH*k+.2;
  return (u< -w?1:u>w?2:0)|(t*v.cos< -h?4:t*v.cos>h+42.5*v.lift?8:0);
 }
 // Several journeys share long stretches of the same road. Reuse an
 // identical point and its visibility result within this draw only.
 const cache=settings.routes.size>1?new Map():null;
 function sample(x,y){
  const key=cache&&Math.round(x*1e4)*1e7+Math.round(y*1e4);
  const old=cache?.get(key);
  if(old&&old.x===x&&old.y===y)return old;
  const h=altitude(x,y),[u,w]=project(v,x,y,h);
  const inside=u>=-20&&w>=-20&&u<=v.w+20&&w<=v.h+20;
  const point={x,y,u,w,inside,shown:inside&&visible(x,y,h,u,w)};
  if(inside)cache?.set(key,point);
  return point;
 }
 for(const i of settings.routes){
  const path=paths[i],choice=settings.leg.get(i)??-1;
  for(const [j,line] of path.lines.entries()){
   if(choice!==-1&&choice!==j)continue;
   ctx.beginPath();ctx.lineJoin='round';ctx.lineCap='round';
   const tunnels=path.tunnels[j];
   let previous=null;
   function emit(p){
    let pen=previous?.shown;
    // Refine a partially hidden edge to the skyline instead of dropping
    // an entire sample interval. Never interpolate over a tunnel.
    if(close&&previous?.inside&&p.inside&&p.shown!==pen){
     let a=pen?previous:p,b=pen?p:previous;
     for(let q=0;q<6&&(Math.abs(a.u-b.u)>.4||Math.abs(a.w-b.w)>.4);q++){
      const m=sample((a.x+b.x)/2,(a.y+b.y)/2);
      if(m.shown)a=m;else b=m;
     }
     if(pen)ctx.lineTo(a.u,a.w);else ctx.moveTo(a.u,a.w);
     pen=true;
    }
    if(p.shown){
     if(pen)ctx.lineTo(p.u,p.w);else ctx.moveTo(p.u,p.w);
    }
    previous=p;
   }
   let mask=outside(line[0]),tunnel=0;
   for(let n=1;n<line.length;n++){
    const a=line[n-1],b=line[n],next=outside(b),skip=mask&next;
    mask=next;
    const passage=tunnels[tunnel];
    if(passage&&n>passage[0]){
     n=passage[1];tunnel++;mask=outside(line[n]);previous=null;continue;
    }
    if(skip){previous=null;continue}
    const [x,y]=a,dx=b[0]-x,dy=b[1]-y,len=Math.hypot(dx,dy);
    if(!previous)emit(sample(x,y));
    const before=line[n-2],after=line[n+1];
    const m=close&&before&&n-1!==tunnels[tunnel-1]?.[1]?tangent(x-before[0],y-before[1],dx,dy):0;
    const r=close&&after&&n!==passage?.[0]?tangent(after[0]-b[0],after[1]-b[1],dx,dy):0;
    // Sample in projected pixels, including the near-plane magnification.
    // In a steep valley the vertical span can exceed the horizontal span.
    const near=Math.max(s*(x-v.x)+c*(y-v.y),s*(b[0]-v.x)+c*(b[1]-v.y));
    const scale=v.z/Math.max(.33,1-v.perspective*near);
    const count=Math.max(1,Math.ceil(len*Math.max(1,Math.min(4,v.z*.72),scale/5)));
    for(let q=1;q<=count;q++){
     const t=q/count,offset=(m||r)?t*(1-t)*((1-t)*m-t*r)/len:0;
     const p=sample(x+t*dx-dy*offset,y+t*dy+dx*offset);
     if(close&&Math.abs(p.w-previous.w)>6&&(p.inside||previous.inside||p.w*previous.w<0)){
      const start=previous,extra=Math.min(24,Math.ceil(Math.abs(p.w-start.w)/6));
      for(let f=1;f<extra;f++)emit(sample(start.x+(p.x-start.x)*f/extra,start.y+(p.y-start.y)*f/extra));
     }
     emit(p);
    }
   }
   ctx.lineWidth=5.1;ctx.strokeStyle='#ffedbde8';ctx.stroke();
   ctx.lineWidth=2.8;ctx.strokeStyle=path.color;ctx.stroke();
  }
 }
}
