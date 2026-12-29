// New equipment uses the same single dynamic line buffer as the original six.
// Only explicit edge cues use clip-space coordinates. World-space marks keep
// depth testing and are removed by the sensor as soon as sight is obstructed.
const TAU=Math.PI*2;
const glyphs=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f];
const segments=[
  [0,2,1,2],[1,2,1,1],[1,1,1,0],[1,0,0,0],[0,0,0,1],[0,1,0,2],[0,1,1,1]
];
const tread=[
  [-.045,.134],[.045,.134],[.051,.069],[.035,.027],[.047,-.026],
  [.063,-.076],[.054,-.122],[.021,-.146],[-.025,-.143],[-.055,-.12],
  [-.061,-.062],[-.052,-.012],[-.035,.025],[-.05,.069],[-.045,.134]
];
function reading(L,c,cos,sin){
  const p=c.pos,s=Math.min(.12,Math.max(.054,c.distance*.0026));
  const value=Math.round(c.distance);
  for(let d=0;d<2;d++){
    const mask=glyphs[d?value%10:Math.floor(value/10)];
    const offset=(1.8+1.55*d)*s;
    for(let j=0;j<7;j++)if(mask&(1<<j)){
      const [x,y,u,v]=segments[j],a=offset+s*x,b=offset+s*u;
      L.line(p.x+a*cos,p.y+.47+s*y,p.z-a*sin,p.x+b*cos,p.y+.47+s*v,p.z-b*sin,.89);
    }
  }
  for(let j=0;j<3;j++){
    const a=(4.9+j*.73)*s,b=a+.73*s;
    L.line(p.x+a*cos,p.y+.47,p.z-a*sin,p.x+a*cos,p.y+.47+s,p.z-a*sin,.68);
    if(j<2)L.line(p.x+a*cos,p.y+.47+s,p.z-a*sin,p.x+b*cos,p.y+.47+s,p.z-b*sin,.68);
  }
}
function arc(L,x,y,r,start,end,opacity){
  for(let i=0;i<8;i++){
    const a=start+(end-start)*i/8,b=start+(end-start)*(i+1)/8;
    L.line(x+r*Math.sin(a)*.58,y+r*Math.cos(a),0,x+r*Math.sin(b)*.58,y+r*Math.cos(b),0,opacity);
  }
}
export function equipmentSignal(skill,L,t){
  const g=skill.g,id=skill.id,phase=t%1;
  if(id===6){
    // Magazine pull indicators close during the accelerated reload.
    const progress=g.reload&&g.gun?.reload?Math.min(1,g.reload/g.gun.reload):1;
    for(const sign of [-1,1])for(let n=0;n<4;n++){
      const x=sign*(.81+n*.028),y=-.58+.038*n,w=skill.shots?.47:.13;
      L.line(x,y,0,x+sign*.021,y+.018,0,w+skill.flash);
      L.line(x+sign*.021,y+.018,0,x,y+.036,0,w+skill.flash);
      L.line(x,y+.05,0,x,y+.05+.15*(1-progress),0,w+.2);
    }
  }else if(id===7||id===9){
    const cos=Math.cos(g.yaw),sin=Math.sin(g.yaw);
    for(const c of skill.contacts){
      const p=c.pos,h=.42,r=id===7?.34:.18;
      for(const sign of [-1,1])for(const dir of [-1,1]){
        const x=p.x+cos*r*sign,y=p.y+dir*h,z=p.z-sin*r*sign;
        L.line(x,y,z,x-.11*cos*sign,y,z+.11*sin*sign,.89);
        L.line(x,y,z,x,y-.13*dir,z,.89);
      }
      if(id===9)reading(L,c,cos,sin);
      else{
        const y=p.y+(.5-phase)*.67;
        L.line(p.x-r*cos,y,p.z+r*sin,p.x+r*cos,y,p.z-r*sin,.48);
      }
    }
  }else if(id===8){
    for(let i=0;i<6;i++){
      const sign=i<3?-1:1,y=(i%3-1)*.19,x=.927*sign;
      const glow=skill.flash*Math.max(0,1+sign*skill.azimuth);
      const strength=(skill.shots>i?.36:.075)+glow;
      for(let j=0;j<3;j++){
        const offset=j*.012;
        L.line(x,y+.069-offset,0,x-.046*sign,y+.019-offset,0,strength);
        L.line(x-.046*sign,y+.019-offset,0,x-.046*sign,y-.055-offset,0,strength);
        L.line(x-.046*sign,y-.055-offset,0,x,y-.006-offset,0,strength);
      }
    }
  }else if(id===10){
    const amount=Math.max(0,Math.min(1,g.breath??1));
    for(const sign of [-1,1]){
      for(let j=0;j<9;j++){
        const x=sign*.888,y=-.36+j*.042;
        L.line(x,y,0,x-sign*(.011+.011*Math.sin(t*2.1-j*.5)),y+.005,0,j<amount*9?.47:.12);
      }
      if(skill.move>1)arc(L,sign*.88,-.49,.053,-Math.PI,Math.PI,.45);
    }
  }else if(id===11){
    for(const c of skill.contacts){
      const p=c.pos,y=c.ground;
      for(let i=0;i<4;i++){
        const a=i*TAU/4;
        L.circle(p.x,y,p.z,.31+.032*phase,.75*c.life,6,a,1.21);
      }
      const cs=Math.cos(c.heading),sn=Math.sin(c.heading);
      for(const sign of [-1,1]){
        const x=p.x+sign*(cs*.1+sn*.078),z=p.z+sign*(cs*.078-sn*.1);
        const step=(a,b,d,e)=>L.line(x+a*cs+b*sn,y,z+b*cs-a*sn,x+d*cs+e*sn,y,z+e*cs-d*sn,.88*c.life);
        for(let j=1;j<tread.length;j++)step(...tread[j-1],...tread[j]);
        for(const offset of [-.105,-.069,-.033,.065,.1])step(-.04,offset,.04,offset);
      }
    }
  }else if(id===12){
    for(const sign of [-1,1])for(let i=0;i<5;i++){
      const a=(phase+i*.2)%1,x=sign*(.87+.043*Math.sin(5*i)),y=-.48+.63*a;
      const power=1.8*a*(1-a);
      L.line(x-.015,y,0,x+.015,y,0,power);L.line(x,y-.027,0,x,y+.027,0,power);
    }
  }else if(id===13){
    const p=skill.origin;
    for(let i=0;i<4;i++){
      const progress=(phase+i*.25)%1;
      L.circle(p.x,p.y-.11,p.z,.11+progress*1.62,.57*(1-progress),27);
    }
    for(let j=-4;j<=4;j++){
      const offset=j*.031,height=.17*(.59+.41*Math.cos(j+t*24))*(1-Math.abs(j)/6);
      const x=p.x+Math.cos(g.yaw)*offset,z=p.z-Math.sin(g.yaw)*offset;
      L.line(x,p.y+.2-height*.5,z,x,p.y+.2+height,z,.92);
    }
  }else if(id===14){
    const c=skill.contacts[0],strength=.24+.71*skill.flash;
    for(const sign of [-1,1])for(let j=0;j<6;j++){
      const a=sign*(1.31+j*.296);
      arc(L,0,0,.83,a,a+sign*.219,j<6*skill.pool/skill.spec.pool?strength:.064);
    }
    if(c){
      const a=c.bearing;
      for(let j=0;j<3;j++)arc(L,0,0,.73+j*.022,a-.14,a+.14,.69+.29*Math.sin(t*15));
      for(const sign of [-1,1]){
        L.line(.418*Math.sin(a),.72*Math.cos(a),0,.386*Math.sin(a+sign*.054),.666*Math.cos(a+sign*.054),0,.94);
      }
    }
  }
}
