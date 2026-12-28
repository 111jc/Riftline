import {navy,teal,rust,orange,ivory,steel} from './field-buildings.js';

function cargoYard(ctx,list) {
  for(const [x,z,axis,color,tall=1] of list){
    let previous;
    for(let i=0;i<tall;i++){
      const piece=ctx.container(x,z,axis,i===1?navy:color,i*2.59);
      if(previous)previous.above=piece;
      previous=piece;
    }
  }
}
function cover(ctx,crates,barriers){
  for(const row of crates)ctx.stack(...row);
  for(const row of barriers)ctx.barrier(...row);
}
function workshops(ctx,cabinets,tables) {
  const {g,physics}=ctx;
  for(const [x,z,count] of cabinets)for(let i=0;i<count;i++){
    const cx=x+i*1.07;
    const locker=physics.add(cx,1.07,z,1.04,2.14,.86,'metal',79);
    g.own(locker,()=>{
      g.box(cx,1.07,z,1.04,2.14,.86,0x495459);
      g.box(cx,1.08,z+.438,.92,1.98,.055,0x212931,'paint');
      g.card('vent',cx,1.41,z+.482,.78,1.07);
      g.card('vent',cx,.43,z+.482,.782,.43);
      for(const off of [-.24,-.12,0,.12,.24])g.box(cx+off,.774,z+.48,.057,.03,.026,off===0?0xff9933:0x37dbb2,'light');
      g.card('serial',cx,2,z+.488,.656,.119);
      g.card('hazard',cx+.53,1.39,z,.35,.35,'e');
      g.card('contact',cx,.014,z,2.1,1.82,'u',0,0xaaa79e,'grime');
    });
  }
  for(const [x,z] of tables) {
    const piece=physics.add(x,.56,z,2.48,1.12,.96,'wood',54);
    physics.sections(piece,[[x,0,z,2.48,.96],[x,1.026,z,2.54,1.05],
      [x+.43,1.026,z-.28,1.064,.11],[x+.43,1.815,z-.28,1.064,.11]]);
    g.own(piece,()=>{
      g.box(x,.961,z,2.54,.13,1.05,0xf3f0ea,'wood');
      g.box(x,.29,z,2.48,.103,.96,steel,'paint');
      for(const a of [-1,1])for(const b of [-1,1])g.box(x+a*1.14,.468,z+b*.425,.082,.936,.083,navy,'paint');
      g.box(x-.57,.65,z,.91,.48,.87,navy,'paint');
      g.card('freight',x-.57,.66,z+.444,.31,.31);
      g.box(x+.43,1.197,z-.31,.12,.33,.078,0x292b2a,'paint');
      g.box(x+.43,1.51,z-.28,1.064,.61,.101,0x181c1e,'paint');
      g.box(x+.43,1.51,z-.219,.98,.539,.017,0x103745,'light');
      for(let i=0;i<5;i++)g.box(x+.19,1.69-i*.062,z-.206,.34-(i%3)*.063,.01,.012,0x85d6d1,'light');
      g.card('logo',x+.671,1.51,z-.196,.33,.33,'s',0,0x89d6c3);
      g.box(x+.38,1.043,z+.27,.88,.037,.293,navy,'paint');
      g.box(x-.71,1.161,z-.11,.66,.286,.59,0x616457);
      g.card('fragile',x-.71,1.16,z+.194,.205,.205);
    });
  }
}
export function quarry(ctx) {
  const {building}=ctx;
  workshops(ctx,[[-33,5,3],[-20,5,3],[13.5,15,3],[-31,-33,3],[24,-26,3],[32,-53,3],[-59,-15,2]],
    [[-17,33],[-30,9],[-20,-32],[28,16],[21,-52],[-50,-15]]);
  building({x:-14,z:37,w:10,d:10,doors:{s:[[0,2]],n:[[0,2]],e:[[0,3]]},num:'07',sign:'entry',accent:navy,roofKit:false});
  building({x:-25,z:12,w:20,d:16,rows:5,doors:{s:[[0,4]],n:[[0,4]],e:[[0,3]]},num:'01',sign:'plant',accent:teal,sheet:true});
  building({x:22,z:22,w:20,d:16,rows:6,doors:{s:[[0,5,4]],n:[[-2,4]],w:[[0,4]]},num:'02',sign:'service',accent:rust,stair:'e',sheet:true});
  building({x:-24,z:-26,w:18,d:16,rows:5,doors:{s:[[0,4]],n:[[0,3]],w:[[-2,3]]},num:'03',sign:'lab',accent:navy,stair:'e'});
  building({x:28,z:-47,w:20,d:14,rows:6,doors:{s:[[0,5,4]],n:[[0,4]],w:[[1,3]]},num:'04',sign:'depot',accent:teal,stair:'e',sheet:true});
  building({x:31,z:-20,w:18,d:14,doors:{s:[[0,3]],n:[[0,2]],w:[[0,3]]},num:'09',sign:'power',accent:navy,stair:'e'});
  building({x:-53,z:-8,w:14,d:16,doors:{s:[[0,3]],n:[[0,2]],e:[[0,4]]},num:'05',sign:'service',accent:rust});
  cargoYard(ctx,[
    [-28,35,0,rust],[-32,45,1,teal],[-53,31,0,teal,2],[-53,34,0,ivory],[-49,22,1,navy],
    [-57,-35,0,rust],[-14,-43,0,navy],[-40,-54,1,teal],[-57,-55,0,rust],
    [15,-9,0,rust],[57,-24,0,rust,2],[45,8,1,teal],[43,23,0,rust],[33,4,0,navy],
    [-10,8,1,teal],[10,-1,1,navy],[-39,-22,1,ivory],[10,-28,1,teal],[53,-44,0,teal,2],
    [58,45,1,navy],[24,36,0,teal],[-10,-55,1,rust],[52,17,1,ivory]
  ]);
  cover(ctx,[
    [-7,42,2,1,2],[13,34,2,1,2],[2,18,2,1,2],[-13,23,2,1,1],[-32,12,1,2,2],
    [-20,16,2,1,1],[-31,23,1,2,2],[-50,8,2,1,2],[16,17,1,2,2],[28,21,2,2,2],[30,33,2,1,1],
    [7,3,1,2,2],[-7,-9,2,1,2],[16,-14,3,1,2],[35,-23,1,2,2],[-29,-21,2,1,2],[-20,-30,1,2,2],
    [19,-33,3,1,2],[-6,-34,1,2,2],[34,-49,2,2,2],[22,-44,2,1,2],[-42,-42,2,1,2],[5,-48,1,2,1],
    [35,-60,3,1,2],[55,32,2,1,2],[-44,56,3,2,2],[-58,43,2,2,1],[-50,-13,1,1,2]
  ],[
    [-7,36],[9,37,1],[9,40.48,1],[-5,16],[-17,26,1],[7,9],[7,12.49,1],[-4,2,1],[-4,-1.49,1],
    [-8,-16],[4,-18],[1,-24,1],[20,-8,1],[-37,-3],[14,-34],[-7,-47],[12,-53,1],[41,-34],[46,-34],
    [7,-58],[49,35,1],[-20,49,1],[-35,55],[-39,55],[39,30],[53,12,1],[56,-10],[-49,-46],[-55,-46]
  ]);
}
export function port(ctx) {
  const {building}=ctx;
  workshops(ctx,[[20,28,3],[-30,14,3],[16,-25,4],[31,-25,3],[-36,-31,3],[11,-51,4],[-1,-51,3],[-58,-6,2]],
    [[14,28],[-16,14],[-28,23],[31,-15],[-22,-31],[2,-40],[54,22]]);
  building({x:18,z:32,w:12,d:10,doors:{s:[[0,3]],n:[[0,3]],w:[[0,3]]},num:'06',sign:'dispatch',accent:rust,stair:'e'});
  building({x:-22,z:21,w:20,d:16,rows:6,doors:{s:[[0,4]],n:[[0,3]],e:[[0,3]]},num:'07',sign:'entry',accent:teal,sheet:true});
  ctx.radarRoof=building({x:25,z:-18,w:22,d:16,rows:6,doors:{s:[[0,4]],n:[[0,4]],w:[[0,3]]},num:'03',sign:'tower',accent:navy,stair:'e'});
  building({x:7,z:-44,w:20,d:16,rows:5,doors:{s:[[0,4]],n:[[0,4]],e:[[0,3]]},num:'09',sign:'power',accent:teal});
  building({x:-28,z:-22,w:20,d:20,rows:5,doors:{s:[[0,5]],n:[[0,5]],e:[[1,4]]},num:'04',sign:'depot',accent:rust,sheet:true});
  building({x:-53,z:1,w:12,d:16,doors:{s:[[0,3]],n:[[0,2]],e:[[0,3]]},num:'05',sign:'service',accent:navy});
  building({x:50,z:28,w:14,d:14,doors:{s:[[0,3]],n:[[0,2]],w:[[0,3]]},num:'08',sign:'power',accent:teal,stair:'e'});
  cargoYard(ctx,[
    [30,47,0,teal,2],[30,50,0,ivory],[41,55,1,orange],[44,55,1,teal],[54,44,0,navy],
    [-20,43,1,rust],[-23,43,1,teal,2],[-10,42,0,navy],[-6,20,1,teal],[8,17,1,rust],[11,17,1,ivory,2],
    [-6,3,0,rust],[-18,-3,1,teal],[-33,6,0,navy],[-35,-2,0,rust],[-44,26,0,rust],[-49,31,1,teal,2],
    [31,20,1,navy],[30,5,0,ivory],[43,5,1,teal,2],[48,-3,0,rust],[54,-15,1,teal],[57,-15,1,orange],
    [-11,-19,1,rust],[-8,-19,1,teal,2],[-15,-40,0,steel],[-24,-44,1,navy],[-53,-24,1,rust],
    [-50,-24,1,teal,2],[-45,-16,0,navy],[-47,-34,0,orange,2],[-48,-37,0,teal],
    [29,-40,1,rust],[32,-40,1,teal,2],[49,-44,0,teal],[55,-53,1,navy],[38,-55,0,ivory],[14,-59,0,rust]
  ]);
  cover(ctx,[
    [9,39,2,1,2],[-7,30,2,1,1],[13,24,2,1,2],[20,32,1,2,1],[-28,18,2,1,2],[22,5,1,2,2],
    [37,14,1,2,2],[-10,11,1,2,2],[6,0,2,1,2],[-7,-10,2,1,1],[-2,-26,2,1,2],[10,-19,1,2,1],
    [-32,-16,2,1,2],[-22,-21,2,1,2],[-24,0,2,1,2],[19,-15,1,2,2],[29,-22,1,1,2],[-36,-38,1,2,2],
    [-43,-51,2,1,1],[-55,16,3,1,2],[-40,8,2,2,2],[9,-31,2,1,2],[3,-48,1,2,2],[34,-31,1,2,2],
    [21,-53,3,1,2],[51,16,2,1,2],[37,33,2,2,1],[47,25,1,1,2],[-33,33,1,2,2]
  ],[
    [-5,45],[8,45,1],[4,33],[-1,16],[4,4,1],[-11,1],[14,0],[14,3.48,1],[-25,6],[-38,14],[28,28,1],
    [27,-5,1],[-44,-11],[44,-22,1],[-34,-39],[-29,-53],[-7,-32],[1,-30],[-2,-14],[-2,-10.49,1],
    [-18,-51],[24,-33,1],[48,-29],[53,-29],[-57,-46],[52,37],[58,37],[-52,43,1],[-52,47,1]
  ]);
}

