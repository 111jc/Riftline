import * as T from 'three';

// Shared shoulder station for the watch, terminal, sleeve and anatomical arm.
const armAxis=(x,y)=>(Math.abs(x)-193)*.615661475-(y-1461)*.788010754;
const offset=(x,y)=>(Math.abs(x)-193)*.788010754+(y-1461)*.615661475;
const cuts={OP03:335,OP04:464,OP10:174,OP11:335};
const sCurve=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
function bend(side){
  const suffix=side>0?'.L':'.R';
  return (x,y)=>{
    const t=armAxis(x,y),fore=sCurve(219,363,t),wrist=sCurve(380,505,t);
    return {['UpperArm'+suffix]:1-fore,['Forearm'+suffix]:fore-wrist,['SleeveTwist'+suffix]:wrist};
  };
}
export function shorten(k,name,g){
  const cut=cuts[k.id];if(!cut)return;
  const short=k.id==='OP10',rolled=k.colors.sleeve==='rolled';
  const p=g.attributes.position,index=g.index.array,out=[],reject=new Uint8Array(p.count);
  const cutoff=name==='Sleeves'&&short?65:cut-15;
  const reach=short?105:rolled?58:37;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000;
    const t=armAxis(x,y),s=offset(x,y);
    if(Math.abs(x)<177||s< -118)continue;
    if(t>cutoff)reject[i]=1;
    const w=sCurve(cut-reach,cut-(short?38:8),t);
    if(!w)continue;
    const sign=x<0?-1:1;
    const sx=short?-4:rolled?14:13,cz=short?-1:rolled?0:-5;
    const rx=short?55:rolled?49:40,rz=short?58:rolled?56:46;
    const a=Math.atan2(s-sx,z-cz);
    const s2=s+(sx+rx*Math.sin(a)-s)*w,z2=z+(cz+rz*Math.cos(a)-z)*w;
    p.setXYZ(i,sign*(193+.615661475*t+.788010754*s2)*.001,(1461-.788010754*t+.615661475*s2)*.001,z2*.001);
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    if(reject[a]+reject[b]+reject[c]<2)out.push(a,b,c);
  }
  g.setIndex(out);
}
function loft(k,side,bone,color,rows,opt,shape){
  const g=new T.BufferGeometry(),vertices=[],colors=[],faces=[];
  const n=k.detail===2?28:k.detail===1?16:9;
  for(let j=0;j<rows.length;j++){
    const [t,rs,rz,ds=0,dz=0,luma=1]=rows[j];
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n;
      let h=t,r=ds+rs*Math.sin(a),z=dz+rz*Math.cos(a),light=luma;
      if(shape)[h,r,z,light]=shape(h,r,z,a,luma);
      vertices.push(side*(193+.615661475*h+.788010754*r),1461-.788010754*h+.615661475*r,z);
      colors.push(light,light,light);
      if(!j)continue;
      const b=(j-1)*n+i,c=(j-1)*n+(i+1)%n;
      if(side<0)faces.push(b,c,c+n,b,c+n,b+n);else faces.push(b,c+n,c,b,b+n,c+n);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(faces);g.computeVertexNormals();
  k.geo(bone,color,g,opt);
}
export function addSleeves(k){
  const t=cuts[k.id];if(!t)return;
  const short=k.id==='OP10',rolled=k.colors.sleeve==='rolled';
  for(const side of [-1,1]){
    const bind=bend(side),suffix=side>0?'.L':'.R';
    const cuff=short?[
      [t-61,49,52,-4,-1,.52],[t-45,53,57,-4,-1,.63],[t-41,54,58,-4,-1,.76],[t-31,56,60,-4,-1,.96],[t-20,56,60,-4,-1,1],
      [t-7,56,60,-4,-1,.94],[t-3,57,61,-4,-1,1.08],[t,56,60,-4,-1,.98],[t+1,51,52,-2,0,.64],[t-5,36,41,1,0,.44]
    ]:rolled?[
      [t-64,49,56,15,0,.61],[t-57,59,69,16,0,.95],[t-47,64,72,16,0,1.1],
      [t-39,65,72,16,0,.96],[t-33,60,68,16,0,.63],[t-30,58,66,16,0,.54],
      [t-29,63,70,16,0,.9],[t-25,65,72,16,0,1.14],[t-13,64,70,16,0,.96],
      [t-4,63,69,16,0,.92],[t,60,65,15,0,1.12],[t+3,51,57,11,0,.67],
      [t+2,43,48,8,0,.49],[t-12,39,42,7,0,.41]
    ]:[
      [t-37,40,48,13,-5,.59],[t-30,52,60,13,-5,1],[t-27,51,59,13,-5,.65],
      [t-23,50,58,13,-5,.93],[t-6,48,53,11,-4,1.04],[t,46,51,9,-3,.95],[t+3,34,38,3,-1,.53],[t-6,30,33,3,0,.39]
    ];
    loft(k,side,bind,k.colors.Sleeves,cuff,{mat:'fabric',name:'Cuff'+suffix,double:true},
      (h,r,z,a,l)=>[h+(rolled?4:1.2)*Math.sin(a*3+side),r+1.2*Math.cos(5*a),z+.95*Math.sin(6*a),l]);
    const rows=[];
    if(short)rows.push([137,48,51,1,0,.46],[166,46,49,1,1,.65],[182,45,49,1,1,.92],
      [207,42,45,1,4],[233,41,45,1,4],[249,39.5,44,1.5,3.5],[263,38,42,2,2],
      [274,37,41,3,1],[284,36.3,40.6,3.2,.2],[291,36,40.4,3.2,-.5],
      [298,36.4,40.3,3,-1],[305,37,41,3,-1.5],[316,38,42,3,-1.5]);
    if(rolled)rows.push([299,40,45,6,-2,.45],[318,42,47,6,-2,.66]);
    if(short||rolled){
      const a=k.female?.9:1;
      rows.push([333,43*a,47*a,4,-1,short?1:.73],[351,44*a,48*a,4,-1,.99],
        [370,44*a,48*a,4,0],[395,42*a,46*a,3,1],[424,38*a,43*a,2,2],[448,35*a,40*a,1,1]);
    }else rows.push([423,35,39,5,1,.52],[446,34,38,4,1,.73]);
    const a=k.female?.92:1;
    rows.push([467,33*a,39*a,1,1,short||rolled?1:.83],[486,31*a,37*a,0,1],
      [496,30*a,36*a,0,1,.86],[509,29*a,34*a,0,1,.61],[529,27*a,33*a,0,0,.45]);
    loft(k,side,bind,k.colors.skin,rows,{mat:'skin',name:'Arm'+suffix},(h,r,z,theta,l)=>{
      const relief=Math.sin(theta*3+h*.009)*1.12+.58*Math.sin(theta*6-h*.012);
      const elbow=Math.exp(-(((h-288)/23)**2)),pit=Math.max(0,Math.cos(theta));
      const cast=1-.131*elbow*pit-.07*Math.exp(-(((h-480)/31)**2));
      return [h,r+relief,z+.85*relief-elbow*(2.4+1.8*pit),l*cast*(.89+.065*Math.sin(theta)+.038*Math.cos(theta*6-h*.022))];
    });
  }
}
