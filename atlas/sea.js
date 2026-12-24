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

