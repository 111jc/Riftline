import {HALF,TAU,paint,trim,iron,tone,rad} from './op-geometry.js';
import {p,sides,face,top,shell,seal,sling,curvedMagazine,charging,port,idPlate,rear,frontPost,mouth,bipod} from './op-longarms-parts.js';

// Two stamped receivers from different generations of one prop family. The
// earlier rifle has a varnished stock, a short gas tube and a steel magazine.
// The later support weapon has a club foot, extended barrel and forward bipod.
function butt(g,long,m){
  if(!long){
    shell(g,[
      [71,-16,16,20,.64],[87,-17,20,24,.8],[115,-23,18,22],[146,-26,19,23],
      [189,-29,21,30],[244,-39,22,47],[281,-45,22,55],[307,-49,21,57,.84],
      [311,-49,20,56,.62]
    ],p.walnut,.51,true);
    seal(g,319,-49,43,120,-.018);
    for(const side of sides){
      g.cyl('x',side*19,-24,145,5.3,4.8,p.blued,9);
      g.cyl('x',side*21.5,-24,145,2.6,1.2,p.bolt,8);
      g.cyl('x',side*22,-70,284,4.21,2.13,p.blued,10);
      g.cyl('x',side*22.94,-70,284,2.37,1.06,p.machined,8);
    }
    sling(g,20,-60,265,-1,7);
    g.box(0,-1.7,112,11,7,59,p.blued,2,[.17,0,0]);
  }else{
    // Sculpted lower heel and protruding cheek piece on the support stock.
    shell(g,[[72,-12,17,19,.58],[90,-10,21,25],[133,-10,20,27],[167,-15,22,32],
      [191,-24,24,40],[218,-28,24,42],[241,-24,23,37],[261,-28,22,43],
      [275,-52,22,65],[306,-55,22,63,.81]],trim(0x5a6246),.49);
    g.plate([[117,12],[151,27],[248,24],[280,14],[280,-3],[226,-9],[147,-3]],48,p.rubber,4);
    g.plate([[100,-19],[143,-21],[196,-54],[192,-71],[169,-76],[132,-45],[96,-36]],38,m,3);
    for(const side of sides){
      g.plate([[159,-28],[214,-4],[249,-9],[248,-38],[213,-53],[178,-49]],2,p.wrap,.57,side*23);
      for(let i=0;i<6;i++)g.box(side*24.2,-29,184+i*10,1.7,21,2.34,p.edge,0,[.27,0,0]);
      g.cyl('x',side*24,-16,266,6,5,p.carbon,11);
    }
    g.box(0,-56,302,48,127,27,p.carbon,5);
    seal(g,318,-55,48,135);
    sling(g,23,-53,277,1,8);
  }
  g.box(0,-13,79,43,56,25,p.carbon,3);
  g.box(0,-13,91,44,57,5,p.gray,1.42);
}

function pressed(g,bolt,id,s,h,m,long){
  const z=s.front,w=long?22:20,center=(z+77)*.5;
  g.plate([[z,13],[72,12],[84,4],[79,-37],[49,-43],[29,-50],[-36,-50],[-44,-46],
    [z+11,-46],[z,-34]],w*2,m,2);
  shell(g,[[z+6,7,w-2,17,.77],[z+18,8,w,19],[27,8,w,20],[55,5,w-1,19],
    [73,2,w-2,15,.87],[78,0,w-3,13,.66]],p.blued,.66);
  g.box(0,-8,center,w*2+3,4,77-z,p.carbon,1.3);
  for(const side of sides){
    const x=w*side;
    g.box(x,-34,-105,3,10,64,p.gray,1.45);
    g.box(x+side,-34,-105,3,6.3,57,p.edge,1.25);
    for(const [u,v] of [[z+14,-23],[-142,-15],[-55,-17],[-23,-26],[24,-28],[57,-32],[67,-18]]){
      g.cyl('x',x+side,v,u,3.37,3.63,p.carbon,9);
      g.cyl('x',x+side*2.41,v,u,2.35,1.74,p.machined,8);
    }
    // Stamped ribs wrap over the dust cover rather than ending in a square.
    for(const k of [z+36,z+67,-38,23,49]){
      g.hose([[x*.99,1,k],[x*.934,16,k],[x*.684,23,k],[x*.31,26.4,k],[0,27.4,k]],1.08,p.gray,5);
    }
    g.box(x+side*.24,-12,center,1.5,2.19,67-z,p.machined,.54);
  }
  // Right-side selector bar, riveted pivot, right ejection port and release.
  g.cyl('x',w+2,-17,30,8,4,p.carbon,13);
  g.cyl('x',w+4,-17,30,5.32,3,p.bolt,12);
  g.plate([[35,-17],[28,-24],[-77,-36],[-88,-30],[-77,-22],[29,-12]],3.5,p.blued,.83,w+5);
  g.box(w+8,-27,-78,8,9,22,p.carbon,2,[.04,0,0]);
  g.box(w+9,-22,-76,3.6,1.5,17,p.machined,.35);
  g.label(w+1.45,-22,-19,23,5,16,p.ink,face(1));
  port(g,bolt,w,4,-115,70);
  charging(g,bolt,w,3,1,long?91:87,1,!long);
  g.box(-w-.94,-23,-33,4,18,35,p.edge,1.1);
  g.cyl('x',-w-4,-24,-28,4.86,5,p.machined,9);
  g.cyl('x',-w-7,-24,-28,2.6,2,p.slot,7);
  idPlate(g,s,id,w,1,-112,h,long?75:67);
  g.label(-w-1.33,-22,-107,42,6.47,14,p.ink,face(-1));
  g.label(-w-1.13,-35,4,34,5.8,16,p.ink,face(-1));
  g.plate([[-59,-45],[-61,-69],[-53,-74],[-44,-53]],14,p.carbon,1.8);
  g.cyl('x',0,-52,-54,5.4,26,p.machined,11);
  // Side-mounted dovetail brackets rise above the cover for the collimator.
  for(const k of [-64,34]){
    g.box(-w-5,-8,k,8,22,26,p.carbon,2);
    g.plate([[k-10,-16],[k+10,-13],[k+9,32],[k-8,32]],4,p.gray,1.05,-w-8);
    h.screw(g,-1,w+10,-4,k,4.3);
    g.box(-8,29,k,w+31,7,18,p.blued,1.52);
  }
  g.box(-w-8,23,-15,6,8,116,p.carbon,1.5);
  h.upperRail(g,-104,50,s.railY,24,4,p.blued);
  rear(g,w*2-6,10,77,id,h,p.blued);
  if(g.tier){
    g.box(0,23,61,29,4,17,p.blued,1.3,[.23,0,0]);
    g.box(0,25.62,57,20,2.18,7.63,p.carbon,.71);
    for(let j=0;j<3;j++)g.box(0,26.9,55+j*2.13,17,.78,.76,p.machined);
    for(const side of sides){
      g.cyl('y',side*11,23.91,61,2.12,3.3,p.bolt,9);
      g.cyl('y',side*11,25.74,61,1.12,.57,p.slot,6);
    }
  }
  // Locking tab with a witness mark on the back face.
  g.box(0,-3,85,21,13,12,p.carbon,1.5);
  g.cyl('z',0,-3,91,4.64,3.74,p.machined,12);
  g.box(0,-3,92.96,7,1,1,p.slot,0,[0,0,-.34]);
}

function frontWood(g,s,h,m,long){
  const start=s.front,end=s.end,mid=(start+end)*.5;
  const length=start-end,body=long?p.ash:p.lacquer;
  g.cyl('z',0,0,mid,12.9,length+12,p.blued,15);
  g.cyl('z',0,17,mid,10.4,length+31,p.carbon,13);
  g.box(0,5,start-12,48,55,36,m,3);
  g.box(0,19,start-28,36,27,41,p.blued,3.4);
  shell(g,[[end+3,-13,21,16,.69],[end+12,-13,24,21],[end+41,-13,26,22],
    [mid,-12,26,23],[start-39,-13,25,22],[start-5,-12,21,19,.74]],body,.57,true);
  shell(g,[[end+17,16,16,12,.59],[end+24,17,19,14],[mid,17,20,14],
    [start-56,17,18,14],[start-45,16,16,12,.76]],long?trim(0x5f6547):p.lacquer,.65,!long);
  for(const z of [end+5,mid+18,start-14]){
    if(z===mid+18&&!long)continue;
    g.box(0,-12,z,50,44,z===mid+18?8:12,p.blued,3.3);
    for(const side of sides)h.screw(g,side,25,-12,z,2.7);
  }
  for(const z of [end+18,start-47]){
    g.box(0,16,z,39,32,9,p.carbon,3);
    g.cyl('x',0,6,z,5,49,p.blued,11);
  }
  for(const side of sides){
    g.hose([[side*20,5,end+14],[side*20,6,mid],[side*19,6,start-31]],2.11,p.carbon,7);
    const count=long?6:3;
    for(let j=0;j<count;j++){
      const at=end+33+(length-98)*(j+.5)/count;
      g.box(side*20.25,10,at,2.2,7.24,long?14:18,p.slot,1.1);
      g.box(side*20.79,6.93,at,1.48,1.48,long?11:16,p.machined,.46);
    }
    if(g.tier){
      g.hose([[side*25,-18,end+29],[side*26,-16,end+51],[side*26,-16,mid+17],[side*24,-16,start-35]],.91,tone(body,.47),5);
      for(let j=0;j<3;j++)g.cyl('x',side*21.6,7,start-21-7*j,1.37,1.8,p.bolt,7);
    }
  }
  // Tangent rear leaf laid against the gas block, visible from the shoulder.
  g.box(0,34,start-16,18,6,69,p.blued,1.54,[.058,0,0]);
  g.box(0,38,start-22,14,3.42,45,p.carbon,1.36);
  g.box(0,40,start-2,24,6,12,p.machined,1.81);
  for(const side of sides)g.box(side*9,43,start-2,5,6,11,p.carbon,1);
  if(g.tier)for(let j=0;j<6;j++)g.box(-3.5,40.08,start-42+j*5,5,.38,.67,p.ink);
  sling(g,26,-9,end+8,-1,6);
}

export function eastern(id,{body:g,mag,bolt},s,h,m){
  const long=id===29;
  butt(g,long,m);pressed(g,bolt,id,s,h,m,long);frontWood(g,s,h,m,long);
  curvedMagazine(mag,s.mag,long);
  const {end,muzzle:z}=s;
  const block=end-42,front=z+(long?93:63);
  g.cyl('z',0,0,(z+end)*.5,long?14.7:11.36,end-z,p.blued,16);
  g.cyl('z',0,0,block,17,26,p.carbon,16);
  g.cyl('z',0,18,end-18,10,62,p.blued,13);
  g.cyl('z',0,18,end-27,11.73,9,p.machined,12);
  g.tube([0,19,block+3],[0,5,block-26],9.48,p.carbon,12);
  g.cyl('z',0,-15.76,(end+front)*.5,2.13,end-front+39,p.machined,8);
  g.cyl('z',0,0,front,16.7,29,p.carbon,14);
  frontPost(g,front,11,!long);
  if(long){
    for(let j=0;j<7;j++)g.cyl('z',0,0,block-42-7*j,16.53,3.86,p.gray,14);
    g.cyl('z',0,0,z+32,18,63,p.carbon,16);
    g.cyl('z',0,0,z+61,19,12,p.machined,14);
    for(let j=0;j<7;j++){
      const a=j*TAU/7;
      g.box(Math.cos(a)*17.9,Math.sin(a)*17.9,z+28,1.28,6.71,33,p.slot,0,[0,0,a]);
    }
    mouth(g,z,18.2,7);bipod(g,front+15,-25,208,true);
  }else{
    g.cyl('z',0,0,z+36,14.22,15,p.carbon,14);
    g.cyl('z',0,0,z+17,14.29,28,p.machined,14);
    // Oblique upper lip on the short compensator.
    g.box(0,9,z+14,21,10,26,p.blued,3,[.22,0,0]);
    g.cyl('z',0,0,z+28,15.1,3,p.blued,14);
    mouth(g,z,14.21,7);
  }
}
