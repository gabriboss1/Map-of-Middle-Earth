import {visibility} from './trails.js?v=17';

// The relief identifies the leaders that receive daylight, including their
// species and crown height. Build the sprigs in world space so they turn
// with the terrain. Each crown replaces its low-resolution counterpart.
const forms=new Map(),views=new Map();
const clamp=x=>Math.max(0,Math.min(1,x));

export function branches(id){
 if(forms.has(id))return forms.get(id);
 let seed=(id+479)*18647;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const type=id>>1,pine=type<=3;
 const hue=pine?(type-1)*.172+.045:(type-4)*.154+.41;
 const points=[];
 const phase=rand()*6.28,lean=rand()*.094-.047;
 function sprig(x,y,z,r,light){
  const tone=clamp(.17+.52*light+.24*z-.43*x-.28*y+.29*(rand()-.5));
  const hueShift=rand()*.125-.065+hue;
  points.push(x+lean*z,y,z,r,10+tone*(81+90*hueShift),29+tone*(111+39*hueShift),
   25+tone*(58-42*hueShift));
 }
 // A leader visible between whorls. Vary the height of each branch
 // attachment even within a tier, then fork it into needles at the tips.
 for(let k=0;k<88;k++){
  const t=k/88,h=-.72+1.06*t;
  points.push(lean*h,0,h,.019-.015*t,62,54,33);
 }
 if(pine){
  for(let k=0;k<64;k++){
   const t=k/64,a=phase+k*2.39996+.32*rand();
   const c=Math.cos(a),s=Math.sin(a);
   const length=(.31+rand()*.23)*Math.pow(1-t,.69)+.008;
   const droop=.15*rand()+.17;
   const h=-.33+.93*t+.054*rand();
   for(let j=0;j<20;j++){
    const q=(j+.4*rand())/20,u=q*length;
    const z=h-droop*u-.036*Math.sin(q*3.14)+.028*q*q;
    const spread=(.039+.059*(1-q))*(1-.65*t);
    for(let b=-1;b<=1;b++){
     const v=b*spread*rand(),up=rand()*.067*(1-.62*t);
     sprig(u*c-v*s,u*s+v*c,z+up,(.012+.031*rand())*(1-.57*t)*(1-.42*q),
       .072+q*.5+t*.34+up*2.84);
    }
   }
  }
 }else{
  // Distribute secondary crowns along rising boughs. Individually lit
  // clumps leave small gaps and a ragged perimeter on the sunward side.
  for(let k=0;k<24;k++){
   const a=phase+k*2.39996+.29*rand(),t=k/24;
   const r=(.29+rand()*.15)*Math.sqrt(1-t);
   const x=r*Math.cos(a),y=r*Math.sin(a),z=-.26+.54*t+.12*rand();
   for(let j=0;j<8;j++){
    const b=2.4*j+phase,dx=x+.105*Math.cos(b)*rand(),dy=y+.105*Math.sin(b)*rand();
    const dz=z+.146*(rand()-.5),size=.074+.063*rand();
    for(let n=0;n<28;n++){
     const q=rand()*6.28,up=rand()*2-1;
     const w=size*Math.sqrt(1-up*up)*(.55+.55*rand());
     const u=w*Math.cos(q),v=w*Math.sin(q);
     sprig(dx+u,dy+v,dz+up*size*.8,.016+.035*rand(),
       .29+.32*t+.33*up-1.6*u-.94*v);
    }
   }
  }
 }
 const cloud=new Float32Array(points);
 forms.set(id,cloud);
 return cloud;
}

// Depth-test the leaves once per crown variant and viewing angle. Reuse
// the result for all trees of that form, including during pans and zooms.
const density=96,width=156,height=248;
const depth=new Float32Array(width*height);
function picture(id,pitch,bearing){
 const key=[id,pitch,bearing].join();
 const hit=views.get(key);
 if(hit)return hit;
 const a=bearing*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a);
 const b=pitch*Math.PI/180,tilt=Math.cos(b),lift=1.72*Math.sin(b);
 const cloud=branches(id);
 const img=document.createElement('canvas');
 img.width=width;img.height=height;
 const ctx=img.getContext('2d'),frame=ctx.createImageData(width,height),pixels=frame.data;
 depth.fill(-10);
 for(let i=0;i<cloud.length;i+=7){
  const x=cloud[i],y=cloud[i+1],z=cloud[i+2];
  const t=x*sin+y*cos,d=t*lift+z*tilt;
  const u=width*.5+density*(x*cos-y*sin),v=height*.5+density*(t*tilt-z*lift);
  const r=cloud[i+3]*density+.38;
  const l=Math.max(0,Math.ceil(u-r)),right=Math.min(width-1,Math.floor(u+r));
  const top=Math.max(0,Math.ceil(v-r)),bottom=Math.min(height-1,Math.floor(v+r));
  for(let py=top;py<=bottom;py++)for(let px=l;px<=right;px++){
   const n=py*width+px,f=((px-u)**2+(py-v)**2)/(r*r);
   if(f>=1||d<depth[n])continue;
   depth[n]=d;
   const light=1.08-.24*f-.063*(py-v)/r;
   pixels[4*n]=light*cloud[i+4];
   pixels[4*n+1]=light*cloud[i+5];
   pixels[4*n+2]=light*cloud[i+6];
   pixels[4*n+3]=255;
  }
 }
 ctx.putImageData(frame,0,0);
 // Filter the small trees once to reduce shimmer during a pan.
 const levels=[img];
 for(let i=1;i<=2;i++){
  const next=document.createElement('canvas');
  next.width=width>>i;next.height=height>>i;
  next.getContext('2d').drawImage(levels[i-1],0,0,next.width,next.height);
  levels.push(next);
 }
 if(views.size>=28)views.delete(views.keys().next().value);
 views.set(key,levels);
 return levels;
}

export function visitCrowns(v,fields,add){
 const c=Math.cos(v.bearing),s=Math.sin(v.bearing);
 for(const tile of fields){
  if(!tile?.crowns)continue;
  for(const tree of tile.crowns){
   const {x,y,h,type,size,seed}=tree;
   const dx=x-v.x,dy=y-v.y,t=dx*s+dy*c;
   const k=v.z/Math.max(.33,1-v.perspective*t);
   const u=v.w*.5+(dx*c-dy*s)*k;
   if(u< -k||u>v.w+k)continue;
   // Anchor every trunk to its native height sample. Size and density
   // depend only on world coordinates and zoom, never on camera bearing.
   const scale=(.26+.54*size)*(.93+.14*((seed>>9)&255)/255);
   const root=h+.66*scale;
   const w=v.h*.5+(t*v.cos-root*v.lift)*k;
   if(w< -1.6*k||w>v.h+k)continue;
   const alpha=clamp((v.z-10-10*(seed/4294967296))/9);
   if(alpha>0)add(x,y,root,scale,2*type+(seed&1),alpha,u,w,k,t);
  }
 }
}

// Orthographic fallback. Exact pitch and azimuth are shared by all
// branches, even during a drag. Avoid facing the previous camera.
export function drawForest(ctx,v,fields,altitude){
 if(v.original||v.z<=10)return;
 const visible=visibility(v,altitude),batch=[];
 const viewPitch=v.angle,viewBearing=v.bearing*180/Math.PI;
 const ratio=ctx.canvas?.width/v.w||1;
 visitCrowns(v,fields,(x,y,root,scale,id,alpha,u,w,k,t)=>{
  if(visible(x,y,root,u,w))batch.push({u,w,t,id,scale:k*scale/density,alpha});
 });
 if(!batch.length)return;
 batch.sort((a,b)=>a.t-b.t);
 ctx.save();
 for(const {u,w,id,scale,alpha} of batch){
  ctx.globalAlpha=.95*alpha;
  const img=picture(id,viewPitch,viewBearing)[scale*ratio<.34?2:scale*ratio<.7?1:0];
  ctx.drawImage(img,u-width*.5*scale,w-height*.5*scale,width*scale,height*scale);
 }
 ctx.restore();
}

// WebGL uses the same branch clouds as the orthographic fallback, drawn
// directly into the terrain's depth buffer. Every spray has an independent
// elevation, perspective division and position. Only the roots are instanced.
export const leafVertex=`#version 300 es
layout(location=0) in vec4 sprig;
layout(location=1) in vec3 tint;
layout(location=2) in vec4 tree;
layout(location=3) in float amount;
uniform vec2 center,view,turn;
uniform float z,cosine,lift,perspective,dpr,dilation;
out vec3 rgb;
void main(){
 vec3 p=tree.xyz+sprig.xyz*tree.w;
 vec2 local=mat2(turn.x,turn.y,-turn.y,turn.x)*(p.xy-center);
 float w=max(.33,1.-perspective*local.y);
 vec2 rel=local*vec2(1.,cosine)-vec2(0.,p.z*lift);
 float front=local.y+.001*p.z;
 gl_Position=vec4((rel*z/view)*vec2(2.,-2.),-front/1800.*w,w);
 // A subpixel point still draws one pixel on most hardware. Thin the
 // branch cloud by its stable vertex index as it first comes into view.
 if(amount<1.&&fract(float(gl_VertexID)*.618034)>amount*amount)gl_Position.x=3.*w;
 gl_PointSize=clamp(amount*(1.04+sprig.w*tree.w*z*dpr*2.15*dilation/w),1.,40.);
 rgb=tint/255.;
}`;
export const leafFragment=`#version 300 es
precision highp float;
in vec3 rgb;
out vec4 color;
void main(){
 vec2 d=gl_PointCoord*2.-1.;
 float r=dot(d,d);
 if(r>1.) discard;
 color=vec4(rgb*(1.12-.29*r-.06*d.y),1./255.);
}`;
export function makeGrove(gl,program){
 const leaves=program(leafVertex,leafFragment),cache=new Map();
 const roots=gl.createBuffer();
 const vao=gl.createVertexArray();
 gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,roots);
 for(const index of [0,1,2,3])gl.enableVertexAttribArray(index);
 gl.vertexAttribPointer(2,4,gl.FLOAT,false,20,0);
 gl.vertexAttribPointer(3,1,gl.FLOAT,false,20,16);
 gl.vertexAttribDivisor(2,1);gl.vertexAttribDivisor(3,1);
 gl.bindVertexArray(null);
 return function grove(v,fields,dpr){
  if(v.z<=10)return;
  const batches=new Map();
  visitCrowns(v,fields,(x,y,h,r,id,a)=>{
   if(!batches.has(id))batches.set(id,[]);
   batches.get(id).push(x,y,h,r,a);
  });
  if(!batches.size)return;
  const u=leaves(v,{});
  gl.uniform1f(u.dpr,dpr);
  gl.bindVertexArray(vao);
  const step=v.z<24?7:v.z<40?5:v.z<62?3:1;
  gl.uniform1f(u.dilation,Math.pow(step,.37));
  for(const [id,batch] of batches){
   gl.bindBuffer(gl.ARRAY_BUFFER,roots);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(batch),gl.STREAM_DRAW);
   const cloud=branches(id);
   if(!cache.has(id)){
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,cloud,gl.STATIC_DRAW);
    cache.set(id,buffer);
   }else gl.bindBuffer(gl.ARRAY_BUFFER,cache.get(id));
   // A compact interleaved buffer keeps the trunk intact at every LOD.
   for(const [start,count,stride] of [[0,88,1],[88,cloud.length/7-88,step]]){
    gl.vertexAttribPointer(0,4,gl.FLOAT,false,28*stride,28*start);
    gl.vertexAttribPointer(1,3,gl.FLOAT,false,28*stride,28*start+16);
    gl.drawArraysInstanced(gl.POINTS,0,Math.ceil(count/stride),batch.length/5);
   }
  }
  gl.bindVertexArray(null);
 };
}
