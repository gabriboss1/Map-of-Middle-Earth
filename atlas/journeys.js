// A quest contributes its route only while it is active. The user's own
// choices (including routes from a shared link) survive switching quests.
export const quests=['Quest for Erebor','Quest of the Ring'];
export function journeySelection(){
 const chosen=new Set(),routes=new Set(),leg=new Map();
 let active=-1;
 function sync(){
  routes.clear();
  for(const i of chosen)routes.add(i);
  if(active>=0)routes.add(active);
 }
 function quest(index=-1){
  active=quests[index]?index:-1;
  sync();
 }
 function path(index,visible){
  if(visible)chosen.add(index);
  else{
   chosen.delete(index);
   if(active===index)active=-1;
  }
  sync();
 }
 function reset(){
  chosen.clear();leg.clear();quest();
 }
 function showAll(paths){
  leg.clear();
  for(const i of paths.keys())chosen.add(i);
  sync();
 }
 return {routes,leg,quest,path,showAll,reset,get active(){return quests[active]||''}};
}
