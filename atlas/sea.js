// Lip centre, downstream axis, second drop (or zero) and local reach.
// Both renderers use the same positions as the steps in falls.h.
export const cascades=[
 [775.684,599.219, .41,.912,0,4,3.15],     // Rauros
 [864.8,173.9, .8,.6,2.15,4,3.25],        // River Running
 [597.949,382.129, -.94,.342,1.46,3.5,2.6], // Stair Falls
 [842.969,647.461, -1,0,0,2.4,1.9],       // Henneth Annûn
 [625.879,482.422, .848,.53,0,2.4,1.9]    // Wellinghall
];
const cascadeSites=cascades.map(site=>{
 const [x,y,dx,dy,twin,w,h]=site.map(n=>n.toFixed(3));
 return `if(abs(p.x-${x})<${w} && abs(p.y-${y})<${h}){
   rel=p-vec2(${x},${y});flow=vec2(${dx},${dy});twin=${twin};
 }`;
}).join('else ');

// The wave field is anchored to map coordinates. Each octave samples
// independent, repeatable random channels at its own heading and phase.
// Distances are in the atlas grid and t is elapsed time in seconds.
export const waterShader = `
uniform highp sampler2D waveNoise;
vec4 seaBand(vec2 p) {
  vec2 u = floor(p), f = p-u;
  f = f*f*(3.0 - 2.0*f);
  return textureLod(waveNoise, (u+f+0.5)/256.0, 0.0)*2.0-1.0;
}
// A local velocity transports short ripples over each bend. Two overlapping
// time windows keep the displacement bounded where adjoining currents turn.
vec4 advection(vec2 p,vec2 velocity,float t,vec2 frequency){
  float phase=fract(t),other=fract(t+.5);
  vec4 a=seaBand((p-velocity*phase)*frequency);
  vec4 b=seaBand((p-velocity*other)*frequency+21.08);
  return mix(a,b,abs(2.*phase-1.));
}
// The tall sheets run down the actual lip in the relief. Across the lip,
// long strands separate the flow. Time of flight along them varies with
// the square root of the distance fallen. Eddies disperse below the ledge.
vec3 cascadeLight(vec3 water,vec2 p,float time,float close){
  vec2 rel,flow;
  float twin=0.;
  ${cascadeSites}
  else return water;
  float along=dot(rel,flow),across=dot(rel,vec2(flow.y,-flow.x));
  if(twin>.0 && along>twin-.65)along-=twin;
  if(along<-.83||along>1.92)return water;
  float fall=sqrt(max(0.,along+.34));
  vec4 thread=seaBand(vec2(across*6.4,fall*2.7-time*1.35));
  vec4 silk=seaBand(vec2(24.*across+.32*thread.x,fall*5.6-time*3.13));
  vec4 spray=seaBand(vec2(across*51.+silk.y,fall*18.6-time*9.));
  vec4 boil=seaBand(vec2(across*8.6,along*13.4-time*2.55)+.83*thread.zy);
  float veil=smoothstep(-.72,-.25,along+.09*thread.z)*(1.-smoothstep(.19,.62,along));
  float streak=.48+.36*thread.x+.28*silk.w+.21*spray.x*close;
  vec3 sheet=mix(vec3(.104,.321,.366),vec3(.939,.987,.966),clamp(streak,0.,1.));
  sheet+=.13*exp2(-82.*(along+.21)*(along+.21));
  water=mix(water,sheet,veil*(.45+.53*close));
  float plume=smoothstep(.03,.46,along+.17*boil.b)*(1.-smoothstep(.37,1.63,along+.32*thread.x));
  float bubbles=smoothstep(-.79,.65,boil.y+.54*spray.x+.32*silk.x);
  return mix(water,vec3(.91,.97,.94),plume*(.37+.57*bubbles));
}
vec3 channelLight(vec3 base,vec2 p,vec2 current,float bank,float time,float zoom){
  float reach=smoothstep(.04,.62,bank);
  float speed=clamp(length(current),0.,1.);
  float close=smoothstep(7.,38.,zoom);
  float fine=smoothstep(24.,86.,zoom);
  vec2 velocity=.31*current+vec2(.036,.024);
  vec4 wind=seaBand(vec2(.63*p.x-.24*p.y,2.4*p.y+.4*p.x)-time*vec2(.06,.27));
  vec4 wave=advection(p+.045*wind.xy,velocity,.42*time,vec2(4.5,9.));
  vec4 fleck=advection(p+.024*wave.zw,velocity*1.17,.59*time,vec2(13.,29.));
  vec4 fineWave=advection(p+.006*wave.xy,velocity,.76*time,vec2(28.,59.));
  vec2 n=.49*wind.xy+(.21+.25*close)*wave.xy+.34*close*fleck.zw+.22*fine*fineWave.xy;
  float crest=dot(n,vec2(-.34,.87))+.17*wave.w;
  float mirror=smoothstep(-.4,.85,crest+.16*wind.b);
  vec3 water=base*(.87+.16*crest)+vec3(.113,.191,.227)*mirror;
  // Pale, broken riffles over submerged stones. Retain the darker pool
  // colour when the stream opens into a lake or passes into shadow.
  float edge=speed*(1.-smoothstep(.0,.48,bank));
  float ripple=smoothstep(.53,1.04,fleck.x+.4*wave.b+.22*fineWave.z);
  water+=vec3(.49,.53,.49)*edge*ripple*(.21+.53*close);
  vec2 d=n-vec2(-.24,.49);
  float sun=exp2(-dot(d,d)*(43.+104.*close));
  float sparkle=(.33+.67*close)*(.43+.57*reach)*sun;
  water+=sparkle*vec3(1.63,1.36,.88);
  return cascadeLight(mix(base,water,.46+.45*close),p,time,close);
}
vec3 oceanLight(vec3 base, vec2 world, vec2 viewport, float time, float zoom, float pitch, float depth) {
  // Swell, cross sea and short wind ripples. Warp the short waves by the
  // longer ones so highlights gather along the crests in uneven streaks.
  float t = .72*time;
  vec2 p = vec2(world.x + .042*world.y, world.y - .043*world.x);
  vec4 swell = seaBand(p*vec2(.019,.059)+vec2(.021,-.085)*t);
  vec4 longWave = seaBand((p+2.7*swell.zw)*vec2(.052,.23)+vec2(-.045,.18)*t);
  vec2 q = p+1.25*longWave.zw+1.0*swell.xy;
  vec4 crest = seaBand(vec2(q.x-.27*q.y,q.y+.09*q.x)*vec2(.12,.47)+vec2(.075,-.31)*t);
  vec4 chop  = seaBand(vec2(p.x+.4*p.y,p.y-.17*p.x)*vec2(.228,.84)+.29*crest.zw+vec2(-.16,-.45)*t);
  vec2 ripple = vec2(p.x-.24*p.y,p.y+.13*p.x)+.18*chop.zw+.18*crest.zw;
  vec4 cap = seaBand(ripple*vec2(.42,1.51)+vec2(.2,.62)*t);
  vec4 fine = seaBand((p+cap.xy*.087)*vec2(1.0,3.54)+vec2(.38,-.88)*t);
  float close = smoothstep(1.1,4.0,zoom);
  float micro = smoothstep(4.0,10.0,zoom);
  vec2 normal = .23*swell.xy+.30*longWave.xy+.39*crest.xy+.43*chop.xy+.35*cap.xy+(.12+.18*close)*fine.xy;
  if (micro>0.0) normal+=micro*.21*seaBand(p*vec2(2.84,7.19)+.32*fine.zw+vec2(-.63,1.4)*t).zw;
  if(zoom>14.){
    vec4 flutter=seaBand(p*vec2(6.6,17.4)+.43*fine.xy+vec2(-.51,1.88)*t);
    vec4 spark=seaBand(p*vec2(18.9,45.1)+.26*flutter.zw+vec2(.47,-2.14)*t);
    normal+=.156*smoothstep(14.,42.,zoom)*flutter.xz+.11*smoothstep(38.,92.,zoom)*spark.yw;
  }
  // Reflection of a warm sky. A broad lobe provides a soft haze beneath a
  // narrower directional lobe that lights individual wave facets.
  float slope = normal.y-.23*normal.x;
  vec3 water = base*(1.0+.12*slope+.032*swell.z);
  water += vec3(.105,.175,.21)*smoothstep(.08,1.34,slope+.23);
  float angle = pitch/60.0;
  vec2 path = viewport - vec2(.15,.62);
  path.x -= .055*path.y;
  vec2 target = path*vec2(6.94,2.4-.94*angle);
  vec2 d = normal-target;
  float r2 = dot(d,d);
  float haze = exp2(-2.2*dot(target,target));
  float sheen = exp2(-7.0*r2);
  float glint = exp2(-r2*(125.+95.*close));
  float sun = (.18*haze + .28*sheen + 2.55*glint)*(.78+.36*angle)*(.34+.66*smoothstep(.4,14.,depth));
  water += sun*vec3(1.,.735,.37);
  water = mix(water, vec3(1.,.981,.87), smoothstep(.65,1.4,sun));
  // Crests tighten and break into strands of foam at the edge of a shoal.
  if (depth < 8.0) {
    float edge = depth+.23*chop.w+.14*cap.b+.07*fine.w;
    float phase = edge*.40+.16*t+.24*longWave.z+.09*crest.z;
    float breaking = abs(fract(phase)-.5);
    float foam = (1.0-smoothstep(.015,.16,breaking))*(.6+.34*cap.z+.13*fine.y);
    foam *= (1.0-smoothstep(.7,8.,depth))*smoothstep(-.42,.74,crest.x+.36*chop.z+.32);
    foam += (1.0-smoothstep(.18,1.20,edge))*(.57+.26*cap.z);
    water = mix(water,vec3(.94,1.,.98),min(.96,foam));
  }
  return min(water,vec3(1.));
}
`;

