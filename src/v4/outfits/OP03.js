// 沙隼 · 荒漠侦察. Curved ripstop brim and keffiyeh are generated
// surfaces. The textile motif follows the folded cloth in bind coordinates.
import {BufferAttribute} from 'three';
import {arm,both,harness,join,pattern,ring,ramp,X,Y,Z} from './OP01-04-parts.js';
const {sin,cos,PI,abs}=Math;
const sand=0xc7a579,canvas=0x997750,tan=0xb69268,umber=0x59412c,edge=0xd6b486;
const bronze=0xb09266,alloy=0x9c927d,black=0x282326;
const fabric={mat:'fabric'},hide={mat:'leather'};

function boonie(k){
  k.part('Boonie');
  const p=pattern(k,'Head'),n=p.lod(14,24,44);
  const crown=p.mid?[[1734,87,107],[1748,94,114],[1762,91,112],[1788,88,108],[1796,91,104],[1823,83,98],[1835,75,87],[1844,62,71],[1850,28,33]]:
    [[1734,87,105],[1750,95,114],[1824,83,100],[1844,53,61]];
  const puckers=(x,y,z,l,a)=>[x+1.9*sin(7*a+y*.06),y+14*cos(a)+2*cos(4*a-y*.06),z+5+1.8*sin(5*a-y*.07),l+.046*cos(7*a+y*.07)];
  p.loft(sand,crown,n,{...fabric,deform:puckers});
  p.loft(canvas,[[1748,96,117],[1772,95,117]],n,{...fabric,deform:puckers,cap:false});
  if(p.mid){
    for(const y of [1749,1771,1829]){
      const points=ring(n,a=>puckers((y>1800?80:96)*sin(a),y,(y>1800?96:117)*cos(a),1,a));
      p.sweep(y>1800?edge:0x765639,points,1.5,{...fabric,n:4,loop:true});
    }
    for(let i=-5;i<=5;i++){
      const a=i*PI/6;
      const b=p.child(puckers(96*sin(a),1761,116*cos(a),1,a),[0,a,0]);
      b.pad(tan,[0,0,0],[10,25,5],2.2,{...fabric,bevel:1.2});
    }
    if(p.hi)for(const s of both)for(const a of [1.21,1.59]){
      const hole=p.child(puckers(89*sin(a)*s,1801,109*cos(a),1,a),[0,a*s,0]);
      hole.rod(umber,[0,0,-3],[0,0,5],6.7,'metal',10);
      hole.rod(black,[0,0,3],[0,0,6],3.9,'hard',8);
    }
  }
  k.part('BoonieBrim');
  const brim=(a,t,d=0)=>{
    const edgeU=t*t*(8*sin(5*a+.2)+3*cos(9*a)+7*sin(3*a));
    return [(89+57*t)*sin(a),1743+17*cos(a)-31*t+19*t*cos(a)+8*t*t+edgeU+d,
      (109+60*t)*cos(a)+6,.88+.12*t+.06*sin(a*7)];
  };
  const m=p.lod(3,5,8);
  const front=Array.from({length:m},(_,j)=>ring(n,a=>brim(a,j/(m-1))));
  p.grid(0xcaa77b,front,{...fabric,wrap:true,flip:true,double:true});
  p.sweep(0xb08a61,front[m-1],3.6,{...fabric,loop:true,n:p.lod(4,4,5)});
  if(p.mid)for(const t of p.hi?[.25,.48,.7,.9]:[.8])p.sweep(edge,ring(n,a=>brim(a,t,1)),.78,{...fabric,n:4,loop:true});
  k.part('TintedShades');
  p.pad(black,[0,1804,124],[25,10,18],4);
  p.sweep(black,[[-77,1801,80],[-56,1807,114],[-21,1810,133],[0,1810,135],[21,1810,133],[56,1807,114],[77,1801,80]],3.6,{n:5});
  for(const s of both){
    const lens=p.child([s*38,1790,112],[-.26,s*.42,0]);
    lens.pad(0x211e1f,[0,0,0],[69,38,10],12,{bevel:2});
    lens.pad(0x8c5629,[0,0,4],[61,32,8],10,{mat:'glass',bevel:2,bulge:2});
    if(p.mid){
      lens.pad(0xb37d42,[0,8,9],[46,9,1],5,{mat:'glass',bevel:0});
      p.band(black,[[s*66,1798,99],[s*84,1790,73],[s*94,1771,27],[s*92,1762,8]],8,4,Y);
    }
    const e=p.child([s*79,1693,-2],[0,s*PI/2,0]);
    e.rod(black,[0,0,-6],[0,0,9],15,'hard');
    e.rod(0x5d5349,[0,0,8],[0,0,14],12);
    if(p.mid)e.screw([0,0,15],6,bronze);
    p.sweep(0x362c29,[[s*85,1690,0],[s*86,1661,7],[s*72,1622,11],[s*66,1572,2]],2,{n:4});
  }
}
function scarf(k){
  k.part('Scarf');
  const p=pattern(k,join('Chest','Neck',1/214,1507));
  const n=p.lod(14,30,72),m=p.lod(5,9,22);
  const field=(a,v,gap=0)=>{
    const c=cos(a),s=sin(a),base=Math.max(0,c)**6;
    const y=1528+76*v-98*base*(1-v)**1.8-13*c-10*abs(s)+8*sin(2*a+v*3);
    const ridge=sin(12*v+2*sin(a)+cos(3*a))+sin(v*4-a*2)*.55;
    const r=6*ridge+2*sin(6*a+v*8);
    const front=Math.max(0,c);
    const x=(149-57*v+r+gap)*s;
    const z=(142-43*v+r+gap+5*base*(1-v))*c-5-9*front*v;
    const line=abs(cos(a*11+.38*cos(v*17))*.63+sin(v*27+2*a)*.47);
    const dye=line>.86?[.91,.42,.18]:line>.72?[.62,.18,.067]:[.37,.058,.036];
    return [x,y,z,dye.map(d=>d*(.74+ridge*.16))];
  };
  const rows=Array.from({length:m},(_,j)=>ring(n,a=>field(a,j/(m-1))));
  p.grid(0xebd4bb,rows,{...fabric,wrap:true,double:true});
  // Fold the lower selvedge underneath the wrap so the tip rests on the
  // plate carrier. This also closes the open hem seen from the side.
  const lining=ring(n,a=>{
    const [x,y,z]=field(a,0,-21);
    return [x,y+Math.max(7,cos(a)*13),z,.68];
  });
  p.grid(0x6d2d21,[lining,rows[0]],{...fabric,wrap:true,double:true});
  const hem=ring(n,a=>field(a,0));
  p.sweep(0x7d3728,hem,4,{...fabric,loop:true,n:4});
  if(p.mid){
    p.sweep(0xa65733,ring(n,a=>field(a,.94,2)),3.8,{...fabric,n:4,loop:true});
    for(const v of [.063,.35,.63])p.sweep(v===.063?0xc48c56:0x773124,ring(n,a=>field(a,v,1)),v===.063?1.65:2.4,{...fabric,loop:true,n:4});
    if(p.hi)for(let i=-22;i<=22;i++){
      const a=i*.055,[x,y,z]=field(a,0,1);
      p.rod(i%6===0?0xb67343:0x893a2b,[x,y,z],[x+1.4*sin(i*3),y-4-4*abs(cos(i)),z+2],.9,'fabric',4);
    }
  }
  k.part('LeftShoulderTail');
  const bind=(x,y,z)=>{
    const f=ramp((x-100)/138)*ramp((z+140)/122);
    return {Chest:1-f,'UpperArm.L':f};
  };
  const q=pattern(k,bind),w=q.lod(4,7,13),h=q.lod(5,10,21);
  const knots=[[71,1568,-52],[112,1544,-121],[129,1522,-164],[142,1478,-184],[154,1409,-186],[159,1341,-173],[151,1317,-162]];
  const cloth=[];
  for(let j=0;j<h;j++){
    const v=j/(h-1),t=v*(knots.length-1),i=Math.min(knots.length-2,Math.floor(t)),f=t-i;
    const [x,y,z]=knots[i].map((a,b)=>a+(knots[i+1][b]-a)*f);
    cloth.push(Array.from({length:w},(_,l)=>{
      const u=l/(w-1)*2-1;
      const dye=abs(sin(u*4-v*12)+.7*cos(v*14+3*u))>1?[.82,.37,.167]:[.48,.085,.041];
      return [x+u*(47-15*v)+3*sin(18*v),y+30*u*v-13*u*u,z+7*cos(u*6+v*4)+15*u*u,dye];
    }));
  }
  q.grid(0xe5c7a5,cloth,{...fabric,double:true});
  if(q.mid)for(const [i,[x,y,z]] of cloth.at(-1).entries())q.rod(i%4===0?0xc28a66:0x813225,[x,y,z],[x+4*sin(i),y-19-12*cos(i),z-3],1.6,'fabric',4);
}
function chest(k){
  const p=harness(k,{base:0x846343,web:0x97724c,edge:0xbe986f,mount:bronze,bottom:1160});
  k.part('LeatherPouches');
  for(const i of [-1,0,1]){
    const x=i*74-22;
    const b=p.child([x,1268,151-.00081*x*x],[0,x*.00138,i*.028]);
    b.pad(0x583426,[0,0,-3],[74,191,54],14,{...hide,bevel:8});
    b.pad(0x8c5038,[0,-9,7],[71,165,48],14,{...hide,bulge:4,bevel:7});
    b.pad(0xa5684b,[0,43,31],[72,104,14],15,{...hide,bevel:4,bulge:3});
    b.pad(canvas,[0,-15,38],[21,56,8],4,fabric);
    if(p.mid){
      b.hem(bronze,[0,-16,43],24,27,4,2.5,{mat:'metal',corners:1});
      b.hem(0xd3996d,[0,45,38],63,94,12,1.04);
      b.pad(tan,[0,-21,44],[15,31,6],2,fabric);
      b.band(0x9f6143,[[0,91,35],[0,96,29],[0,97,3],[0,92,-16]],59,8,X,hide);
    }
    if(p.hi){
      for(const s of both)for(let j=0;j<9;j++)b.rod(0xc58c67,[s*28,7+j*8,40],[s*28,11+j*8,40],.52,'leather',4);
      b.hem(0x643828,[0,-7,30],64,154,11,1.8,hide);
    }
  }
  k.part('LeftBinoculars');
  const b=p.child([122,1262,130],[0,.37,-.04]);
  b.pad(0x654435,[0,-7,-4],[81,126,57],12,{...hide,bevel:8});
  b.pad(0x89593d,[0,44,3],[82,37,61],7,hide);
  b.pad(0xb4875c,[0,23,36],[18,53,5],3,fabric);
  for(const s of both){
    b.rod(black,[s*18,50,9],[s*18,91,9],16,'hard');
    if(p.mid){
      b.rod(0x4b4847,[s*18,84,9],[s*18,91,9],18);
      b.rod(0x1b1c21,[s*18,90,9],[s*18,92,9],11,'glass');
    }
  }
}
function bedroll(k){
  k.part('FieldPack');
  const p=pattern(k,'Mount_Back',[0,1387,-192],[0,PI,0],null,.91);
  const warp=(x,y,z)=>[x+1.7*cos(y*.07+x*.05),y+sin(x*.09+y*.02),z-.0007*x*x-.00045*y*y+1.7*sin(.1*y)+1.19*cos(.072*x)];
  p.pad(0x735536,[0,-41,-29],[207,324,103],29,{...fabric,bevel:15,warp});
  p.pad(canvas,[0,0,-3],[211,239,126],31,{...fabric,warp,bevel:15});
  p.pad(0xa5845c,[0,-10,44],[185,201,72],25,{...fabric,warp,bevel:14,bulge:5});
  p.pad(0xb4946b,[0,63,76],[181,97,23],21,{...fabric,warp,bulge:5,bevel:8});
  if(p.mid){
    p.hem(umber,[0,-11,77],177,192,21,3,{warp});
    p.hem(edge,[0,65,87],169,81,17,1.6,{warp});
    p.band(canvas,[[-39,100,-15],[-34,131,-9],[0,140,-5],[34,131,-9],[39,100,-15]],25,8,Z);
    p.pad(0x725537,[0,65,92],[64,18,4],2,fabric);
    p.band(0x8e6a47,[[-106,-42,5],[-100,-42,59],[-76,-42,86],[0,-42,89],[76,-42,86],[100,-42,59],[106,-42,5]],24,7,Y);
  }
  for(const s of both){
    const x=s*48;
    p.band(0x96724b,[[x,41,93],[x,-6,88],[x,-51,90],[x,-78,83],[x,-95,74],[x,-107,52],[x,-124,25],[x,-142,9]],25,7,X);
    if(p.mid){
      p.hem(alloy,[x,-12,93],28,38,4,3,{mat:'metal',corners:1});
      p.pad(umber,[x,-10,96],[23,16,6],3);
      p.hem(edge,[x,25,97],19,22,3,1.1,{corners:1});
    }
  }
  k.part('Bedroll');
  const roll=p.child([0,-186,7],[0,0,-PI*.5]);
  const n=roll.lod(10,17,33);
  const fold=(x,y,z,g,a)=>[x+3.2*sin(a*3+y*.032),y+2.3*cos(5*a),z+2.6*cos(a*2-y*.083),g*(.94+.08*sin(4*a+y*.06))];
  const rows=roll.mid?[[-166,44],[-160,54],[-142,60],[-104,61],[-73,54],[-52,58],[-18,61],[17,61],[54,59],[72,54],[98,63],[142,59],[158,55],[164,43]]:[[-163,48],[-141,59],[141,59],[163,48]];
  roll.loft(0xbe996e,rows,n,{...fabric,deform:fold});
  for(const s of both){
    const y=74*s;
    p.band(0x775536,[[-y,-74,74],[-y,-104,56],[-y,-133,43],[-y,-168,61]],23,6,X);
    roll.loft(0x705134,[[y-14,57],[y-10,61],[y+12,61],[y+14,57]],n,{...fabric,cap:false});
    roll.pad(0x684831,[0,y,60],[41,35,9],4,fabric);
    if(roll.mid){
      roll.hem(alloy,[0,y,65],34,30,3,2.4,{mat:'metal',corners:1});
      roll.pad(canvas,[0,y,66],[19,24,6],2,fabric);
      const knots=Array.from({length:roll.hi?50:19},(_,j)=>{
        const t=j/(roll.hi?49:18),a=4.5*PI*t,r=5+t*40;
        return [r*cos(a),165*s,r*sin(a)];
      });
      roll.sweep(0x74573a,knots,3.4,{...fabric,n:4});
      if(roll.hi)roll.sweep(edge,knots.map(([x,y,z])=>[x*.887,y+s,z*.887]),2.6,{...fabric,n:5});
    }
  }
}
function hipGear(k){
  k.part('RightFlask');
  const bottle=pattern(k,join('Thigh.R','Hips',1/150,924),[-160,1004,79],[0,-.99,.08]);
  bottle.loft(0x857042,[[-87,31,24],[-76,53,42],[31,55,44],[55,50,41],[67,23,19]],bottle.lod(8,14,22),{...fabric,power:.73});
  bottle.rod(0x453b30,[0,57,0],[0,98,0],21);
  bottle.rod(0x62513f,[0,73,0],[0,98,0],24);
  bottle.band(canvas,[[0,-83,23],[0,-67,46],[0,38,47],[0,57,38],[0,64,14]],22,6,X);
  if(bottle.mid){
    bottle.loft(0x9c8058,[[10,57,47],[33,57,47]],18,{...fabric,power:.74,cap:false});
    for(const [x,,z] of ring(bottle.hi?17:8,a=>[24*sin(a),0,24*cos(a)]))bottle.rod(0x75634e,[x,78,z],[x,94,z],1.35,'hard',4);
    bottle.hem(bronze,[0,16,49],26,25,4,2.4,{corners:1,mat:'metal'});
  }
  k.part('LeftMapCase');
  const satchel=pattern(k,join('Thigh.L','Hips',1/149,900),[163,964,83],[.05,.77,.085]);
  satchel.pad(0x765438,[0,0,-6],[144,173,63],19,{...fabric,bevel:9});
  satchel.pad(tan,[0,-7,9],[133,164,60],17,{...fabric,bevel:10,bulge:5});
  satchel.pad(0xb59062,[0,46,41],[141,93,15],18,{...fabric,bevel:5,bulge:3});
  satchel.pad(0x836440,[0,-18,49],[22,74,6],3,fabric);
  satchel.band(0x87603a,[[-57,71,10],[-69,108,-2],[-89,126,-42]],25,6,X);
  if(satchel.mid){
    satchel.hem(umber,[0,-6,38],129,161,15,2.7);
    satchel.hem(edge,[0,46,48],131,85,12,1.24);
    satchel.hem(bronze,[0,-21,54],25,29,3,2.6,{mat:'metal',corners:1});
    satchel.pad(0x765536,[0,-21,55],[21,12,6],3);
  }
}
function watch(k){
  k.part('LeftWatch');
  const p=arm(k,1,{'SleeveTwist.L':.866,'Forearm.L':.134}).child([0,-482,0]);
  p.loft(0x493632,[[-13,32,38],[-11,35,40],[11,36,41],[13,34,38]],p.lod(9,14,22),{...hide,cap:false});
  const b=p.child([33,0,7],[0,1.37,0]);
  b.rod(0xc1b8a9,[0,0,-3],[0,0,7],23,'metal',b.lod(9,16,28));
  b.rod(0x272525,[0,0,7],[0,0,8],19,'glass',b.lod(8,12,24));
  if(b.mid){
    for(const [x,y] of ring(12,a=>[15*sin(a),15*cos(a)]))b.rod(0xc4bfb2,[x,y,8.2],[x*1.13,y*1.13,8.2],.85,'metal',4);
    b.rod(0xf2f0ea,[0,0,8.5],[-11,7,8.5],1.32,'hard',5);
    b.rod(0xf2f0ea,[0,0,8.8],[7,3,8.8],1.52,'hard',5);
    b.rod(0x9d9381,[20,0,4],[26,0,4],4,'metal',8);
  }
}
export default function build(k){
  k.tint({Jacket:0x863a2a});
  boonie(k);scarf(k);chest(k);bedroll(k);hipGear(k);watch(k);
}

// Fold the cloth over the right ear when shouldering a large launcher.
// A rest-space differential moves the piping and the stitching with the
// underlying brim. Ordinary poses and the rigid crown remain unchanged.
export function fitBrim(geometry){
  const brim=geometry.userData.parts?.find(p=>p.name==='BoonieBrim');
  if(!brim)return;
  const position=geometry.attributes.position,indices=geometry.index.array;
  const values=new Float32Array(position.count*3);
  for(let n=brim.start;n<brim.start+brim.count;n++){
    const i=indices[n],x=position.getX(i);
    const t=ramp((-x-.080)/.070),f=t*t*(3-2*t);
    values[i*3]=.033*f;
    values[i*3+1]=.049*f;
  }
  const attr=new BufferAttribute(values,3);
  attr.name='FoldBrim';
  geometry.morphTargetsRelative=true;
  (geometry.morphAttributes.position??=[]).push(attr);
}
export function poseBrim(rig,mesh,pose){
  const key=mesh.morphTargetDictionary?.FoldBrim;
  if(key===undefined)return;
  const gun=rig.gunRig?.spec?.id;
  mesh.morphTargetInfluences[key]=pose?.armed&&[112,114,115,118,119].includes(gun)?1:0;
}

