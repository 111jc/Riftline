import {HALF,PI,TAU,paint,iron,trim,cloth,glass,lit,tone} from './op-geometry.js';
import {p,sides,top,face,ported,shell,seal,sling,controls,port,charging,idPlate,rear,bipod,brake,mouth} from './op-longarms-parts.js';
import {stud,backStud,flute,suppressor,front,scuff} from './op-sidearms-kit.js';
import {makeOpticalUnit} from './op-accessories.js';
import {feedBox} from './op-longarms-vanguard.js';

export const nickel=iron(0x899296),dark=iron(0x343b3e),coyote=trim(0x92795a),phosphate=trim(0x454c4b);
export const moss=trim(0x525d44),tan=cloth(0x8f805f),web=cloth(0x484a38),ash=cloth(0x7a806c);
export const light=lit(0xbcd78f),amber=glass(0x6d4329),steel=iron(0x565d60);
export const walnut=p.walnut;

export function fieldSight(g,id,s,h,m){
  const magnified=s.scope==='marksman',small=s.proto===5;
  const code=magnified?(s.action==='bolt'||s.heavy?4:3):s.scope==='tube'?2:1;
  const hood=[47,49,53,56,58,61,71,75,88,91].includes(id)?m:
    [44,48,51,67,72,76,79,89,94].includes(id)?phosphate:dark;
  makeOpticalUnit(g,s,h,code,hood);
  const y=s.sight,z=s.lens,r=s.radius;
  if(magnified){
    const len=code===4?247:137,frontZ=z-len,R=code===4?31.7:26.4;
    const extension={44:92,67:61,68:24,69:15,70:52,71:61,72:54,73:53,74:88,75:82,76:76,77:32,78:87,79:111}[id];
    h.tunnel(g,0,y,frontZ-extension*.5,R-4,3.77,extension,hood,24);
    g.ring(0,y,frontZ-extension,R-2.64,2.13,p.rubber,24,6);
    g.lens(0,y,frontZ-extension+4,R-4,id===67||id===74?amber:p.ice,[0,PI,0]);
    g.cyl('z',0,y,frontZ-extension+11,R+.81,8.11,p.blued,21,R+.81,true);
    for(let j=0;j<2;j++)g.ring(0,y,frontZ-extension+17+j*5,R,.82,nickel,21,5);
    g.box(-r-6,y+11,z-42,9.46,20.1,13,steel,2.17,[0,0,-.326]);
    g.cyl('x',-r-9,y+13,z-42,4.74,6,p.carbon,9);
    g.label(0,y+r+5.52,z-31,33,8.41,h.label(id),p.bone,top);
    if(id===44||id===74||id===79){
      // Open objective cover and side windage gauge.
      const plane=frontZ-extension;
      g.cyl('x',0,y+R,plane,4.68,22,p.blued,11);
      g.under([0,y+R,plane],[.69,0,0],b=>{
        b.cyl('z',0,R,-1,R,4.4,p.rubber,28);
        b.cyl('z',0,R,1,R-2,3,p.edge,26);
        b.ring(0,R,3,R-3,.84,steel,25,5);
        b.label(0,R,3.31,R*1.24,10,20,p.amber);
      });
      const mid=z-len*.5;
      g.box(-32,y-8,mid,33,29,66,p.gray,4.3);
      g.box(-34,y-8,mid+33.05,30,22,3,p.carbon,1.21);
      g.label(-34,y-7,mid+34.84,24,9.81,112,light);
      g.cyl('z',-34,y-9,mid-32,14,12,dark,14);
      g.lens(-34,y-9,mid-38,11.3,p.ice,[0,PI,0]);
      if(g.tier)g.hose([[-47,y-18,mid+19],[-42,y-27,mid+33],[-25,y-32,mid+36],[-18,y-34,mid+29]],1.88,p.rubber,6);
    }else if(id===67||id===70){
      // Offset, insulated selector box under a long eastern-style scope.
      g.box(-23,y-14,-64,22,32,84,moss,3.61);
      g.cyl('z',-29,y-6,-65,9,88,p.blued,12);
      g.cyl('z',-29,y-6,-19,7,7,p.machined,12);
      g.label(-34.12,y-21,-65,41,7,107,p.bone,face(-1));
      for(let i=0;i<4;i++)g.ring(0,y,z-13-i*8,r+7.44,2.18,p.rubber,23,5);
    }else if(id===71||id===78){
      g.box(0,y+R+3,-45,37,8,43,p.blued,2.1);
      for(const k of sides)g.box(k*15,y+R+18,-45,5,24,13,hood,1.26);
      g.box(0,y+R+30,-45,35,5,13,p.carbon,1.33);
      g.cyl('z',0,y+R+9,-37,2.73,7.67,p.red,8);
    }
    if(g.tier){
      for(let i=0;i<36;i++){
        const a=TAU*i/36,k=r+5.71;
        g.box(k*Math.cos(a),y+k*Math.sin(a),z-22,.8,1.38,i%4===0?6.3:2.39,i%8===0?p.amber:p.ink,0,[0,0,a]);
      }
      g.ring(0,y,z+.78,r+1.34,.644,steel,31,5);
    }
  }else if(code===2){
    if([47,50,59,88].includes(id)){
      h.tunnel(g,0,y,z-83,r+1,4.95,57,m,26);
      g.box(0,y-r-7,z-85,22,11,48,p.blued,2);
      g.box(0,y+r+6,z-53,13,5.67,113,p.carbon,1.44);
      g.cyl('z',0,y+r+11,z-98,2.18,13,light,9);
      for(const k of sides)g.box(k*5,y+r+10,z-7,3.26,7,14,steel,.84);
    }else{
      const x=r+(small?4:6);
      g.cyl('z',x,y-9,z-20,small?6.31:9.52,40,dark,15);
      backStud(g,x,y-9,z+.42,small?4.31:6.78);
      g.label(0,y-r-6,z+1,18,5.2,26,p.ink);
    }
    if(g.tier){
      g.ring(0,y,z+.17,r*1.03,1.21,p.carbon,29,6);
      for(let i=0;i<20;i++){
        const a=i*TAU/20,k=r+3.68;
        g.box(k*Math.cos(a),y+k*Math.sin(a),z+.57,1.76,.63,.65,i===5?p.amber:p.gray,0,[0,0,a]);
      }
    }
  }else if(!small){
    for(const k of sides){
      const x=k*(r+6.46);
      if(id%3===0||id===43){
        g.plate([[z-44,y-r+2],[z-23,y+r-2],[z-8,y+r-5],[z-4,y-r+4]],3.51,m,1,x);
        stud(g,k,Math.abs(x)+2,y-7,z-17,3.54);
        g.label(x+k*1.92,y+3,z-17,15.18,5.6,24,p.ink,face(k));
      }else{
        g.tube([x,y+r*.42,z-17],[x,y-r,z-37],2.71,steel,9);
        g.cyl('x',x,y-r*.63,z-17,5.13,6.5,m,10);
      }
      g.box(k*8,y-r-9,z+3,12,7,7,p.rubber,1.38);
      g.box(k*8,y-r-9,z+6.72,6.74,1.1,.84,p.ink);
      if(k===1)g.box(k*8,y-r-9,z+6.74,1.1,4.9,.83,p.ink);
    }
    if(g.tier)g.label(0,y+r+4.86,z-12,20,6.22,20,p.amber,top);
  }else{
    for(const k of sides)backStud(g,k*10.66,y-r-4,z+5.21,1.33);
  }
}

export function railReceiver(g,b,id,s,h,m,end=86,w=22,style='flat'){
  const start=s.front,upper=s.railY-7,span=end-start,mid=(end+start)*.5;
  const full=s.proto===4||s.proto===2||id===48||id===51;
  const tone0=style==='cold'?frostMetal:style==='desert'?coyote:style==='blue'?phosphate:dark;
  g.plate([[start,upper-6],[start+9,upper],[end-13,upper],[end,upper-9],[end,-18],
    [end-13,-30],[48,-35],[32,-49],[-41,-49],[start+18,-42],[start,-23]],w*2,m,3.33);
  g.box(0,upper-1,mid,w*1.68,8.51,span-16,tone0,2.52);
  g.box(0,-17,mid,w*2+2,5.72,span-8,p.carbon,1.33);
  const magW=full?101:s.proto===1?59:82;
  g.plate([[s.mag-magW*.5,-24],[s.mag+magW*.5,-23],[s.mag+magW*.48,-67],
    [s.mag-magW*.43,-73],[s.mag-magW*.5,-48]],w*2+3.66,tone0,2.8);
  g.box(0,-65,s.mag,w*2+7,9.56,magW-2,p.edge,1.51,[.059,0,0]);
  h.upperRail(g,start+6,end-7,s.railY,22);
  const handSide=s.charge?.[0]>0?1:-1;
  if(s.charge)charging(g,b,Math.max(w,Math.abs(s.charge[0])-20),s.charge[1],s.charge[2]+12,s.throw+27,handSide,id%2===0);
  port(g,b,w,1,s.mag+16,full?86:67,1);
  const labelY=handSide>0?3:0;
  idPlate(g,s,id,w+.16,labelY,s.mag-3,h,full?78:64);
  controls(g,w+1,-32,11,m,h,!!s.burst);
  rear(g,w*2-2,upper-3,end,id,h,tone0);
  for(const k of sides){
    g.box((w+.43)*k,upper-7,mid,2.7,4.31,span-25,p.gray,.74);
    g.box((w+1)*k,-23,s.mag+21,5.62,9.2,25,p.blued,1.29);
    g.label((w+2.05)*k,-41,s.mag-7,full?47:35,8.1,full?8:s.proto===1?7:6,p.ink,face(k));
    g.label((w+2.06)*k,-54,s.mag-6,full?48:37,7.1,63,p.ink,face(k));
    g.label((w+1.92)*k,upper-7,23,41,4.56,14,p.ink,face(k));
    for(const z of [start+11,-41,end-18])stud(g,k,w+1,-12,z,3.37);
    if(g.tier){
      scuff(g,k*(w+1),upper-4,mid,span*.85,nickel);
      for(let i=0;i<4;i++)g.box((w+1.88)*k,-23,s.mag+14+i*4.22,2.62,7.38,1.48,p.machined,.4);
      for(let i=0;i<4;i++)g.box(k*(w+.53),2,end-12-i*4.66,1.66,12,1.97,p.edge,.49,[.28,0,0]);
    }
  }
}
const frostMetal=trim(0x636c72);

// Stocks are shaped rather than scaled whole guns. Plate corners retain their
// original bevel dimensions when the shoulder extension changes.
export function shoulder(g,h,m,start,end,style,depth=1){
  const mid=(end+start)/2,L=end-start,h0=-99*depth;
  if(style==='wire'||style==='rails'){
    const rails=style==='rails';
    g.box(0,-9,start,43,51,23,p.blued,3.32);
    g.cyl('y',-19,-9,start,8.3,54,p.carbon,12);
    for(const k of sides){
      g.tube([k*14,-3,start],[k*16,2,end-15],rails?6.21:5.13,steel,11);
      g.tube([k*13,-25,start],[k*15,rails?-38:h0+17,end-19],5.12,dark,10);
      if(rails){
        g.plate([[end-71,1],[end-57,11],[end-21,11],[end-11,-3],[end-13,h0+17],[end-42,h0+24],[end-62,-40]],9,m,2.7,k*16);
        g.tube([k*12,-33,end-76],[k*15,h0+23,end-35],4.6,p.blued,9);
        for(let i=0;i<6;i++)g.cyl('x',k*18,-23,start+21+i*10,2.3,2.6,p.slot,7);
      }
      stud(g,k,21,-22,start,3.62);
    }
    g.box(0,7,end-L*.32,40,15,L*.44,p.rubber,5.3);
    g.box(0,-42,end-19,36,111*depth,14,p.blued,4);
  }else if(style==='wood'||style==='sporter'){
    const timber=style==='wood';
    shell(g,[[start-8,-13,17,24,.57],[start+14,-12,21,26],[start+54,-19,18,25],
      [mid,-27,20,32],[end-69,-32,22,47],[end-24,-42,24,60*depth],[end-5,-43,24,61*depth,.73]],
      timber?p.walnut:m,.56,timber);
    if(!timber)g.plate([[mid-38,-1],[end-101,20],[end-26,12],[end-27,-9],[mid-39,-21]],51,p.rubber,4.39);
    g.box(0,-9,start+3,45,55,19,dark,3.43);
    for(const k of sides){
      stud(g,k,23,-36,end-43,4.24);
      stud(g,k,20,-21,start+35,3.02);
      if(g.tier&&timber)g.hose([[k*22,-28,end-94],[k*23,-25,end-62],[k*22,-20,end-29]],.81,tone(p.walnut,.43),6);
    }
  }else if(style==='triangle'||style==='paddle'){
    const paddle=style==='paddle';
    g.box(0,-8,start,45,53,24,p.carbon,3.53);
    g.cyl('y',19,-7,start+8,8.67,65,dark,11);
    g.plate([[start,11],[start+38,19],[end-23,18],[end-13,7],[end-24,-18],[start,-23]],42,m,3.22);
    g.plate([[start,-17],[start+17,-13],[end-35,h0+32],[end-29,h0+12],[end-52,h0+20],[start,-41]],30,m,3.25);
    g.plate([[end-64,4],[end-24,16],[end-9,9],[end-10,h0],[end-42,h0+2],[end-61,-48]],39,m,3.28);
    g.box(0,18,mid,46,10,L*.63,p.rubber,3.15);
    if(paddle)g.plate([[mid-21,-13],[mid+11,-11],[mid+36,-61],[mid+14,-65]],23,p.gray,2.01);
    for(const k of sides){
      stud(g,k,21,-39,end-36,5.27);
      stud(g,k,24,-8,start+12,4.1);
      g.label(k*21.47,-5,mid,39,7,12,p.ink,face(k));
    }
    sling(g,20,-9,end-39,-1,7.1);
  }else if(style==='fixed'||style==='scar'){
    const fold=style==='scar';
    g.plate([[start-13,12],[mid-20,14],[end-46,24],[end-12,9],[end-13,h0],
      [end-38,h0+2],[mid-14,-59],[start,-36]],47,m,4.43);
    if(fold){
      g.cyl('y',0,-9,start+8,25.5,64,p.carbon,14);
      g.box(0,-41,end-38,49,109,48,m,4.36);
      for(const k of sides){
        g.box(k*25,-32,end-45,5.13,79,22,dark,1.62);
        h.screw(g,k,28,-33,end-45,6.9);
        for(let j=0;j<6;j++)g.box(k*26,-49+j*9,end-66,2.9,3.38,13,p.carbon);
      }
    }
    g.box(0,18,mid+8,51,14,L*.61,p.rubber,4.12);
    g.box(0,22,mid+8,52,8,L*.49,fold?m:p.rib,3.57);
    for(const k of sides){
      g.plate([[start+28,-9],[end-66,-11],[end-78,-53],[mid-17,-37],[start+26,-27]],3,p.edge,1.23,k*24);
      g.box(k*26,-18,mid,2.21,9,L*.31,p.gray,.76);
      for(let j=0;j<5;j++)g.box(k*27.31,-18,mid-24+j*12,1.33,5.6,5.14,p.carbon);
      stud(g,k,24,-31,start+24,4.2);
    }
  }else{
    // Buffer tube and a sliding idler lever under the cheek pad.
    g.cyl('z',0,-5,start+66,16.4,143,p.carbon,15);
    g.cyl('z',0,-5,start+7,21,18,steel,14);
    for(let i=0;i<5;i++)g.cyl('z',0,-5,start+13+i*5,17.8,2.9,p.machined,14);
    const nose=mid-27;
    g.plate([[nose,8],[nose+24,18],[end-28,18],[end-11,1],[end-14,h0],
      [end-43,h0+5],[end-112,-39],[nose,-31]],42,m,3.76);
    g.plate([[nose+4,13],[nose+20,24],[end-28,26],[end-20,9],[nose+11,2]],48,p.rubber,3.86);
    g.box(0,-41,nose+37,24,13,71,p.blued,1.53,[.23,0,0]);
    g.cyl('x',0,-38,nose+29,5.92,41,nickel,11);
    for(const k of sides){
      g.plate([[nose+31,-9],[end-34,-9],[end-36,h0+26],[end-60,h0+40],[nose+32,-25]],2.8,p.edge,.63,k*21);
      g.box(k*23,-21,end-57,2.26,10,26,p.blued,1.04);
      stud(g,k,22,-22,nose+16,3.86);stud(g,k,23,-73,end-32,5.11);
    }
    sling(g,22,-37,end-34,-1,7.6);
  }
  seal(g,end-1,h0*.45,style==='wire'?39:46,119*depth,-.035);
}

// Opposed side shells with true through-slots. The inner barrel is visible
// through each aperture along both the gun's sides and the high-angle view.
export function forebody(g,s,h,m,style,count=6,w=25){
  const a=s.front,z=s.end,mid=.5*(a+z),length=a-z;
  const timber=style==='wood'||style==='darkwood',rib=style==='rib'||style==='round';
  const tube=style==='wrapped';
  g.cyl('z',0,0,mid,12.43,length+11,p.blued,16);
  g.cyl('z',0,17,mid,4.11,length-6,p.machined,9);
  if(timber){
    const wood=style==='darkwood'?p.walnut:p.lacquer;
    shell(g,[[z,-9,19,18,.59],[z+12,-11,w-2,22],[mid,-9,w+1,24],[a-27,-9,w,25],[a,-12,w-2,20,.63]],wood,.51,true);
    shell(g,[[z+12,17,18,12,.68],[z+27,17,19,15],[mid,18,20,16],[a-26,17,19,14],[a-16,16,17,11,.69]],wood,.65,true);
    for(const k of sides){
      for(let j=0;j<count;j++){
        const at=z+26+(j+.5)*(length-52)/count;
        g.box(k*20.34,10,at,3.43,7.62,(length-56)/count*.79,p.slot,1.13);
      }
      g.hose([[k*(w-2),-13,z+24],[k*(w+.36),-13,mid],[k*(w-1),-14,a-27]],1.07,tone(wood,.58),6);
    }
  }else if(rib||tube){
    shell(g,[[z,-2,18,20,.58],[z+8,-2,w-3,23],[mid,-2,w,27],[a-12,-2,w+2,30],[a,-2,w,26,.73]],tube?tan:m,rib?.77:.6);
    for(let i=0;i<count;i++){
      const u=i/(count-1),at=z+17+u*(length-34),r=w-1.4+u*4;
      if(tube)g.cyl('z',0,-2,at,r+1.56,11,p.rubber,19);
      else g.box(0,-3,at,r*2+3.42,r*2+3,6.74,style==='round'?dark:p.rib,3.1);
    }
    g.box(0,23,mid,24,8.5,length-15,p.carbon,2.16);
    for(const k of sides){
      const x=k*(w-.6);
      g.box(x,-4,mid,6.13,13,length-28,p.edge,1.36);
      g.box(x+2.87*k,-4,mid,1.83,6,length-42,p.gray,.8);
      if(tube&&g.tier)g.seam([[x,3,z+27],[x,2,mid],[x,2,a-27]],tan,.72,5.22);
    }
  }else{
    const rectangular=style==='quad',tri=style==='triangle';
    const hi=tri?23:25,lower=tri?-16:-22;
    g.box(0,hi,mid,w*1.73,10.7,length-4,m,2.43);
    g.box(0,lower,mid,w*1.69,11.82,length-3,phosphate,2.41);
    for(const k of sides){
      const holes=[];
      const step=(length-28)/count;
      for(let i=0;i<count;i++){
        const at=z+14+step*(.5+i);
        if(style==='vents')holes.push([at,6,step*.64,9.6],[at,-7,step*.49,7.8]);
        else if(style==='circles')holes.push([at,2,Math.min(18,step*.62),Math.min(17,step*.62)]);
        else holes.push([at,2,step*.77,tri?11:14]);
        if(tri){
          g.box(k*(w+1.23),4,at,3,29,5.7,p.blued,.91,[i%2?.51:-.51,0,0]);
        }else if(g.tier)g.box(k*(w+.19),-13,at,1.04,1.37,step*.6,p.machined);
      }
      ported(g,k,w-2,z+6,a-9,0,34,holes,m,4.23);
      g.box(k*(w-4.18),19.3,mid,9.36,12.73,length-14,phosphate,1.83,[0,0,k*.646]);
      g.box(k*(w-3.81),lower+2.44,mid,8.97,13.24,length-11,m,1.72,[0,0,-k*.645]);
      if(rectangular){
        g.box(k*(w+1),-2,mid,6.46,21,length-21,dark,1.46);
        for(let i=0;i<Math.floor((length-23)/10.35);i++)g.box(k*(w+4.66),-2,z+16+i*10.35,5.34,21,6.33,p.carbon);
      }
      stud(g,k,w+.4,-2,z+10,3.33);stud(g,k,w+.4,-3,a-11,3.77);
    }
    if(s.railY>=35)h.upperRail(g,z+8,a-9,33.41,22);
    else g.box(0,hi+7,mid,21.93,5.38,length-23,p.blued,1.43);
  }
  g.box(0,0,z+4,2*w-.8,51,11,p.carbon,4.56);
  g.box(0,0,a-6,2*w+4,58,13,p.blued,4.37);
}

export function barrel(g,s,type,r=12.3){
  const z=s.muzzle,a=s.end,len=a-z;
  g.cyl('z',0,0,(a+z)*.5,r,len,p.blued,17);
  if(type==='silent'||type==='wrapped'){
    suppressor(g,a+2,z,0,r+7.75,dark,type==='wrapped');return;
  }
  const compact=len<100;
  g.cyl('z',0,0,a-6,r+4.51,17,steel,15);
  if(!compact){
    g.cyl('z',0,0,a-20,r+2.54,11,p.carbon,17);
    for(let j=0;j<3;j++)g.cyl('z',0,0,a-27-j*4.1,r+1.24,2.04,p.machined,15);
  }
  if(type==='fork'){
    g.cyl('z',0,0,z+31,r+2.35,38,p.carbon,17);
    for(let j=0;j<4;j++){
      const a=TAU*j/4+.25;
      g.box((r-.61)*Math.cos(a),(r-.61)*Math.sin(a),z+15,6.35,14,30,p.blued,1.13,[0,0,a]);
    }
    front(g,z,0,r*.73,r*.41,p.carbon);
  }else if(type==='cone'){
    g.cyl('z',0,0,z+19,r+8,35,steel,22,r+2);
    mouth(g,z,r+8,r*.627);
  }else if(type==='plain'){
    g.cyl('z',0,0,z+21,r+.64,36,dark,18);
    mouth(g,z,r+1,r*.496);
  }else if(type==='ribbed'){
    g.cyl('z',0,0,z+24,r+3.89,46,p.carbon,18);
    flute(g,0,0,z+24,r+3.91,32,12,p.machined);
    mouth(g,z,r+4,r*.517);
  }else brake(g,z,r+3.18,Math.min(63,len-23),type==='brake'?1:type==='ports'?2:0);
}

export function stampedMag(g,s,h,m,type='box'){
  const z=s.mag;
  if(type==='curve'||type==='banana'){
    const long=type==='banana';
    const dz=long?53:30,half=long?34:28,low=long?-208:-188;
    g.plate([[z-half,-32],[z+half,-32],[z+half,-76],[z+half-6,-117],
      [z+half-21,-155],[z+half-dz,low],[z-half-dz,low+21],[z-half-23,-131],[z-half,-82]],36,m,2.66);
    for(const k of sides)for(let i=-1;i<=1;i++){
      const x=18.26*k,d=z+i*15.17;
      g.hose([[x,-74,d],[x,-107,d-7],[x,-136,d-17],[x,low+26,d-dz+10]],2.94,p.edge,7);
    }
    g.box(0,low+8,z-dz,41,12,half*2+7,p.carbon,2.06,[.304,0,0]);
  }else if(type==='drum'){
    const x=s.magX??-19,y=s.magY??-125;
    g.box(0,-66,z,39,64,72,p.carbon,3.23);
    g.cyl('z',x*.56,y,z,73,74,p.blued,30);
    g.cyl('z',x*.56,y,z,75,44,m,27);
    for(const k of sides){
      g.cyl('z',x*.56,y,z+36*k,73,7,p.carbon,28);
      g.cyl('z',x*.56,y,z+40*k,64,4.11,m,24);
      g.ring(x*.56,y,z+43*k,57,2.6,steel,23,5);
      g.cyl('z',x*.56,y,z+44*k,21,7,p.blued,15);
      g.cyl('z',x*.56,y,z+49*k,9,3.61,nickel,10);
      for(let j=0;j<12;j++){
        const a=TAU*j/12;
        g.box(x*.56+37*Math.cos(a),y+37*Math.sin(a),z+43*k,29,6.1,2.62,p.gray,.81,[0,0,a]);
      }
    }
    for(let i=0;i<18;i++){
      const a=TAU*i/18;
      g.box(x*.56+74*Math.cos(a),y+74*Math.sin(a),z,4.12,10,53,p.rubber,1.6,[0,0,a]);
    }
  }else{
    const slim=type==='slim',heavy=type==='heavy',stock=type==='steel';
    feedBox(g,z,heavy?88:slim?46:67,heavy?148:slim?201:177,slim?33:heavy?39:36,
      heavy?-5:slim?8:-17,stock?p.blued:m,!heavy&&!stock);
  }
}
