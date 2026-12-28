import {weapons,gunGeometry} from '../src/op-weapons.js';
import {floorplateSeat} from '../src/op-accessories.js';
for(const s of weapons){
  const i=s.id;
  const g=gunGeometry(i,0),bb=g.mag?.boundingBox;
  if(!bb) {console.log('No mag',i);continue;}
  const r=v=>v.map(x=>Math.round(x*1000)).join(',');
  const c=floorplateSeat(g.mag);
  const row=(geometry,coord,width=4)=>{
    let min=Infinity,max=-Infinity,bot=Infinity,top=-Infinity;
    const p=geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      const z=p.getZ(j)*1000,y=p.getY(j)*1000,x=p.getX(j)*1000;
      if(Math.abs(z-coord)>width)continue;
      min=Math.min(min,x);max=Math.max(max,x);bot=Math.min(bot,y);top=Math.max(top,y);
    }
    return [min,max,bot,top].map(x=>isFinite(x)?Math.round(x):'_').join(',');
  };
  console.log(i,s.name,s.action,'h',s.handX||0,s.handY||0,s.hand,'barrel',row(s.action==='pump'?g.pump:g.body,s.hand,24),'seat',[c.x,c.y,c.z,c.w,c.d,c.pitch*57.3].map(Math.round).join(','),'bounds',r(bb.min.toArray()),r(bb.max.toArray()),'mag',[s.magX||0,s.magY||0,s.mag].join(','),s.charge?.join(',')||'');
}
