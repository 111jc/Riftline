// Optional close-up artwork on in-game props. The shared gameplay shape,
// collision radius, movement and item costs remain independent of detail.
import {Forge,paints as P,coat,shade,TAU,sides} from './fleet-forge.js';
import {fitting} from './fleet-detail.js';

const enamel=coat(0x5f6249,.56,.26,0,1.8);
const oxide=coat(0x333832,.66,.35,0,1.25);
const stripe=coat(0xd7ae4d,.72,.18,0,1.75);
const raw=coat(0x969489,.36,.63,0,.82);
const y=[0,1,0],z=[0,0,1];

export function grenadeTrim(parent){
 const b=new Forge();
 // Keep the original silhouette, use smooth rolled bands and a separate
 // finish for the painted serial. The narrow grooves catch glancing light.
 b.turn([0,0,0],y,[
  [-.0654,.0179,oxide],[-.064,.0225],[-.061,.0266],[-.057,.0306],
  [-.054,.0328],[-.049,.0354],[-.045,.0372],[-.0407,.0383,oxide],
  [-.0401,.0385,raw],[-.0396,.0386],[-.035,.0393],[-.031,.0396],
  [-.024,.0399],[-.019,.0397],[-.0161,.0396,oxide],[-.0154,.0403],
  [-.0147,.0406,P.black],[-.0112,.0406],[-.0105,.0402,raw],[-.0101,.0395],
  [-.008,.0394],[-.006,.0392],[-.001,.0385], [.002,.0379,oxide],
  [.0038,.0375,stripe],[.0088,.0351],[.0096,.0342], [.012,.0313],
  [.015,.0269],[.017,.023], [.0192,.0177,oxide]
 ],enamel,36);
 b.turn([0,.0194,0],y,[[0,.0176,P.black],[.002,.0185,raw],[.003,.0187,oxide],[.004,.0186],[.005,.0158],[.009,.0157,P.steel],[.01,.0146],[.014,.0144,P.bronze],[.016,.0146],[.017,.0123]],oxide,24);
 for(let k=0;k<26;k++){
  const a=k*TAU/26,s=Math.sin(a),c=Math.cos(a);
  b.box([s*.01575,.0264,c*.01575],[.00135,.0045,.0012],k%2?oxide:P.bolt,0,[0,a,0]);
 }
 for(let k=0;k<4;k++){
  const a=k*TAU/4;
  b.arcTag(k%2?'SERIAL':'ID',.04019,-.028,a,.0318,.0134,k%2?P.cream:stripe,10);
  b.arcTag('HAZARD',.03872,-.041,a+.66,.014,.0051,P.yellow,5);
 }
 for(let k=0;k<19;k++){
  const a=(k+.2)*2.39996;
  const h=.00052+.00088*(.5+.5*Math.sin(k*11.5));
  b.arcTag('LOGO',.04022,-.0157+Math.sin(k*5)*.0016,a,h*2.6,h,raw,1);
 }
 for(const s of sides){
  b.box([.0086,.06335,s*.006],[.029,.0016,.0016],raw,.0005);
  b.box([.04725,-.013,s*.0077],[.0012,.041,.00155],P.recess,.00042);
  b.tube([-.007,.048,s*.021],[-.007,.048,s*.023],.0043,P.bolt,15,.00355);
  b.tube([-.007,.048,s*.0229],[-.007,.048,s*.0232],.0019,P.black,9);
 }
 b.loop([-.023,.049,.0231],z,.019,.00168,raw,40);
 b.tag('01',[.0472,-.005,0],[0,0,-.009],[0,.012,0],P.cream);
 fitting(parent,b.mesh('Field equipment | enamel and lettering',false),3,4.8);
}
export function chargeTrim(parent){
 const b=new Forge(),print=coat(0xaca893,.95,.015);
 for(const s of sides){
  const x=.112*s;
  for(const v of sides){
   b.box([x+v*.0114,0,.0236],[.0017,.158,.0016],P.rubber);
   for(let j=0;j<18;j++){
    const a=-.075+j*.0086;
    b.box([x+v*.01,a,.0244],[.0008,.005,.00075],print);
   }
  }
  b.box([x,-.042,.0343],[.035,.028,.0031],P.steel,.0015);
  b.box([x,-.042,.0361],[.028,.02,.0028],oxide,.0011);
  b.box([x,-.043,.038],[.025,.004,.002],raw,.00072);
  for(const d of sides){
   b.tube([x+d*.012,-.042,.0357],[x+d*.012,-.042,.0385],.0027,P.bare,9);
   b.box([x+d*.012,-.042,.0386],[.0028,.0007,.0003],P.recess);
  }
  b.tag('SERIAL',[s*.067,-.061,.02088],[.053,0,0],[0,.019,0],oxide);
  b.tag('HAZARD',[s*.065,.062,.0209],[.044,0,0],[0,.022,0],P.cream);
 }
 b.tag('ID',[-.012,-.039,.043],[.034,0,0],[0,.009,0],P.cream);
 for(let i=0;i<6;i++)b.box([-.05+.01*i,.019,.042],[.0007,.025,.0009],shade(P.red,.46));
 for(let j=0;j<3;j++)b.box([.029+j*.007,.008,.0411],[.004,.005,.001],j===1?P.amber:raw,.0003);
 fitting(parent,b.mesh('Field equipment | stitched case',false),3,6.7);
}
