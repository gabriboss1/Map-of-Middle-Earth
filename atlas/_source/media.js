// The standard atlas uses ordinary files. The Pages export fills this index
// so each tile or illustration can be read directly out of its ZIP archive.
const ranges={};
const full=new Map(),pending=new Map();
async function retrieve(name){
 const [archive,start,len]=ranges[name],end=start+len;
 const file='media/'+archive;
 const complete=()=>full.get(file)?.slice(start,end);
 if(full.has(file))return complete();
 let res=await fetch(file,{headers:{Range:'bytes='+start+'-'+(end-1)}});
 if(res.status===416)res=await fetch(file);
 if(!res.ok)throw Error('Unable to fetch '+name);
 const blob=await res.blob();
 if(res.status===206&&blob.size===len)return blob;
 if(res.status!==200||blob.size<end)throw Error('Invalid byte range for '+name);
 // Static hosts without byte ranges may return the complete file instead.
 if(full.size>=4&&!full.has(file))full.delete(full.keys().next().value);
 full.set(file,blob);
 return complete();
}
const cache=new Map();
async function readMedia(src){
 if(cache.has(src))return cache.get(src);
 if(!pending.has(src)){
  const request=retrieve(src).then(b=>{
   const image=b.slice(0,b.size,'image/webp');
   cache.set(src,image);
   if(cache.size>40)cache.delete(cache.keys().next().value);
   return image;
  }).finally(()=>pending.delete(src));
  pending.set(src,request);
 }
 return pending.get(src);
}
const current=new WeakMap();
export async function setImage(image,src){
 if(!ranges[src]){image.src=src;return}
 current.set(image,src);
 image.removeAttribute('src');
 const blob=await readMedia(src);
 if(current.get(image)!==src)return;
 const url=URL.createObjectURL(blob);
 image.src=url;
 try{await image.decode()}finally{URL.revokeObjectURL(url)}
}
