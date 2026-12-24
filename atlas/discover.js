// Sample every mapped place once per cycle, excluding dated quest records.
export function discoveries(places,random=Math.random){
 const eligible=places.filter(p=>p.coords&&!p.date);
 let bag=[];
 return function next(current){
  if(!eligible.length)return null;
  if(!bag.length)bag=eligible.slice();
  let i=Math.floor(random()*bag.length);
  if(bag[i]===current){
   if(bag.length===1&&eligible.length>1){
    bag=eligible.filter(p=>p!==current);
    i=Math.floor(random()*bag.length);
   }else i=(i+1)%bag.length;
  }
  const picked=bag[i];bag[i]=bag.at(-1);bag.pop();
  return picked;
 };
}
