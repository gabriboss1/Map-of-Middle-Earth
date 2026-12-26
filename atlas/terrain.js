import {setImage} from './media.js?v=17';
import {extent,project} from './camera.js?v=17';
import {waterShader,cascades} from './sea.js?v=17';
import {makeGrove} from './forest.js?v=17';
import {software} from './software.js?v=17';
import {roadField,roadShader} from './roads.js?v=17';
import {unpackRelief,packRelief,side as reliefSide,elevationSampler} from './relief.js?v=17';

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
uniform highp usampler2D slots;
uniform highp usampler2DArray relief;
uniform vec2 center,view,corner,turn;
uniform int columns;
uniform float z,cosine,lift,stepSize,perspective;
out vec2 uv;
out float elevation;
out float leaves;
out vec3 smoothRock;
float ridge(ivec2 p,int layer){
 return float(texelFetch(relief,ivec3(p,layer),0).r&4095u);
}
void main(){
 int row=gl_VertexID/(2*columns);
 int col=(gl_VertexID/2)%columns;
 if((row&1)==1) col=columns-1-col;
 vec2 p=min(corner+vec2(col,row+(gl_VertexID&1))*stepSize,vec2(1300.,975.));
 uv=p/vec2(1300.,975.);
 float h=textureLod(heightTex,(p*3.+.5)/vec2(3900.,2925.),0.).r*42.5;
 // All mesh steps are multiples of 1/12. Snap to the integer sample
 // rather than linearly filtering two independent bytes of a height.
 ivec2 cell=clamp(ivec2(p/81.25),ivec2(0),ivec2(15,11));
 uint slot=texelFetch(slots,cell,0).r;
 smoothRock=vec3(0.);
 leaves=0.;
 if(slot>128u){
  int layer=int(slot)-129;
  vec2 fine=clamp(round(p*24.)*.5-vec2(cell)*975.,vec2(0.),vec2(975.));
  ivec2 localIndex=ivec2(fine);
  uint bits=texelFetch(relief,ivec3(localIndex,layer),0).r;
  h=float(bits&4095u)/96.;
  if(stepSize<.08){
   // Refine steep rock faces at the closest scale. Half-samples sit
   // on the continuous height surface, including across tile edges.
   ivec2 hi=ivec2(ceil(fine));
   vec2 f=fract(fine);
   float east=ridge(ivec2(hi.x,localIndex.y),layer);
   float south=ridge(ivec2(localIndex.x,hi.y),layer);
   h=mix(mix(h,east/96.,f.x),mix(south,ridge(hi,layer),f.x)/96.,f.y);
  }
  leaves=float(bits>>12u)/15.;
  if(z>7.){
   // The two samples span 2/12 map units, or 16 elevation ticks.
   // Interpolate the slope across triangles so light follows the ridge.
   ivec2 d=clamp(localIndex,ivec2(1),ivec2(974));
   ivec2 dx=ivec2(1,0),dy=ivec2(0,1);
   smoothRock=normalize(vec3(ridge(d-dx,layer)-ridge(d+dx,layer),
                             ridge(d-dy,layer)-ridge(d+dy,layer),16.));
  }
 }
 elevation=h;
 vec2 local=mat2(turn.x,turn.y,-turn.y,turn.x)*(p-center);
 float w=max(.33,1.-perspective*local.y);
 vec2 rel=local*vec2(1.,cosine)-vec2(0.,h*lift);
 gl_Position=vec4((rel*z/view)*vec2(2.,-2.),-local.y/1800.*w,w);
}`;
const fragment=`#version 300 es
precision highp float;
uniform sampler2D terrain,sea,grain,schist;
in float elevation;
in float leaves;
in vec3 smoothRock;
uniform highp sampler2DArray tiles,banks;
uniform highp usampler2D slots;
uniform float detail,z;
in vec2 uv;
out vec4 color;
${roadShader}
// Use the exposed-rock texture even along low falls. Limit the effect
// to the same shoulders as the fallback, fading into the existing relief.
float cascadeRock(vec3 p,float steep){
 float r=1.;
 ${cascades.map(([x,y,,,,radius])=>
   `{vec2 d=p.xy-vec2(${x},${y}); r=min(r,dot(d,d)/${(radius*radius).toFixed(3)});}`).join('\n ')}
 if(r>=1.)return 0.;
 vec2 seam=vec2(2.7*p.x+.61*p.y,2.1*p.y-1.6*p.z);
 vec2 chips=vec2(9.1*p.x-p.z,8.*p.y-3.1*p.z);
 float ridge=textureLod(grain,seam/256.,0.).x-.5;
 float grit=textureLod(grain,chips/256.,0.).g-.5;
 float lip=(1.-r)*smoothstep(.05,.4,steep)*(1.03+2.34*ridge+1.34*grit);
 return smoothstep(0.,1.,lip);
}
// Project a continuous chipped stone surface over the edges of cliffs.
// The bedding shares a slanted vertical coordinate on both cliff faces.
// Cross the dominant joint direction with a broken, finer set of seams.
float stone(vec2 uv,float lod){
 float beds=textureLod(schist,uv*vec2(.036,.073),max(0.,lod)).r-.502;
 vec2 diagonal=vec2(uv.x+.18*uv.y,uv.y-.18*uv.x);
 float chips=textureLod(schist,diagonal*vec2(.119,.143),max(0.,lod+1.12)).r-.502;
 float sand=textureLod(schist,uv*.296,max(0.,lod+2.35)).r-.502;
 float crack=1.-smoothstep(-.39,-.27,beds+.24*chips);
 return .52*beds+.74*chips+.52*sand-.24*crack;
}
// Break the beds along tilted planes. A different joint offsets each
// layer, with narrow dark cuts and a light edge on the exposed upper lip.
float cleave(vec3 p,float footprint,float grit){
 vec2 face=vec2(.82*p.x+.58*p.y,.58*p.x-.82*p.y);
 float h=.91*p.z+.32*face.x-.46*face.y;
 vec2 k=vec2(face.x+.14*p.z,face.y-.26*p.z);
 vec3 block=textureLod(grain,k*.0043,0.).xyz-.5;
 float sheet=h*2.7+.13*face.y+.32*block.x;
 float shear=1.34*k.y+.73*k.x+block.z*.42+.05*grit;
 float slip=fract(shear);
 float band=fract(sheet+.083*floor(shear)+.074*grit);
 float end=fract(k.x*1.72-.88*k.y+block.y*.42+.13*floor(sheet)+.07*grit);
 float line=min(min(slip,1.-slip),min(end,1.-end));
 float lip=smoothstep(.72,.955,band)*(1.-smoothstep(.955,1.,band));
 float groove=1.-smoothstep(.0,.13,band);
 float cut=1.-smoothstep(.005,.065,line);
 float faceLight=textureLod(grain,(vec2(floor(sheet),floor(shear+floor(end)*.13))+.5)/256.,0.).b-.5;
 float relief=.13*lip-.17*groove-.155*cut+.15*faceLight;
 return relief*(1.-smoothstep(.01,.055,footprint));
}
void main(){
 vec3 surface=texture(terrain,uv).rgb;
 float mask=0.;
 float wet=texture(sea,uv+vec2(.5)/vec2(3900.,2925.)).r;
 float bank=8.;
 float stream=0.;
 if(detail>0.){
  vec2 cell=min(uv*vec2(16.,12.),vec2(15.99999,11.99999));
  uint layer=texelFetch(slots,ivec2(cell),0).r;
  if(layer>0u){
   vec3 coord=vec3((fract(cell)*975.+4.)/983.,float((layer&127u)-1u));
   vec4 texel=textureLod(tiles,coord,0.);
   surface=mix(surface,texel.rgb,detail);
   if(layer>128u){
    mask=texel.a;
    vec2 sampleAt=(fract(cell)*487.5+2.5+.5*mod(floor(cell),2.))/492.;
    vec3 channel=textureLod(banks,vec3(sampleAt,coord.z),0.).rgb*255.;
    bank=(128.-channel.r)/60.;
    stream=smoothstep(14.,106.,length(channel.gb-128.));
   }
  }
 }
 // A second texture projection on cliff faces reduces stretching as the
 // camera tips toward the horizon. World-space strata remain fixed on pan.
 vec3 p=vec3(uv*vec2(1300.,975.),elevation);
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
 if(smoothRock.z>0.)normal=normalize(smoothRock);
 float pixel=max(length(dFdx(p)),length(dFdy(p)));
 // Resolve gravel, the wet lip and translucent shallows against the
 // same continuous signed distance as the riverbed, even on a steep face.
 if(bank<6.&&z>=6.){
  vec3 sand=textureLod(grain,p.xy*.029,0.).rgb-.5;
  float pebbles=textureLod(grain,p.xy*.144+.004*sand.xy,0.).b-.5;
  bank+=.068*sand.g+.034*pebbles+.029*sand.b;
  float feather=clamp(pixel*.83,.018,.104);
  float inside=1.-smoothstep(-feather,feather,bank);
  float close=smoothstep(6.,21.,z);
  bool inland=stream>.15||wet<.013||p.z>.29;
  float code=inland?2.:max(4.-min(bank,0.)*4.,wet*255.);
  wet=inside>.5?code/255.:0.;
  if(bank> -1.08&&bank<.8&&mask<.35){
   float shore=1.-smoothstep(.0,.47+.09*sand.r,abs(bank));
   float edge=1.-smoothstep(0.,.11,abs(bank));
   vec3 drift=mix(vec3(.71,.63,.443),vec3(.417,.433,.351),max(stream,smoothstep(.01,.58,p.z)));
   vec3 stones=drift+.165*sand.r+.27*pebbles+.13*sand.b;
   surface=mix(surface,stones,close*shore*(.44+.16*inside));
   surface=mix(surface,vec3(.103,.336,.32)+.096*sand.b,close*inside*shore*.31);
   surface*=1.-edge*.19*close;
  }
  // Where a road traverses a stream, show its stony shallows beneath
  // the current. Leave the water mask intact, even between wheel ruts.
  if(inside>.5&&stream>.15&&mask>.12){
   float ford=smoothstep(.15,.55,mask+pebbles*.19)*close;
   float gravel=pebbles*.25+sand.r*.19;
   float rock=smoothstep(.21,.41,sand.g+.45*pebbles);
   vec3 bed=mix(vec3(.32,.43,.364),vec3(.692,.641,.49),rock);
   surface=mix(surface,bed+gravel,ford*(.53+.32*rock));
  }
 }
 if(z>7.&&wet<.002){
  float close=smoothstep(7.,24.,z);
  vec3 n=normal.z<0.?-normal:normal;
  float steep=1.-abs(n.z);
  float ledge=steep>.05?cascadeRock(p,steep):0.;
  float outcrop=max(ledge,smoothstep(5.,12.,p.z)*(.25+.75*smoothstep(.02,.47,steep)));
  float fine=smoothstep(17.,48.,z);
  vec2 seed=textureLod(grain,p.xy*.061,0.).rg-.5;
  float grit=textureLod(grain,(p.xy+.06*seed)*.159,0.).b-.5;
  surface+=close*(.048*seed.x+.058*grit*fine);
  if(leaves>.001){
   // Low foliage remains visible beneath and between the open branches.
   // Tilt the grain off the ground plane to texture the sides of each tuft.
   vec2 bough=p.xy+vec2(.72,-.34)*p.z;
   vec3 bud=textureLod(grain,bough*.041,0.).rgb-.5;
   float tuft=textureLod(grain,(bough+.049*bud.xy)*.108,0.).b-.5;
   float brush=close*smoothstep(0.,.47,leaves+.061*bud.x);
   float fleck=.23*bud.g+.26*tuft+.17*fine*grit;
   float under=smoothstep(10.,23.,z);
   surface=mix(surface,vec3(.126,.219,.137)+.05*seed.y,brush*under*.72);
   surface+=brush*(vec3(.95,1.,.61)*fleck*(1.-.41*under)-.135*surface);
   outcrop*=1.-brush;
  }
  if(outcrop>.01){
   vec3 weights=n*n;
   weights*=weights;
   weights/=weights.x+weights.y+weights.z;
   float lod=log2(max(.001,pixel)*39.);
   float bed=-1.24*p.z+.19*p.x-.24*p.y;
   float strata=weights.x*stone(vec2(p.y+.16*p.x,bed),lod)
               +weights.y*stone(vec2(p.x-.12*p.y,bed)+13.7,lod)
               +weights.z*stone(p.xy+vec2(.24,-.14)*p.z,lod);
   float light=dot(n,normalize(vec3(-.72,-.43,.53)));
   surface=mix(surface,vec3(.404,.38,.353)*(.89+.26*light),.68*close*ledge*(1.-smoothstep(.06,.38,mask)));
   float snow=smoothstep(.56,.89,surface.b+.2*strata)*(1.-.6*steep);
   float gain=close*outcrop*(1.-smoothstep(.06,.38,mask));
   // Cool the shadows, and let the bright edges of the flakes stand
   // out against a dark face without turning crevices pure black.
   float flake=strata*(.39+.135*fine)+cleave(p,pixel,strata);
   vec3 tint=mix(vec3(.66,.78,.85),vec3(1.,.96,.89),smoothstep(-.16,.22,flake));
   surface+=gain*((tint*flake+.114*(light-.13)+.026)*(1.-.57*snow));
  }
  if(z>43.){
   vec3 dust=textureLod(grain,(p.xy+vec2(.52,-.72)*p.z)*.305,0.).rgb-.5;
   float blade=textureLod(grain,(p.xy+.026*seed)*vec2(.18,.071),0.).r-.5;
   float soil=(1.-outcrop)*(1.-smoothstep(.18,.5,mask));
   surface+=smoothstep(43.,95.,z)*(.098*dust.x+soil*(.095*blade+.038*dust.z));
  }
  if(mask>.2)surface=surfaceRoad(surface,p.xy,mask,z,p.z);
 }
 // Reserve zero for pixels outside of the atlas and one for dry land.
 color=vec4(surface,max(1./255.,wet));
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
uniform highp sampler2D frame,viewDepth;
uniform highp sampler2DArray banks;
uniform highp usampler2D slots;
uniform vec2 center,view,turn;
uniform float z,cosine,perspective,seconds,pitch;
${waterShader}
void main(){
 vec4 land=texture(frame,uv);
 color=vec4(land.rgb,step(.001,land.a));
 if(land.a<.006)return;
 vec2 pos=vec2(uv.x,1.-uv.y);
 vec2 d=(pos-.5)*view;
 // Recover the actual river position from the terrain depth. A projected
 // sea-level plane would slide over high lakes whenever the camera moves.
 float y=(.5-texture(viewDepth,uv).r)*3600.;
 vec2 world=center+mat2(turn.x,-turn.y,turn.y,turn.x)*vec2(d.x*max(.33,1.-perspective*y)/z,y);
 vec2 cell=clamp(world/81.25,vec2(0.),vec2(15.99999,11.99999));
 uint layer=texelFetch(slots,ivec2(cell),0).r;
 vec2 drift=vec2(0.);
 float shore=1.;
 if(layer>128u){
  vec2 p=(fract(cell)*487.5+2.5+.5*mod(floor(cell),2.))/492.;
  vec3 flow=textureLod(banks,vec3(p,float(layer-129u)),0.).rgb*255.;
  drift=(flow.gb-128.)/123.;
  shore=max(0.,(flow.r-128.)/60.);
 }
 if(land.a<.013)color.rgb=channelLight(land.rgb,world,drift,shore,seconds,z);
 else color.rgb=oceanLight(land.rgb,world,pos,seconds,z,pitch,max(0.,(land.a*255.-4.)*.25));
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
 const mesh=program(vertex,fragment),effects=program(quad,shine),grove=makeGrove(gl,program);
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
 bind(7,A,gl.NEAREST);gl.texImage3D(A,0,gl.R16UI,1,1,1,0,gl.RED_INTEGER,gl.UNSIGNED_SHORT,null);
 bind(9,A);gl.texImage3D(A,0,gl.RGBA8,1,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 let allocated=false,precise=false;
 function upload(tiles){
  if(!tiles.size)return;
  gl.activeTexture(gl.TEXTURE4);
  if(!allocated){
   gl.texImage3D(A,0,gl.RGBA8,SIDE,SIDE,limit,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   allocated=true;
  }
  let changed=false;
  for(const key of images.keys())if(!tiles.has(key)){
   indices[key]=0;images.delete(key);changed=true;
  }
  for(const [key,tile] of tiles){
   if(images.get(key)===(tile.heights||null))continue;
   // A texture may already be visible when its precise surface arrives.
   // Update both in the same slot before publishing the new lookup.
   let layer=1;
   if(indices[key])layer=indices[key]&127;
   else while(indices.includes(layer)||indices.includes(layer+128))layer++;
   images.set(key,tile.heights||null);indices[key]=layer+(tile.heights?128:0);changed=true;
   gl.activeTexture(gl.TEXTURE4);
   const source=tile.pixels?new Uint8Array(tile.pixels.buffer):tile;
   gl.texSubImage3D(A,0,0,0,layer-1,SIDE,SIDE,1,gl.RGBA,gl.UNSIGNED_BYTE,source);
   if(tile.heights){
    gl.activeTexture(gl.TEXTURE7);
    if(!precise){
     gl.texImage3D(A,0,gl.R16UI,reliefSide,reliefSide,limit,0,gl.RED_INTEGER,gl.UNSIGNED_SHORT,null);
     gl.activeTexture(gl.TEXTURE9);
     gl.texImage3D(A,0,gl.RGBA8,492,492,limit,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
     gl.activeTexture(gl.TEXTURE7);
     precise=true;
    }
    gl.texSubImage3D(A,0,0,0,layer-1,reliefSide,reliefSide,1,gl.RED_INTEGER,gl.UNSIGNED_SHORT,packRelief(tile.heights));
    gl.activeTexture(gl.TEXTURE9);
    gl.texSubImage3D(A,0,0,0,layer-1,492,492,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(tile.heights.banks.buffer));
   }
  }
  if(changed){
   gl.activeTexture(gl.TEXTURE3);
   gl.texSubImage2D(T,0,0,0,NX,NY,gl.RED_INTEGER,gl.UNSIGNED_BYTE,indices);
  }
 }
 const noise=new Uint8Array(256*256*4);
 // Keep the cuts in the same places on reload and GPU recovery.
 let state=391071;
 for(let i=0;i<noise.length;i++){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  noise[i]=state>>>24;
 }
 bind(5,T,gl.LINEAR,gl.REPEAT);
 gl.texImage2D(T,0,gl.RGBA8,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,noise);
 bind(8,T,gl.LINEAR_MIPMAP_LINEAR,gl.REPEAT);
 gl.texImage2D(T,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([128]));
 let stoneReady=false;
 const color=bind(6,T,gl.NEAREST),depth=bind(10,T,gl.NEAREST),frame=gl.createFramebuffer();
 let width,height,animation=0,lastPaint=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const stop=()=>cancelAnimationFrame(animation);
 function draw(v,tiles,stone){
  stop();
  if(stone&&!stoneReady){
   gl.activeTexture(gl.TEXTURE8);
   gl.texImage2D(T,0,gl.R8,1024,1024,0,gl.RED,gl.UNSIGNED_BYTE,stone);
   gl.generateMipmap(T);
   stoneReady=true;
  }
  const {w,h,z,lift,x,y}=v;
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
  if(width!==canvas.width||height!==canvas.height){
   width=canvas.width;height=canvas.height;
   gl.activeTexture(gl.TEXTURE6);
   gl.texImage2D(T,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.activeTexture(gl.TEXTURE10);
   gl.texImage2D(T,0,gl.DEPTH_COMPONENT24,width,height,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,color,0);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,T,depth,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Insufficient GPU memory');
  }
  gl.viewport(0,0,width,height);gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  upload(tiles);
  const u=mesh(v,{terrain:0,heightTex:1,sea:2,slots:3,tiles:4,grain:5,relief:7,schist:8,banks:9});
  const [l,t,r,b]=extent(v);
  let step=lift===0&&z<=7?40:z<1.45?1.5:z<2.45?1:z<3.65?2/3:z<8?1/3:z<20?1/6:z<64?1/12:1/24;
  while((r-l)*(b-t)>step*step*1900000)step*=2;
  const left=Math.floor(l/step)*step,top=Math.floor(t/step)*step;
  const cols=1+Math.ceil((r-left)/step),rows=Math.ceil((b-top)/step);
  gl.uniform2f(u.corner,left,top);
  gl.uniform1f(u.stepSize,step);gl.uniform1i(u.columns,cols);
  gl.uniform1f(u.detail,Math.min(1,Math.max(0,(z*width/w-2.7)/2.3)));
  gl.drawArrays(gl.TRIANGLE_STRIP,0,2*cols*rows);
  if(z>10)grove(v,Array.from(tiles.values(),tile=>tile.heights),width/w);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
  const fx=effects(v,{frame:6,waveNoise:5,viewDepth:10,slots:3,banks:9});
  const paint=t=>{
   lastPaint=t;gl.uniform1f(fx.seconds,reduced.matches?0:t/1000);
   gl.drawArrays(gl.TRIANGLES,0,3);
  };
  paint(performance.now());
  let wet=false;
  const spacing=z>=10?1:z>=4?3:12;
  for(let j=Math.floor(t*3);j<b*3&&!wet;j+=spacing)for(let i=Math.floor(l*3);i<r*3;i+=spacing)if(sea[j*3900+i]>=2){wet=true;break}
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
 const tiles=new Map(),pending=new Set(),pendingHeights=new Set();
 const fields=new Array(NX*NY);
 const scratch=document.createElement('canvas'),ctx=scratch.getContext('2d',{willReadFrequently:true});
 const fineLimit=innerWidth<760?6:10;
 let requested=[],near=[],timer,raf,epoch=0;
 function pixels(img){
  scratch.width=img.width;scratch.height=img.height;
  ctx.drawImage(img,0,0);
  return ctx.getImageData(0,0,img.width,img.height).data;
 }
 function changed(){
  if(!raf)raf=requestAnimationFrame(()=>{raf=null;epoch++;streamer.redraw?.()});
 }
 let loadingStone=false;
 function loadStone(){
  if(loadingStone||streamer.stone)return;
  loadingStone=true;
  loadImage('stone.webp').then(image=>{
   if(image.width!==1024||image.height!==1024)return;
   streamer.stone=channel(image);
   changed();
  }).catch(()=>{}).finally(()=>{loadingStone=false});
 }
 function refine(){
  for(const k of near){
   if(pendingHeights.size>=2)break;
   const tile=tiles.get(k);
   if(!tile||tile.heights||pendingHeights.has(k))continue;
   pendingHeights.add(k);
   const x=k%NX,y=k>>4;
   const filename=x+'-'+y+'.webp';
   Promise.all([loadImage('relief/'+filename),loadImage('banks/'+filename)]).then(([relief,banks])=>{
    if(!near.includes(k)||tiles.get(k)!==tile)return;
    if([relief,banks].some(t=>t.width!==492||t.height!==492))throw Error('Incorrect relief tile size');
    // Keep only nearby fine buffers. They share the texture tile's lifetime.
    const active=[...tiles.keys()].filter(id=>fields[id]);
    if(active.length>=fineLimit){
     const old=active.find(id=>!near.includes(id));
     if(old===undefined)return;
     fields[old]=tiles.get(old).heights=tiles.get(old).pixels=null;
    }
    const heights=unpackRelief(pixels(relief),x,y);
    heights.banks=pixels(banks);
    const rgba=pixels(tile),mask=roadField(x,y);
    for(let i=0;i<mask.length;i++)rgba[i*4+3]=mask[i];
    tile.pixels=rgba;
    fields[k]=tile.heights=heights;
    changed();
   }).catch(()=>{near=near.filter(i=>i!==k)})
     .finally(()=>{pendingHeights.delete(k);refine()});
  }
 }
 function load(){
  refine();
  for(const k of requested){
   if(pending.size>=4)break;
   if(tiles.has(k)||pending.has(k))continue;
   pending.add(k);
   loadImage('detail/'+(k%NX)+'-'+Math.floor(k/NX)+'.webp').then(img=>{
    if(!requested.includes(k))return;
    if(tiles.size>=limit){
     const victim=[...tiles.keys()].find(id=>!requested.includes(id));
     if(victim===undefined)return;
     tiles.delete(victim);fields[victim]=null;
    }
    tiles.set(k,img);
    changed();
   }).catch(()=>{requested=requested.filter(i=>i!==k)})
    .finally(()=>{pending.delete(k);load()});
  }
 }
 const streamer={tiles,fields,get version(){return epoch},schedule(v,ratio){
  clearTimeout(timer);requested=[];near=[];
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
   if(v.z>=6){near=requested.slice(0,fineLimit);loadStone()}
   load();
  },105);
 }};
 return streamer;
}

export async function makeTerrain(canvas){
 const [img,a,sea]=await Promise.all([loadImage('terrain.webp?v=17'),loadImage('elevation.png?v=17').then(channel),loadImage('water.png?v=17').then(channel)]);
 const limit=innerWidth<760?10:16,hd=stream(limit);
 const altitude=elevationSampler(a,hd.fields);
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
    try{gpu.draw({...v},hd.tiles,hd.stone)}
    catch(e){console.warn('Switching to software terrain.',e);gpu.stop();gpu=null;canvas.dataset.renderer='canvas';refresh()}
   }else{
    fallback??=software(img,a,sea,altitude);
    fallback(ctx,v,hd.tiles,hd.stone);
   }
  }
 };
}
