import {setImage} from './media.js';
import {extent,project} from './camera.js';
import {waterShader} from './sea.js';
import {software} from './software.js';

export const WIDTH=1300, HEIGHT=975;
const NX=16,NY=12, TILE=WIDTH/NX, SIDE=983;
export async function loadImage(url){
 const img=new Image();
 await setImage(img,url);
 await img.decode();
 return img;
}
function channel(image){
 const tmp=document.createElement('canvas'),w=image.width,h=image.height;
 tmp.width=w;tmp.height=h;
 const ctx=tmp.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(image,0,0);
 const src=ctx.getImageData(0,0,w,h).data,dst=new Uint8Array(w*h);
 for(let i=0;i<dst.length;i++)dst[i]=src[i*4];
 tmp.width=1;
 return dst;
}
// One pass for the displaced land mesh, a second for reflections. Cache the
// first pass so that moving light never requires re-drawing the mountains.
const vertex=`#version 300 es
uniform highp sampler2D heightTex;
uniform vec2 center,view,corner,turn;
uniform int columns;
uniform float z,cosine,lift,stepSize,perspective;
out vec2 uv;
out float elevation;
void main(){
 int row=gl_VertexID/(2*columns);
 int col=(gl_VertexID/2)%columns;
 if((row&1)==1) col=columns-1-col;
 vec2 p=min(corner+vec2(col,row+(gl_VertexID&1))*stepSize,vec2(1300.,975.));
 uv=p/vec2(1300.,975.);
 float h=textureLod(heightTex,(p*3.+.5)/vec2(3900.,2925.),0.).r*42.5;
 elevation=h;
 vec2 local=mat2(turn.x,turn.y,-turn.y,turn.x)*(p-center);
 float w=max(.33,1.-perspective*local.y);
 vec2 rel=local*vec2(1.,cosine)-vec2(0.,h*lift);
 gl_Position=vec4((rel*z/view)*vec2(2.,-2.),-local.y/1800.*w,w);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D terrain,sea,grain;
in float elevation;
uniform highp sampler2DArray tiles;
uniform highp usampler2D slots;
uniform float detail;
in vec2 uv;
out vec4 color;
void main(){
 vec3 surface=texture(terrain,uv).rgb;
 if(detail>0.){
  vec2 cell=min(uv*vec2(16.,12.),vec2(15.99999,11.99999));
  uint layer=texelFetch(slots,ivec2(cell),0).r;
  if(layer>0u){
   vec3 coord=vec3((fract(cell)*975.+4.)/983.,float(layer-1u));
   surface=mix(surface,textureLod(tiles,coord,0.).rgb,detail);
  }
 }
 // A second texture projection on cliff faces reduces stretching as the
 // camera tips toward the horizon. World-space strata remain fixed on pan.
 vec3 p=vec3(uv*vec2(1300.,975.),elevation);
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
 float face=(1.-abs(normal.z))*smoothstep(3.,11.,elevation)*detail;
 if(face>.015){
  vec2 q=vec2(p.x+.34*p.y,p.z+.22*p.x+.17*p.y);
  vec2 fault=textureLod(grain,q*vec2(.007,.009),0.).xy-.5;
  float seam=textureLod(grain,q*vec2(.012,.036)+fault*.008,0.).z-.5;
  float rock=textureLod(grain,q*vec2(.031,.054)+fault*.005,0.).w-.5;
  surface+=face*(.078*seam+.115*rock+.038*fault.x);
 }
 // Reserve zero for pixels outside of the atlas and one for dry land.
 color=vec4(surface,max(1./255.,texture(sea,uv).r));
}`;
const quad=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const shine=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D frame;
uniform vec2 center,view,turn;
uniform float z,cosine,perspective,seconds,pitch;
${waterShader}
void main(){
 vec4 land=texture(frame,uv);
 color=vec4(land.rgb,step(.001,land.a));
 if(land.a<.006)return;
 vec2 pos=vec2(uv.x,1.-uv.y);
 vec2 d=(pos-.5)*view;
 float y=d.y/(z*cosine+perspective*d.y);
 vec2 world=center+mat2(turn.x,-turn.y,turn.y,turn.x)*vec2(d.x*(1.-perspective*y)/z,y);
 if(land.a<.013){
  vec4 ripple=seaBand(world*vec2(1.7,3.8)+vec2(.25,-.85)*seconds);
  color.rgb+=vec3(.11,.18,.2)*smoothstep(.21,1.3,ripple.x+.49*ripple.y);
  return;
 }
 color.rgb=oceanLight(land.rgb,world,pos,seconds,z,pitch,max(0.,(land.a*255.-4.)*.25));
}`;

function renderer(canvas,img,a,sea,limit){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false});
 if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<img.width)return null;
 function program(vs,fs){
  const prog=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(prog,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  const loc={};
  gl.useProgram(prog);
  for(let i=0;i<gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);i++){
   const name=gl.getActiveUniform(prog,i).name;
   loc[name]=gl.getUniformLocation(prog,name);
  }
  return (v,ints={})=>{
   gl.useProgram(prog);
   if(loc.view)gl.uniform2f(loc.view,v.w,v.h);
   if(loc.center)gl.uniform2f(loc.center,v.x,v.y);
   if(loc.turn)gl.uniform2f(loc.turn,Math.cos(v.bearing),Math.sin(v.bearing));
   for(const [k,n] of Object.entries(ints))gl.uniform1i(loc[k],n);
   for(const [k,n] of Object.entries({z:v.z,cosine:v.cos,lift:v.lift,pitch:v.angle,perspective:v.perspective}))
    if(loc[k])gl.uniform1f(loc[k],n);
   return loc;
  };
 }
 const mesh=program(vertex,fragment),effects=program(quad,shine);
 const T=gl.TEXTURE_2D,A=gl.TEXTURE_2D_ARRAY;
 function bind(unit,target=T,filter=gl.LINEAR,wrap=gl.CLAMP_TO_EDGE){
  const texture=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(target,texture);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,p,wrap);
  gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);
  gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?filter:gl.LINEAR);
  return texture;
 }
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
 bind(0,T,gl.LINEAR_MIPMAP_LINEAR);
 gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(T);
 for(const [unit,data] of [[1,a],[2,sea]]){
  bind(unit);gl.texImage2D(T,0,gl.R8,img.width,img.height,0,gl.RED,gl.UNSIGNED_BYTE,data);
 }
 const indices=new Uint8Array(NX*NY),images=new Map();
 bind(3,T,gl.NEAREST);gl.texImage2D(T,0,gl.R8UI,NX,NY,0,gl.RED_INTEGER,gl.UNSIGNED_BYTE,indices);
 bind(4,A);gl.texImage3D(A,0,gl.RGBA8,1,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 let allocated=false;
 function upload(tiles){
  if(!tiles.size)return;
  gl.activeTexture(gl.TEXTURE4);
  if(!allocated){
   gl.texImage3D(A,0,gl.RGBA8,SIDE,SIDE,limit,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   allocated=true;
  }
  let changed=false;
  for(const [key,layer] of images)if(!tiles.has(key)){
   indices[key]=0;images.delete(key);changed=true;
  }
  for(const [key,tile] of tiles)if(!images.has(key)){
   let layer=1;
   while(indices.includes(layer))layer++;
   images.set(key,layer);indices[key]=layer;changed=true;
   gl.texSubImage3D(A,0,0,0,layer-1,SIDE,SIDE,1,gl.RGBA,gl.UNSIGNED_BYTE,tile);
  }
  if(changed){
   gl.activeTexture(gl.TEXTURE3);
   gl.texSubImage2D(T,0,0,0,NX,NY,gl.RED_INTEGER,gl.UNSIGNED_BYTE,indices);
  }
 }
 const noise=new Uint8Array(256*256*4);
 for(let i=0;i<noise.length;i++)noise[i]=Math.random()*256;
 bind(5,T,gl.LINEAR,gl.REPEAT);
 gl.texImage2D(T,0,gl.RGBA8,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,noise);
 const color=bind(6,T,gl.NEAREST),depth=gl.createRenderbuffer(),frame=gl.createFramebuffer();
 let width,height,animation=0,lastPaint=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const stop=()=>cancelAnimationFrame(animation);
 function draw(v,tiles){
  stop();
  const {w,h,z,lift,x,y}=v;
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
  if(width!==canvas.width||height!==canvas.height){
   width=canvas.width;height=canvas.height;
   gl.activeTexture(gl.TEXTURE6);
   gl.texImage2D(T,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
   gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,color,0);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Insufficient GPU memory');
  }
  gl.viewport(0,0,width,height);gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  upload(tiles);
  const u=mesh(v,{terrain:0,heightTex:1,sea:2,slots:3,tiles:4,grain:5});
  const step=lift===0?40:z<1.45?1.5:z<2.45?1:z<3.65?2/3:1/3;
  const [l,t,r,b]=extent(v),left=Math.floor(l/step)*step,top=Math.floor(t/step)*step;
  const cols=1+Math.ceil((r-left)/step),rows=Math.ceil((b-top)/step);
  gl.uniform2f(u.corner,left,top);
  gl.uniform1f(u.stepSize,step);gl.uniform1i(u.columns,cols);
  gl.uniform1f(u.detail,Math.min(1,Math.max(0,(z*width/w-2.7)/2.3)));
  gl.drawArrays(gl.TRIANGLE_STRIP,0,2*cols*rows);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
  const fx=effects(v,{frame:6,waveNoise:5});
  const paint=t=>{
   lastPaint=t;gl.uniform1f(fx.seconds,reduced.matches?0:t/1000);
   gl.drawArrays(gl.TRIANGLES,0,3);
  };
  paint(performance.now());
  let wet=false;
  for(let j=Math.floor(t*3);j<b*3&&!wet;j+=18)for(let i=Math.floor(l*3);i<r*3;i+=18)if(sea[j*3900+i]>=2){wet=true;break}
  function tick(t){
   if(reduced.matches||canvas.hidden||gl.isContextLost())return;
   if(!document.hidden&&t-lastPaint>=32)paint(t);
   animation=requestAnimationFrame(tick);
  }
  if(wet&&!reduced.matches)animation=requestAnimationFrame(tick);
 }
 return {draw,stop};
}

// Keep only the nearest visible tiles. A pan invalidates queued requests,
// and losing a single tile still leaves the entire overview to sample.
function stream(limit){
 const tiles=new Map(),pending=new Set();
 let requested=[],timer,raf,epoch=0;
 function load(){
  for(const k of requested){
   if(pending.size>=4)break;
   if(tiles.has(k)||pending.has(k))continue;
   pending.add(k);
   loadImage('detail/'+(k%NX)+'-'+Math.floor(k/NX)+'.webp').then(img=>{
    if(!requested.includes(k))return;
    if(tiles.size>=limit){
     const victim=[...tiles.keys()].find(id=>!requested.includes(id));
     if(victim===undefined)return;
     tiles.delete(victim);
    }
    tiles.set(k,img);
    if(!raf)raf=requestAnimationFrame(()=>{raf=null;epoch++;streamer.redraw?.()});
   }).catch(()=>{requested=requested.filter(i=>i!==k)})
    .finally(()=>{pending.delete(k);load()});
  }
 }
 const streamer={tiles,get version(){return epoch},schedule(v,ratio){
  clearTimeout(timer);requested=[];
  if(v.original||v.z*ratio<=2.7||v.z<1.85)return;
  timer=setTimeout(()=>{
   const [l,t,r,b]=extent(v);
   const dist=k=>{
    const [x,y]=project(v,(k%NX+.5)*TILE,(Math.floor(k/NX)+.5)*TILE,4);
    return Math.hypot(x-v.w/2,y-v.h/2)+2*Math.hypot(Math.max(0,-x,x-v.w),Math.max(0,-y,y-v.h));
   };
   for(let j=Math.floor(t/TILE);j<Math.min(NY,b/TILE);j++)
    for(let i=Math.floor(l/TILE);i<Math.min(NX,r/TILE);i++)requested.push(j*NX+i);
   requested=requested.sort((a,b)=>dist(a)-dist(b)).slice(0,limit);
   load();
  },105);
 }};
 return streamer;
}

export async function makeTerrain(canvas){
 const [img,a,sea]=await Promise.all([loadImage('terrain.webp'),loadImage('elevation.png').then(channel),loadImage('water.png').then(channel)]);
 function altitude(x,y){
  x=Math.max(0,Math.min(3898.999,x*3)); y=Math.max(0,Math.min(2923.999,y*3));
  const j=(y|0)*3900+(x|0),k=j+3900;
  const fx=x%1,fy=y%1;
  return ((a[j]*(1-fx)+a[j+1]*fx)*(1-fy)+(a[k]*(1-fx)+a[k+1]*fx)*fy)/6;
 }
 const limit=innerWidth<760?10:20,hd=stream(limit);
 let gpu,fallback,manuscript,position;
 function init(){
  try{gpu=renderer(canvas,img,a,sea,limit)}catch(error){console.warn('Switching to software terrain.',error)}
  canvas.dataset.renderer=gpu?'webgl2':'canvas';
 }
 init();
 const refresh=()=>window.dispatchEvent(new Event('resize'));
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();gpu?.stop();gpu=null;canvas.dataset.renderer='canvas';refresh();
 });
 canvas.addEventListener('webglcontextrestored',()=>{init();refresh()});
 const water=(x,y)=>!!sea[Math.round(x*3)+3900*Math.round(y*3)];
 return {altitude,water,hd,get gpu(){return !!gpu},
  async loadOriginal(){manuscript??=await loadImage('middle-earth-map-3.png')},
  draw(ctx,v){
   const {w,h,x,y,z,cos,original}=v;
   const key=[w,h,x,y,z,cos,v.bearing,original].join();
   if(key!==position){hd.schedule({...v},canvas.width/w);position=key}
   canvas.hidden=!gpu||original;
   if(gpu||original)fallback?.stop();
   if(original){
    gpu?.stop();
    ctx.save();ctx.translate(w/2,h/2);ctx.rotate(v.bearing);
    ctx.drawImage(manuscript,-x*z,-y*z,WIDTH*z,HEIGHT*z);ctx.restore();
   }else if(gpu){
    try{gpu.draw({...v},hd.tiles)}
    catch(e){console.warn('Switching to software terrain.',e);gpu.stop();gpu=null;canvas.dataset.renderer='canvas';refresh()}
   }else{
    fallback??=software(img,a,sea,altitude);
    fallback(ctx,v,hd.tiles);
   }
  }
 };
}
