import {CanvasTexture,Texture,SRGBColorSpace,MeshStandardMaterial,DoubleSide} from 'three';
import {randomSequence} from './field-mesh.js';

// A single, seeded skyline atlas avoids hundreds of individual window draws.
export function citySurfaces(ctx){
 const s=ctx.surfaces,rng=randomSequence(12331);
 const cv=typeof document==='undefined'?null:document.createElement('canvas');
 const t=cv?new CanvasTexture(cv):new Texture();
 if(cv)cv.width=cv.height=2048;
 const c=cv?.getContext('2d'),rect=s.atlas.rects;
 function region(id,x,y,w,h,draw){
  rect[id]=[(x+1)/2048,1-(y+h-1)/2048,(x+w-1)/2048,1-(y+1)/2048];
  if(!c)return;
  c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();draw(w,h);c.restore()
 }
 const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 for(let i=0;i<4;i++)region('skyline'+i,512*i,0,512,1024,(w,h)=>{
  const skin=['#26647c','#3c5865','#90897d','#547984'][i];
  const strut=['#adc4c6','#e1d6bd','#dacdb8','#42545c'][i];
  const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,['#96c6e2','#abc0cc','#bfae96','#6a9bb5'][i]);sky.addColorStop(.55,skin);sky.addColorStop(1,'#173344');fill(0,0,w,h,sky);
  for(let j=0;j<48;j++)fill(rng()*w,420+rng()*340,10+rng()*77,700,'#10262e15');
  for(let j=0;j<16;j++){
   let y=j*64;
   fill(0,y,w,4,'#122334');fill(0,y+3,w,[6,11,19,4][i],strut);
   fill(0,y+14,w,5,'#0a141929');
   for(let k=0;k<8;k++){
    const x=k*64;fill(x,y,63,64,rng()<.4?'#effaff16':'#01213219');
    if(rng()<.2){
     fill(x,y+14,64,21+rng()*28,'#d4d2c458');
     for(let r=0;r<6;r++)fill(x,y+15+r*3,64,1,'#1c212330');
    }else if(rng()<.35)fill(x+16,y+27,36,1.3,rng()<.27?'#fff3bd':'#e0dabb66');
    fill(x,y,3,64,'#102430');fill(x+2,y,i===2?10:1.5,64,strut);
    if(i===0||i===3)fill(x+31,y,2,64,'#223b4ba0');
    if(i===1&&k%2===0)fill(x,y,8,64,strut);
   }
  }
 });
 const words=[
  ['中环站','MERIDIAN     /     LINE  07','#006a79','#58ecd8'],
  ['见 山 书 店','HILLSIDE    BOOKS','#203548','#ffd994'],
  ['南 岸 咖 啡','SOUTH  BANK   •   CAFE','#863927','#ffd498'],
  ['十四号便利店','OPEN   24   /   7','#165a44','#b7eb76'],
  ['云 上 影 城','SKYLINE    CINEMA','#202133','#fa8c50'],
  ['中央大道','CENTRAL   AVE     →','#084c81','#9bc1de'],
  ['市民广场','PLAZA   •   EXIT  2','#145372','#ffe05a'],
  ['临时改道','ROAD   WORKS     ↗','#af411a','#f6c04a']
 ];
 words.forEach(([label,sub,col,trim],i)=>region('meridian'+i,(i%4)*512,1024+Math.floor(i/4)*152,512,152,(w,h)=>{
  fill(0,0,w,h,col);fill(0,0,12,h,trim);fill(0,h-6,w,6,trim);
  c.fillStyle='#f4f0dc';c.textAlign='center';c.font='900 72px Microsoft YaHei,sans-serif';c.fillText(label,264,85,464);
  c.font='bold 26px Arial';c.fillText(sub,261,129,468);
 }));
 for(let i=0;i<2;i++)region('crown'+i,640*i,1328,640,720,()=>{
  for(let j=0;j<102;j++){
   const a=rng()*Math.PI*2,r=.79*Math.sqrt(rng()),x=320+Math.cos(a)*r*312,y=365+Math.sin(a)*r*336;
   const cluster=rng()*17;
   c.beginPath();c.moveTo(314,696);c.quadraticCurveTo(286+65*rng(),501,x,y);
   c.strokeStyle='#372a1ab9';c.lineWidth=1.7+rng()*2;c.stroke();
   for(let k=0;k<62;k++){
    let u=x+(rng()-.5)*143,v=y+(rng()-.5)*125;
    const light=13+cluster+(1-v/720)*24+rng()*14+(y-v)*.086;
    c.fillStyle='hsl('+(i?24+rng()*22:71+rng()*29)+','+(i?64:33+rng()*28)+'%,'+light+'%)';
    c.beginPath();c.ellipse(u,v,4+rng()*9,2+rng()*4.1,rng()*3,0,Math.PI*2);c.fill()
   }
  }
 });
 region('advert',1280,1328,768,720,(w,h)=>{
  fill(0,0,w,h,'#133344');
  const gradient=c.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#057890');gradient.addColorStop(1,'#fdd59c');
  fill(0,0,w,h,gradient);c.fillStyle='#ffebc0';c.beginPath();c.arc(573,340,184,0,2*Math.PI);c.fill();
  for(let i=0;i<4;i++){
   c.fillStyle=['#b7bda1','#78a399','#276371','#14304a'][i];
   c.beginPath();c.moveTo(0,h);
   for(let x=0;x<=w;x+=4)c.lineTo(x,419+i*70+Math.cos(x*.009+i)*62+Math.sin(x*.029+i*12)*21);
   c.lineTo(w,h);c.fill();
  }
  c.fillStyle='#fff8da';c.font='900 93px Microsoft YaHei';c.fillText('见山映画',43,127);
  c.font='bold 28px Arial';c.fillText('MERIDIAN    /    FILM FESTIVAL    07',48,183);
  c.font='bold 33px Microsoft YaHei';c.fillText('中央广场　露天展映',47,661);
 });
 t.colorSpace=SRGBColorSpace;t.needsUpdate=true;t.anisotropy=4;s.zoneTextures.add(t);
 s.materials.urbanAd=new MeshStandardMaterial({map:t,vertexColors:true,roughness:.64,metalness:.09,alphaTest:.41,side:DoubleSide});
 s.materials.urbanFacade=new MeshStandardMaterial({map:t,vertexColors:true,metalness:.38,roughness:.29,envMapIntensity:1.35});
}

