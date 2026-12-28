import * as T from 'three';
import {Batch,TAU,HALF,PI,surface,paint,trim,rubber,iron,cloth,glass,ramp,clamp} from './op-geometry.js';
import {gearTier,linkTier} from './op-quality.js';
import {finish} from './op-finish.js';
import {meleeSpec} from './melee-data.js';

// Tool space: Y follows the handle, its midpoint is the centre of the grip.
// Separate moving parts retain their true hinge centres in both the field and
// the inspection scene. Dimensions use the same millimetre scale as the arms.
const side=[-1,1],across=[HALF,0,0],reverse=[0,PI,0],up=[0,0,HALF];
const black=surface(0x25292b,.39,.49),graphite=iron(0x484e50),slot=surface(0x121618,.68,.18);
const alloy=iron(0x778188),chamfer=surface(0xc6cdd0,.237,.82),bright=surface(0xe6eff1,.158,.91);
const brass=surface(0xc1924f,.32,.78),bronze=surface(0x7d5426,.49,.61),gold=surface(0xe6ba68,.236,.79);
const rubberGrip=rubber(0x202423),groove=rubber(0x33393a),cord=cloth(0x4a4937),wrap=cloth(0x303331);
const ink=surface(0xe3dec9,.48,.17),caution=trim(0xe88436),crimson=trim(0xb23232),nickel=trim(0x788a97);
const materials=[null,paint(0x5a624d),paint(0x617176),paint(0x5063a2),paint(0x80704c),
  paint(0x325571),paint(0x333a3d),paint(0xb5894d),paint(0x885a43),paint(0x566046)];
const boxes=[];
function plate(g,shape,thickness,m,r=0,z=0){
  g.under([0,0,z],[0,HALF,0],q=>q.plate(shape,thickness,m,r));
}
function pin(g,x,y,d,r=3,m=alloy){
  g.cyl('z',x,y,0,r+.85,d,slot,12);
  for(const s of side){
    g.cyl('z',x,y,(d*.5+.46)*s,r,1.5,m,12);
    g.cyl('z',x,y,(d*.5+1.31)*s,r*.496,.45,slot,6);
    if(g.tier)g.box(x,y,(d*.5+1.61)*s,r*1.47,.68,.4,graphite,0,[0,0,.41]);
  }
}
function braid(g,start,stop,r,pitch,m,phase=0,w=.78){
  const n=Math.max(8,Math.round((stop-start)/pitch*(g.tier?11:7)));
  const points=[];
  for(let i=0;i<=n;i++){
    const y=start+(stop-start)*i/n,t=(y-start)*TAU/pitch+phase;
    points.push([r*Math.sin(t),y,r*Math.cos(t)]);
  }
  g.hose(points,w,m,g.tier?5:4);
}
function printed(g,r,y,width,h,id,m,rot=HALF){
  for(const s of side){
    g.under([0,y,r*s],[0,s>0?0:PI,0],p=>p.wrap(r,t=>t.label(0,0,.51,width,h,id,m,[0,0,rot])));
  }
}

// Forge a succession of bevelled cross sections. The ridge, hollow and
// sharpened edge receive distinct metal roughness and actual face normals.
function forged(g,rows,materials,symmetry=false){
  const bands=symmetry?[[0,0],[.066,.39],[.339,.84],[.462,1],[.538,1],[.661,.84],[.934,.39],[1,0]]:
    [[0,0],[.053,.35],[.27,.941],[.53,1],[.85,1],[.952,.86],[1,0]];
  for(let j=1;j<bands.length;j++){
    const vertices=[],indices=[];
    for(const s of side)for(let i=0;i<rows.length;i++){
      const [y,l,r,d]=rows[i];
      const start=vertices.length/3;
      for(const k of [j-1,j])vertices.push(l+(r-l)*bands[k][0],y,s*d*bands[k][1]);
      if(i){
        const a=start-2,b=start-1,c=start,d=start+1;
        if(s>0)indices.push(a,b,d,a,d,c);else indices.push(a,d,b,a,c,d);
      }
    }
    const mesh=new T.BufferGeometry();
    mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    mesh.setIndex(indices);mesh.computeVertexNormals();
    g.merge(mesh,materials[j-1]);
  }
  for(const row of [rows[0],rows[rows.length-1]]){
    const [y,l,r,d]=row;
    if(r-l>3)g.box((l+r)*.5,y,0,(r-l)*.78,1,d*1.65,graphite);
  }
}
function knifeGrip(g,id,m){
  const dagger=id===2,curved=id===8;
  const skin=dagger?rubberGrip:m;
  const pommel=dagger?brass:graphite;
  g.loft([[-76,0,0,15,10,.54],[-69,curved?4:0,0,20,14],[-55,0,0,18,14],
    [-31,-1,0,18,15],[0,0,0,19,15],[26,1,0,18,14],[41,2,0,15,13],[55,1,0,18,13],
    [65,0,0,19,13,.75]],skin,16,.72);
  g.loft([[-79,0,0,16,11],[-74,0,0,22,15],[-66,0,0,20,14]],pommel,14,.79);
  g.loft([[54,0,0,19,14],[57,0,0,20,15],[63,0,0,20,14]],pommel,14,.86);
  if(dagger){
    g.cyl('y',0,-2,0,17,106,rubberGrip,16);
    for(let i=0;i<11;i++)g.ring(0,-51+9.68*i,0,16.55,1.7,i===5?brass:groove,16,5,across);
    for(const y of [-58,53])g.cyl('y',0,y,0,18.3,6,brass,16);
    g.cyl('y',0,-79,0,13,14,bronze,14,18);
    g.cyl('y',0,-87,0,8,5,brass,10);
  }else{
    for(const s of side){
      g.box(0,-3,s*14.4,24,99,5,curved?trim(0x6c4531):groove,2);
      for(let j=0;j<10;j++)g.box(0,-39+7*j,s*17,18,2.7,1.64,curved?bronze:rubberGrip,0,[0,0,s*.28]);
    }
    for(const y of [-53,-3,41])pin(g,1,y,33.7,3.48,curved?brass:alloy);
    g.ring(0,-82,0,7.5,2.21,pommel,16,6);
    g.hose([[-4,-86,1],[-13,-99,5],[-4,-119,9],[6,-126,4],[11,-109,-5],[4,-85,-3]],2.65,curved?cord:wrap,7);
    g.box(0,-93,0,16,10,12,black,4);
  }
  if(id===1){
    plate(g,[[-34,65],[-25,74],[-16,66],[14,66],[23,69],[29,76],[34,71],[29,56],[14,55],[-21,56],[-32,52]],25,graphite,2);
    g.box(0,61,0,32,4,28,caution,.9);
  }else if(dagger){
    g.box(0,63,0,86,11,24,brass,3.8);
    for(const s of side)g.ball(41*s,63,0,8,6.41,11,bronze,12,7);
    g.box(0,66,0,49,7,25,gold,2);
  }else{
    plate(g,[[-41,61],[-28,76],[24,70],[28,50],[14,52],[-15,54],[-31,48]],29,bronze,2.5);
    g.box(0,65,0,42,7,30,brass,1.5);
  }
}
function blade(g,id,m){
  knifeGrip(g,id,m);
  if(id===1){
    forged(g,[[67,-19,18,3.73],[86,-20,18,3.81],[131,-21,18,3.81],[179,-21,18,3.6],
      [202,-16,16,3.23],[219,-8,15,2.27],[235,2,12,1.24],[249,12,12.2,.07]],
      [bright,alloy,graphite,black,alloy,chamfer]);
    for(let i=0;i<8;i++)plate(g,[[16,90+i*6],[20,90+i*6],[18,94+i*6],[16,95+i*6]],4,alloy,.3);
    for(const s of side){
      g.box(4,149,3.73*s,6.1,108,1.11,slot,.5);
      g.box(5,149,4.21*s,1.1,99,.5,alloy);
      g.label(-9,144,s*3.91,55,7.5,32,ink,s>0?up:[0,PI,HALF]);
    }
    pin(g,7,82,8.3,3.41,black);
  }else if(id===2){
    forged(g,[[70,-19,19,4.2],[92,-22,22,5.25],[141,-21,21,5.81],[200,-18,18,5],
      [239,-12,12,3.9],[272,-4,4,1.9],[292,-.13,.13,.11]],
      [bright,alloy,chamfer,graphite,chamfer,alloy,bright],true);
    for(const s of side){
      g.box(0,131,5.36*s,3.43,78,.89,brass,.35);
      g.label(0,83,5.01*s,37,14,62,bronze,s>0?null:reverse);
      g.cyl('z',0,64,13*s,7.3,4,bronze,12);
      g.cyl('z',0,64,15.4*s,4.4,1.5,glass(0x455564),12);
    }
  }else{
    forged(g,[[65,-21,19,4.6],[94,-20,19,4.6],[142,-21,23,4.8],[181,-28,28,4.8],
      [232,-43,29,4.9],[275,-68,13,4.85],[320,-95,-14,4.32],[352,-106,-41,3.69],
      [381,-105,-74,2.5],[412,-98,-97,.11]],[bright,chamfer,graphite,alloy,black,chamfer]);
    for(const s of side){
      g.hose([[8,85,s*4.61],[12,166,s*4.92],[3,234,s*5.02],[-22,290,s*4.79],[-63,349,s*3.98]],1.35,bronze,5);
      g.label(-6,171,s*5.03,76,10,12,ink,s>0?up:[0,PI,HALF]);
      g.label(-12,239,s*5.12,46,23,62,brass,s>0?null:reverse);
    }
  }
}
function butterfly(body,moving,swing,m){
  for(const s of side){
    const g=s>0?body:swing,x=s*10;
    g.box(x,-5,0,17.5,141,16,graphite,2.6);
    for(const j of side){
      g.box(x,-4,j*9.2,17.8,139,5,m,2);
      g.box(x,-4,j*12,11,108,1.9,trim(0x473065),.8);
      for(let i=0;i<7;i++){
        const y=-52+i*16;
        g.cyl('z',x,y,j*12.98,4.4,1.44,slot,9);
        if(g.tier)g.ring(x,y,j*13.26,4.32,.61,nickel,10,4);
      }
    }
    pin(g,x,59,23.8,6.32,alloy);pin(g,x,-65,23.8,4.23,alloy);
    g.box(x,-73,0,15,11,23,alloy,3);
  }
  body.box(2,-77,0,31,7,12,black,2);
  body.cyl('z',12,-76,0,3.83,24,brass,10);
  moving.box(0,60,0,23,25,7,alloy,2);
  forged(moving,[[68,-13,13,2.75],[101,-15,13,3.12],[160,-15,13,3.12],
    [190,-9,12,2.43],[209,-2,8,1.24],[226,2,2.14,.08]],
    [bright,alloy,trim(0x5c86a4),trim(0x474676),chamfer,bright]);
  for(const s of side){
    moving.box(3,128,3.15*s,4.21,87,.71,black,.32);
    moving.label(-5,109,3.34*s,35,6,42,ink,s>0?up:[0,PI,HALF]);
  }
}
function wrappedShaft(g,tip,r,bodyMat){
  g.cyl('y',0,(tip-76)*.5,0,r,tip+76,bodyMat,14,r*.91);
  g.cyl('y',0,-4,0,r+3.2,137,rubberGrip,18,r+1.98);
  braid(g,-67,60,r+2.46,10.1,groove,0,1.41);
  g.cyl('y',0,-75,0,r+5.2,11,graphite,16);
  g.cyl('y',0,-81,0,r+4.83,4,black,16);
  g.cyl('y',0,68,0,r+3.77,10,graphite,14);
  g.ring(0,64,0,r+3,1.88,caution,16,5,across);
}
function axe(g,m){
  wrappedShaft(g,362,15,m);
  g.cyl('y',0,241,0,16.5,146,wrap,14);
  braid(g,171,307,16.22,12,rubberGrip,0,1.7);
  g.cyl('y',0,311,0,20,44,alloy,12);
  for(let j=0;j<3;j++)g.ring(0,290+j*5,0,19,.86,black,14,5,across);
  plate(g,[[-28,327],[-75,311],[-94,289],[-106,303],[-112,331],[-114,375],[-101,409],
    [-74,399],[-27,388],[21,390],[82,379],[94,370],[29,352],[21,324],[3,308]],34,graphite,3.6);
  forged(g,[[289,-99,-89,7],[306,-121,-82,14],[336,-128,-78,18],[378,-127,-81,17],[411,-117,-93,13]],
    [bright,chamfer,alloy,graphite,graphite,alloy]);
  g.box(0,358,0,51,92,48,m,8);
  for(const s of side){
    g.box(0,354,s*25,45,58,5,black,2);
    g.label(0,356,s*28,72,27,62,caution,s>0?null:reverse);
    g.cyl('z',-54,356,s*18,15.5,4,slot,6);
    g.cyl('z',-54,356,s*20,10.7,2,alloy,6);
    g.box(-46,385,s*18,40,6,4,caution,0,[0,0,-.18]);
  }
  pin(g,0,385,48,5.67);pin(g,0,329,48,5.67);
  printed(g,15,118,68,10,12,ink);
}
function bat(g,m){
  g.loft([[-88,0,0,21,21],[-83,0,0,25,25],[-73,0,0,24,24],[-68,0,0,14,14],
    [92,0,0,14,14],[155,0,0,15,15],[227,0,0,18,18],[337,0,0,25,25],[431,0,0,31,31],
    [495,0,0,34,34],[633,0,0,34,34],[641,0,0,31,31],[645,0,0,24,24]],m,23,1);
  g.cyl('y',0,27,0,16.3,189,rubberGrip,16);
  braid(g,-64,120,16.22,14.5,wrap,0,1.52);
  g.cyl('y',0,124,0,17.2,17,crimson,20);
  for(const [y,r,w,mat] of [[142,16,4,bright],[174,16.7,6,black],[393,30,23,crimson],[411,31,7,ink],
    [426,31.84,6,ink],[615,34.6,19,crimson],[630,34.8,7,ink],[641,32.9,6,alloy]]){
    g.cyl('y',0,y,0,r,w,mat,22);
  }
  g.cyl('y',0,646,0,26,4,graphite,20);
  g.cyl('y',0,649,0,20,3,black,20);
  printed(g,34.6,539,134,33,32,ink);
  printed(g,29.4,455,32,61,62,ink);
  printed(g,21.65,272,73,14,42,ink);
}
function baton(body,mid,tip,cap,m){
  body.cyl('y',0,1,0,17.1,166,rubberGrip,18);
  for(let j=0;j<15;j++)body.ring(0,-61+j*8.65,0,17,1.55,groove,14,5,across);
  body.cyl('y',0,-75,0,21,19,graphite,16);
  body.cyl('y',0,-86,0,17,8,black,16);
  body.cyl('y',0,80,0,19.1,33,m,16);
  body.ring(0,91,0,18.87,1.25,bright,18,5,across);
  body.box(-18,67,0,6.5,25,12,alloy,2);
  pin(body,-19,78,13,3.31);
  mid.cyl('y',0,145,0,14.72,135,alloy,18);
  mid.cyl('y',0,201,0,15.43,21,black,16);
  printed(mid,14.89,142,77,9,39,ink);
  tip.cyl('y',0,265,0,11.77,139,chamfer,16);
  tip.cyl('y',0,321,0,12.67,21,black,16);
  cap.cyl('y',0,397,0,8.6,157,alloy,16);
  cap.cyl('y',0,465,0,12.9,21,black,14);
  cap.cyl('y',0,475,0,13.2,11,alloy,14);
  cap.ball(0,480,0,12.2,6.21,12.2,groove,11,6);
}
function knuckles(g,m){
  const yAxis=[0,HALF,0];
  for(let j=0;j<4;j++){
    const y=37.5-j*25;
    g.ring(0,y,-24,13.32,3.72,brass,21,7,yAxis);
    for(const s of side)g.ring(s*5.4,y,-24,13.22,2.82,gold,21,7,yAxis);
    g.box(0,y,-39.6,22,17,8,m,3.1);
    g.box(0,y,-43.7,18,11.8,3.2,bronze,1);
    g.cyl('z',0,y,-45,3.6,3,gold,8);
  }
  g.box(0,0,-38,17,98,8,brass,3.7);
  for(const k of side){
    g.hose([[0,k*44,-19],[0,k*49,-7],[0,k*43,2],[0,k*25,8]],[6,7,8.45,9],brass,10);
    g.box(k*8,0,12.2,3,49,8,bronze,1.25);
    g.label(k*10.1,0,12.2,38,7.5,42,black,[HALF,HALF*k,0]);
  }
  g.box(0,0,11.3,20,63,14,m,5);
  g.box(0,0,18.2,16,47,5,graphite,1.9);
  g.label(0,0,21,33,10,14,ink,up);
}
function spade(g,m){
  wrappedShaft(g,286,15,graphite);
  g.box(0,174,0,34,178,34,m,8.1);
  for(let i=0;i<12;i++)g.box(0,93+i*12,0,34.8,4,34.8,rubberGrip,1.8);
  g.cyl('y',0,266,0,23.1,67,alloy,16);
  for(let j=0;j<7;j++)g.ring(0,246+j*6.4,0,22.7,1.18,graphite,15,5,across);
  g.box(0,307,0,72,38,36,m,4);
  g.cyl('x',0,317,0,16,88,graphite,14);
  for(const s of side){
    g.cyl('x',s*43,317,0,11,11,alloy,8);
    g.cyl('x',s*50,317,0,6,5,bright,6);
  }
  g.under([0,320,0],[-.086,0,0],p=>{
    plate(p,[[-71,11],[-83,41],[-80,143],[-48,186],[0,225],[48,186],[80,143],[83,41],[71,11]],9,m,2.9);
    for(const s of side){
      p.hose([[s*76,22,4],[s*82,42,7],[s*80,140,9],[s*47,185,8],[0,224,5]],3.43,chamfer,7);
      p.hose([[s*61,31,3],[s*41,59,11],[s*32,137,13],[s*5,206,6]],6.2,graphite,7);
      p.box(s*40,15,2,74,12,24,graphite,3);
      p.label(0,99,s*6.12,54,14,12,ink,s>0?null:reverse);
      p.label(0,136,s*6.1,72,32,62,ink,s>0?null:reverse);
    }
    for(let i=0;i<11;i++)plate(p,[[78,44+i*8],[88,46+i*8],[78,51+i*8]],8,alloy,.34);
    p.box(0,48,0,37,81,23,alloy,6);
    pin(p,0,31,25,6);pin(p,0,69,25,6);
  });
}

function geometry(id,tier){
  const key=tier*10+id;
  if(boxes[key])return boxes[key];
  const parts=[new Batch(false,tier,true)],g=parts[0],m=materials[id];
  const add=()=>{const p=new Batch(false,tier,true);parts.push(p);return p};
  if(id===1||id===2||id===8)blade(g,id,m);
  else if(id===3)butterfly(g,add(),add(),m);
  else if(id===4)axe(g,m);
  else if(id===5)bat(g,m);
  else if(id===6)baton(g,add(),add(),add(),m);
  else if(id===7)knuckles(g,m);
  else if(id===9)spade(g,m);
  return boxes[key]=parts.map(p=>p.bake());
}
const a=new T.Vector3(.01,.059,0),b=new T.Vector3(-.01,.059,0),tmp=new T.Vector3();
export function toolModel(id,skin=0){
  const root=new T.Group(),mat=finish(skin);
  const spec=meleeSpec(id);
  root.name=spec.name;
  const parts=geometry(spec.id,gearTier()).map((g,i)=>{
    const mesh=new T.Mesh(g,mat);mesh.name=spec.name+' / '+i;root.add(mesh);return mesh;
  });
  linkTier(mat,t=>geometry(spec.id,t).forEach((g,i)=>parts[i].geometry=g));
  root.userData.pose=(open=1,flip=0)=>{
    const f=clamp(open);
    if(id===3){
      const blade=parts[1],wing=parts[2],alpha=(f-1)*PI+flip*PI*.82;
      blade.rotation.z=alpha;
      blade.position.copy(a).sub(tmp.copy(a).applyQuaternion(blade.quaternion));
      wing.rotation.z=alpha*2+.42*Math.sin(f*PI);
      wing.position.copy(b).applyQuaternion(blade.quaternion).add(blade.position)
        .sub(tmp.copy(b).applyQuaternion(wing.quaternion));
    }else if(id===6){
      parts[1].position.y=-.139*(1-ramp(.025,.686,f));
      parts[2].position.y=parts[1].position.y-.122*(1-ramp(.17,.813,f));
      parts[3].position.y=parts[2].position.y-.132*(1-ramp(.29,1,f));
    }
  };
  root.userData.dispose=()=>{root.removeFromParent();mat.dispose()};
  return root;
}
