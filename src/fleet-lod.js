import {Group,LOD} from 'three';
import {Forge,paints as P,coat,sides,TAU} from './fleet-forge.js';
import {detailRange,fidelity,projectionScale} from './fleet-quality.js';

// At roughly sixty screen pixels of vehicle height, swap to a single welded
// silhouette. The effective distance accounts for optical zoom as well as range.
class RangeDetail extends LOD{
  update(camera){
    const a=camera.matrixWorld.elements,b=this.matrixWorld.elements;
    const d2=(a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2;
    const level=this.levels[1],factor=projectionScale(camera);
    const cutoff=level.distance*factor*detailRange[fidelity.value]*(this._currentLevel?1-level.hysteresis:1);
    const far=d2>cutoff*cutoff;
    this.levels[0].object.visible=!far;level.object.visible=far;
    this._currentLevel=far?1:0;
  }
}

class Simple extends Forge{
  constructor(){super();this.coarse=true;}
}
const y=[0,1,0],z=[0,0,1];
function wheels(b,quad){
  const r=quad?.327:.469,x=quad?.491:.867,d=quad?.702:1.434,w=quad?.13:.188;
  for(const s of sides)for(const t of sides){
    b.tube([s*(x-w),r,d*t],[s*(x+w),r,d*t],r,P.rubber,12);
    b.tube([s*(x+w),r,d*t],[s*(x+w+.014),r,d*t],r*.56,P.dark,9);
    b.tube([s*(x+w+.014),r,d*t],[s*(x+w+.027),r,d*t],r*.21,P.bolt,7);
  }
}
function carrier(b){
  const a=coat(0x727157);
  b.box([0,.677,0],[1.372,.609,4.366],P.black);
  b.box([0,1.017,0],[1.712,.342,4.292],a);
  b.box([0,.867,0],[1.869,.638,1.831],a);
  b.loft([[-.919,1.211,.892],[-.492,1.955,.737],[1.714,1.955,.737],[2.116,1.619,.79]]
    .map(([p,h,w])=>[[-.895,1.119,p],[.895,1.119,p],[w,h,p],[-w,h,p]]),a);
  b.panel([[-.835,1.314,-.883],[.835,1.314,-.883],[.709,1.887,-.551],[-.709,1.887,-.551]],P.glass);
  b.box([0,.859,-2.209],[.952,.42,.083],P.black);
  b.box([0,.493,-2.292],[1.93,.198,.208],P.dark);
  b.box([0,.494,2.146],[1.93,.198,.241],P.dark);
  b.tube([-.194,1.123,2.111],[-.194,1.123,2.413],.431,P.rubber,12);
  b.box([.496,1.021,2.266],[.317,.504,.231],P.olive);
  for(const s of sides){
    b.box([s*.694,.828,-2.184],[.311,.39,.084],a);
    b.box([s*.671,.859,-2.238],[.197,.154,.053],P.light);
    b.box([s*.765,1.028,2.146],[.146,.352,.132],P.stop);
    for(const t of sides)b.box([s*.872,1.061,1.433*t],[.394,.118,1.126],a);
    for(const [p,q,r] of [[-.73,.019,-.383],[.111,.875,.113],[.998,1.59,.998]]){
      b.panel([[s*.895,1.32,p],[s*.895,1.32,q],[s*.778,1.828,q],[s*.778,1.828,r]],P.glass);
    }
    b.tag('07',[s*.937,.938,-.326],[0,0,-s*.337],[0,.193,0]);
    b.box([s*1.051,1.48,-.639],[.175,.217,.093],P.dark);
  }
  b.box([0,2.108,1.179],[.992,.241,.647],P.olive);
  b.tube([0,1.946,0],[0,2.236,0],.394,P.dark,10);
  b.box([0,2.341,-.046],[.727,.261,.412],a);
  b.tube([0,2.365,0],[0,2.365,-1.348],.067,P.black,7);
  wheels(b,false);
}
function quad(b){
  b.box([0,.512,0],[.436,.383,1.669],P.black);
  b.box([0,.769,.129],[.389,.16,.784],P.rubber);
  b.box([0,.918,.697],[.68,.231,.368],P.olive);
  b.box([0,.787,-.568],[.428,.245,.55],P.green);
  b.box([0,.699,-.9],[.774,.219,.099],P.black);
  b.tube([0,.806,-.389],[0,1.171,-.362],.04,P.dark,6);
  b.tube([-.434,1.182,-.333],[.434,1.182,-.333],.028,P.dark,6);
  b.tube([0,.903,-.744],[0,.903,-1.398],.036,P.dark,6);
  for(const s of sides){
    b.box([s*.392,.734,-.942],[.206,.087,.031],P.light);
    b.box([s*.392,.714,.943],[.207,.059,.019],P.stop);
    for(const t of sides){
      b.box([s*.391,.743,t*.672],[.462,.109,.47],P.olive);
      b.box([s*.391,.747,t*.655],[.471,.124,.173],P.orange);
    }
  }
  wheels(b,true);
}
function helo(b){
  const a=coat(0x515a5c);
  b.orb([0,1.372,-.136],[.893,.94,2.217],a,14,8);
  b.orb([0,1.54,-.868],[.849,.801,1.527],P.glass,14,8);
  b.tube([0,1.534,1.009],[0,1.956,5.706],.442,a,9,.117);
  b.box([0,2.047,5.721],[.093,1.541,.429],a,0,[.141,0,0]);
  b.box([0,1.888,4.431],[2.077,.068,.397],a);
  b.box([0,2.29,.227],[1.106,.373,1.961],a);
  b.tube([0,2.378,.08],[0,3.042,.08],.113,P.dark,7);
  for(let i=0;i<5;i++)b.at([0,2.964,.08],[0,i*TAU/5+.243,0],()=>{
    b.box([2.122,0,0],[4.233,.031,.207],P.dark);
    b.box([4.11,0,0],[.318,.042,.222],P.yellow);
  });
  for(const s of sides){
    b.tube([s*.923,.057,-1.813],[s*.923,.057,1.778],.058,P.dark,6);
    for(const t of sides)b.tube([s*.923,.057,t*.908],[s*.556,.689,t*.821],.041,P.dark,6);
    b.tube([s*1.073,.701,-.576],[s*1.073,.701,.531],.178,a,7);
    b.tube([s*.414,2.219,.453],[s*.414,2.219,1.731],.19,P.dark,7);
    b.tag('16',[s*.89,1.083,-.389],[0,0,-s*.398],[0,.241,0]);
  }
  b.turn([0,1.883,4.569],z,[[0,.166],[.364,.155]],P.orange,8);
}
function fuel(b){
  const red=coat(0x9a3828,.56,.31);
  b.turn([0,0,0],y,[[0,.284],[.363,.284],[.574,.284,P.cream],[.884,.284]],red,12);
  for(const h of [.29,.606])b.tube([0,h,0],[0,h+.024,0],.296,P.red,12);
  for(const s of sides)b.tag('FUEL',[0,.457,s*.287],[s*.171,0,0],[0,.123,0],P.black);
}
function supply(b){
  b.box([0,.216,0],[1.091,.428,.659],P.olive);
  b.box([0,.444,0],[1.098,.062,.672],P.black);
  b.box([0,.53,0],[1.081,.131,.654],P.green);
  for(const s of sides){
    b.box([s*.397,.313,0],[.117,.622,.697],P.olive);
    b.box([0,.464,s*.343],[.156,.026,.013],P.cyan);
    b.tag('SUPPLY',[0,.255,s*.332],[s*.313,0,0],[0,.157,0]);
  }
}
const silhouettes={0:carrier,1:quad,2:helo,barrel:fuel,supply};
const distances={0:34,1:23,2:52,barrel:16,supply:18};
export function installDetail(root,key){
  if(!silhouettes[key])return;
  const b=new Simple();
  silhouettes[key](b);
  const far=b.mesh('Distant '+key);
  const near=new Group(),lod=new RangeDetail();
  for(const child of [...root.children])near.add(child);
  near.name='Detailed '+key;far.visible=false;
  lod.addLevel(near,0);lod.addLevel(far,distances[key],.132);
  root.add(lod);return lod;
}
