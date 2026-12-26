// Make a seamless, single-channel detail map for the steep faces. Heights
// here are in texels, not the atlas grid. Use the same lighting in both
// renderers. Regenerate with node stone.mjs ../dist from cartography/.
import {execFileSync} from 'node:child_process';
const side=1024,mask=side-1;
function hash(x,y){
 let a=Math.imul(x,0x68e31da4)^Math.imul(y,0x1b56c4e9);
 a=Math.imul(a^(a>>>13),0x85ebca6b);
 return ((a^(a>>>16))>>>0)/2147483648-1;
}
// Wrap both integer lattice vectors at the texture boundary. The cell
// diagonal can point either way, leaving a continuous, faceted surface.
function cut(x,y,p){
 const i=Math.floor(x*p),j=Math.floor(y*p),u=x*p-i,v=y*p-j;
 const a=i&(p-1),b=j&(p-1),c=(i+1)&(p-1),d=(j+1)&(p-1);
 if(hash(a-12,b+39)>0){
  return u>v ? (1-u)*hash(a,b)+(u-v)*hash(c,b)+v*hash(c,d)
             : (1-v)*hash(a,b)+(v-u)*hash(a,d)+u*hash(c,d);
 }
 return u+v<1 ? (1-u-v)*hash(a,b)+u*hash(c,b)+v*hash(a,d)
              : (u+v-1)*hash(c,d)+(1-u)*hash(a,d)+(1-v)*hash(c,b);
}
const H=new Float32Array(side*side),albedo=new Float32Array(side*side);
const clamp=t=>Math.max(0,Math.min(1,t));
const field=(x,y)=>H[(x&mask)+side*(y&mask)];
for(let j=0;j<side;j++)for(let i=0;i<side;i++){
 const x=i/side,y=j/side,k=i+j*side;
 const chips=cut(2*x+y,x-2*y,128),flecks=hash(i+1,j-1);
 const grit=cut(x-3*y,3*x+y,64)+.52*chips+.26*flecks;
 const a=cut(x,y,8),b=cut(x+y,y-x,16),c=cut(2*x-y,2*y+x,32);
 const u=x+.023*a+.006*b+.0018*c+.00064*grit;
 const v=y+.014*cut(x+.13,y,8)+.004*cut(y+.22,x,32)+.00085*grit;
 // Split bedding by two families of joints. The asymmetric lip above
 // each fissure gives a narrow sunlit rim and a much deeper occluded side.
 const slips=cut(u,3*v-u,8)+.13*c;
 const joint=cut(3*u+v,v-u,8)+.12*b+.041*grit;
 const ledges=cut(u-v,u+5*v,16)+.21*chips;
 const chip=cut(3*u+v,u-2*v,32)+.16*grit;
 const split=(t,s)=>clamp(1-Math.abs(t)*s);
 const breaks=split(slips,5.1)+.7*split(joint,6.6);
 const cracks=split(ledges,5.6)+.58*split(chip,5.3);
 const step=clamp(.5+slips*9)-.5;
 const depth=14*a+6.6*b+2.7*c+4.4*step+1.6*clamp(.5+joint*13)
     -4.4*breaks-1.6*cracks+1.82*ledges+1.17*chip+.62*grit;
 H[k]=depth;
 albedo[k]=16*b+16*c+22*step-43*breaks-25*cracks+17*grit;
}
const pixels=Buffer.alloc(H.length);
for(let y=0;y<side;y++)for(let x=0;x<side;x++){
 const k=x+side*y;
 const a=(field(x+1,y)-field(x-1,y))*.5,b=(field(x,y+1)-field(x,y-1))*.5;
 const sun=(.65*a+.9*b+.24)/Math.sqrt(1+a*a+b*b);
 let occlusion=0;
 for(const d of [2,5,12,25]){
  const over=(field(x-d,y)+field(x+d,y)+field(x,y-d)+field(x,y+d)-4*H[k])/d;
  occlusion+=Math.max(-1,Math.min(1.6,over));
 }
 pixels[k]=Math.max(0,Math.min(255,136+sun*69+albedo[k]-occlusion*9));
}
execFileSync('convert',['-size',side+'x'+side,'-depth','8','gray:-','-quality','92',process.argv[2]+'/stone.webp'],{input:pixels});
