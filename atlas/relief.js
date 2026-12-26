// Decode lossless elevation tiles. Sample spacing of the native mesh is
// 1/6 of a map unit, twice as fine as the overview in both directions.
// The low four green bits are the strength of the exposed rock. Blue
// holds canopy height and the type of the tree at a surviving leader.
// Displace intermediate vertices only. Keep the measured heights intact.
const source=492;
export const side=976;
function midpoint(a,b,c,d){
 const t=((b+c)*9-a-d)/16;
 return b<c?Math.max(b,Math.min(c,t)):Math.max(c,Math.min(b,t));
}
export function unpackRelief(rgba,tx,ty){
 const stride=source*4;
 const temp=new Float32Array(source*side);
 const height=new Uint16Array(side*side);
 const crowns=[];
 let hasFoliage=false;
 for(let y=0;y<source;y++){
  let j=y*stride+8;
  const read=i=>rgba[i]*16+(rgba[i+1]>>4);
  let a=read(j-4),b=read(j),c=read(j+4);
  for(let x=0;x<side;x++){
   if((x+tx)&1){
    const d=read(j+8);
    temp[y*side+x]=midpoint(a,b,c,d);
    j+=4;a=b;b=c;c=d;
   }else temp[y*side+x]=b;
  }
 }
 for(let y=0;y<side;y++){
  const half=(y+ty)&1;
  let i=(2+((y+(ty&1))>>1))*side;
  for(let x=0;x<side;x++,i++){
   let h=half?midpoint(temp[i-side],temp[i],temp[i+side],temp[i+2*side]):temp[i];
   const u=2+((x+(tx&1))>>1),v=2+((y+(ty&1))>>1);
   const j=(v*source+u)*4,blue=rgba[j+2],leaves=blue>>3;
   if(leaves)hasFoliage=true;
   if(half||((x+tx)&1)){
    const rock=h>528?rgba[j+1]&15:0;
    if(rock||leaves){
     // Hash the *world* sample, including each duplicated border vertex.
     let seed=Math.imul(x+tx*975,0x68e31da4)^Math.imul(y+ty*975,0x1b56c4e9);
     seed=Math.imul(seed^(seed>>>13),0x85ebca6b);
     h+=Math.max(rock*.68,leaves*.035)*((seed^(seed>>>16))/2147483648);
    }
   }else if((blue&7)&&leaves>=7&&x<975&&y<975){
    // The eastern and southern edges belong to the neighbouring tile.
    const X=x+tx*975,Y=y+ty*975;
    const k=Math.imul(X,73856093)^Math.imul(Y,19349663);
    const seed=Math.imul(k^(k>>>13),0x85ebca6b)>>>0;
    crowns.push({x:X/12,y:Y/12,h:h/96,type:blue&7,size:leaves/31,seed});
   }
   height[y*side+x]=Math.max(0,Math.min(4080,Math.round(h)));
  }
 }
 height.crowns=crowns;
 // The last half-step on an even tile needs one extra row or column
 // outside the sampled interior. Check the stored overlap as well.
 if(!hasFoliage){
  for(let i=10;i<rgba.length;i+=4)if(rgba[i]>>3){hasFoliage=true;break}
 }
 if(hasFoliage){
  // Soften the contact shadow beneath the branches. Include the native
  // overlap so both tiles produce identical masks along a shared edge.
  const mask=new Uint8Array(side*side);
  for(let row=0,i=0;row<side;row++){
   const Y=row+(ty&1),offset=(2+(Y>>1))*source+2;
   for(let col=0;col<side;col++,i++){
    const X=col+(tx&1),j=4*(offset+(X>>1))+2;
    const a=rgba[j]>>3,b=rgba[j+4]>>3,c=rgba[j+stride]>>3,d=rgba[j+stride+4]>>3;
    if(!(a|b|c|d))continue;
    const t=(X&1)?a+b:2*a,u=(X&1)?c+d:2*c;
    mask[i]=(((Y&1)?t+u:2*t)+2)>>2;
   }
  }
  height.foliage=mask;
 }
 return height;
}

// Pack the leaf mask only for the GPU upload. Heights on the CPU remain
// exact so the map camera and the journey lines see the same surface.
export function packRelief(height){
 if(!height.foliage)return height;
 const packed=new Uint16Array(height.length);
 for(let i=0;i<height.length;i++)packed[i]=height[i]|((height.foliage[i]>>1)<<12);
 return packed;
}

// The mesh, journey visibility, model rasterizer and cursor targeting use
// exactly the same heights. Fall back immediately when a tile is absent.
export function elevationSampler(a,tiles){
 return function altitude(x,y){
  if(x>=0&&x<1300&&y>=0&&y<975){
   const tx=(x/81.25)|0,ty=(y/81.25)|0;
   const data=tiles[tx+ty*16];
   if(data){
    const u=x*12-tx*975,v=y*12-ty*975;
    const i=Math.min(974,u|0),j=Math.min(974,v|0);
    const n=i+j*side,fx=u-i,fy=v-j;
    const top=data[n]+fx*(data[n+1]-data[n]);
    const bottom=data[n+side]+fx*(data[n+side+1]-data[n+side]);
    return (top+fy*(bottom-top))/96;
   }
  }
  x=Math.max(0,Math.min(3898.999,x*3));y=Math.max(0,Math.min(2923.999,y*3));
  const j=(y|0)*3900+(x|0),k=j+3900;
  const fx=x%1,fy=y%1;
  return ((a[j]*(1-fx)+a[j+1]*fx)*(1-fy)+(a[k]*(1-fx)+a[k+1]*fx)*fy)/6;
 };
}
