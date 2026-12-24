// Gazetteer coordinates identify the site (often a ford or a harbour).
// Place miniature walls beside that point on a dry patch, or turn the
// quays so their timber jetties and ships extend into actual water.
const ports=new Map([['Pelargir',.96],['Grey Havens',.96],['Harlond',.56],
 ['Edhellond',.56],['Forlond',.56],['Harlond of Lindon',.56]]);
const fixed=new Set(['Esgaroth','Osgiliath','Tharbad','Elvenking’s Hall','Hobbiton Mill','Goblin-town','Moria','Hobbiton','Dale','Erebor','Edoras','Rivendell','Bree','Caras Galadhon','Minas Tirith','Minas Morgul']);
export function siting(p,x,y,altitude,water){
 let best={x,y,angle:0},score=Infinity;
 if(!water||fixed.has(p.name))return best;
 const size=ports.get(p.name),harbor=!!size;
 if(!harbor&&p.kind!=='Settlement'&&p.name!=='Ivy Bush')return best;
 if(!harbor&&!water(x,y)&&p.name!=='Ivy Bush')return best;
 const reach=p.name==='Grey Havens'?5:harbor?2.45:2.1;
 // Cost increases with distance so wholly dry plots next to the named
 // feature win over a marginally flatter plot on the far side of the river.
 for(let r=0;r<=reach;r+=.36)for(let k=0;k<(r?16:1);k++){
  const u=x+r*Math.cos(k*Math.PI/8),v=y+r*Math.sin(k*Math.PI/8),h=altitude(u,v);
  if(!harbor){
   if(water(u,v))continue;
   let cost=r;
   for(let j=0;j<12;j++){
    const a=j*Math.PI/6,dx=u+1.06*Math.cos(a),dy=v+1.06*Math.sin(a);
    cost+=water(dx,dy)?1.05:Math.abs(altitude(dx,dy)-h)*.31;
   }
   if(cost<score){score=cost;best={x:u,y:v,angle:0}}
   continue;
  }
  for(let j=0;j<24;j++){
   const angle=j*Math.PI/12,c=Math.cos(angle)*size,s=Math.sin(angle)*size;
   let cost=r*.78;
   for(const a of [-3,-1.5,0,1.5,3])for(const b of [-2.4,-.79,1.47,2.7]){
    const dx=u+c*a-s*b,dy=v+s*a+c*b;
    const wet=water(dx,dy);
    if(wet!== (b>0))cost+=b>2&&Math.abs(a)<1.9?2.5:1;
    const offset=altitude(dx,dy)-h;
    cost+=b>0?Math.abs(offset)*.88:Math.max(0,offset-.48)*1.95;
   }
   if(cost<score){score=cost;best={x:u,y:v,angle}}
  }
 }
 return best;
}
