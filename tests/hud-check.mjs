import assert from 'node:assert/strict';
import * as T from 'three';
import {modes,tunedGun} from '../src/data.js';
import {defaultRoom} from '../src/room.js';
// No browser, display, focus, keyboard or pointer events are involved.
let names=[],maps=0,paths=0;
globalThis.Path2D=class{constructor(path){assert.ok(path.length);paths++}};
globalThis.devicePixelRatio=1;
const validate=(...values)=>{
 for(const n of values)if(typeof n==='number')assert.ok(Number.isFinite(n),'nonfinite HUD coordinate');
};
class CanvasMock{
 constructor(){
  const stack=[];
  const color={addColorStop:validate};
  const g={
   globalAlpha:1,
   save(){stack.push(this.globalAlpha)},
   restore(){assert.ok(stack.length);this.globalAlpha=stack.pop()},
   get depth(){return stack.length},
   createLinearGradient(...v){validate(...v);return color},
   createRadialGradient(...v){validate(...v);return color},
   measureText(v){return {width:9.4*String(v).length}},
   drawImage(){maps++},
   fillText(s,...v){assert.doesNotMatch(String(s),/NaN|undefined|Infinity/);validate(...v);names.push(String(s))},
   strokeText(s,...v){validate(...v)}
  };
  for(const k of ['setTransform','translate','rotate','scale','clearRect','fillRect','strokeRect','beginPath','closePath','rect',
   'roundRect','stroke','moveTo','lineTo','fill','arc','clip'])g[k]=validate;
  this.ctx=g;
 }
 getContext(){return this.ctx}
}
globalThis.document={createElement:()=>new CanvasMock()};
globalThis.innerWidth=1280;globalThis.innerHeight=720;
const {HUD}=await import('../src/hud.js');
const h=new HUD(new CanvasMock());
const obj=(id,x=1,z=-20)=>({id,pos:new T.Vector3(x,0,z),alive:true});
const foe={...obj(0),hp:100,maxHp:100,variant:2,spot:5,feedbackUntil:12};
let hits=0,bars=0,feed=0;
const g={
 field:{name:'矿区',bound:72,boxes:[{dead:false,y0:0,y1:2,x0:-2,x1:4,z0:-7,z1:-5}],revision:0},
 profile:{hints:1,showFps:1,fov:72,driveMode:1},
 screen:{fps:60,quality:1,width:1280,height:720,grade:{name:'均衡'}},rules:{...defaultRoom},
 supplies:[obj(0)],sites:[obj(0),obj(1,10),obj(2,15)],fleet:{cars:[]},exit:obj(2),map:0,
 echo:{charge:1,ttl:0},smoke:{fields:[],blocks:()=>false},
 director:{allies:[],units:[foe],cap:40,points:[16,19],zone:1,zoneTeam:1,zoneIn:28,alive:1,wave:4,health:86},
 mode:0,time:8,duration:720,yaw:0,camera:new T.PerspectiveCamera(72,16/9,.038,400),pos:new T.Vector3(0,0,57),
 action:null,feed:[],intro:0,msgTime:0,state:{speed:0},stats:{kills:12,heads:5,intel:0,deaths:2,hits:9,shots:20,loot:7},
 gun:tunedGun(0),index:0,slot:0,ammo:{ammo:30,stock:150,auto:true},hp:100,maxHp:100,armor:62,maxArmor:75,prone:0,
 grenades:3,charges:2,droneCD:0,meds:2,smokes:2,ads:0,heal:0,reload:0,recoil:0,hurtTime:0,bloom:0,lean:0,shake:0,
 impacts:{lastHit:0,comboTime:0,draw:()=>hits++,drawBar:()=>bars++,drawFeed:()=>feed++},
 melee:{active:false},mobility:{climbing:false,canClimb:false,kind:''}
};
function draw(){
 names=[];maps=0;
 h.draw(g);
 assert.equal(h.c.depth,0,'balanced canvas state');
 assert.equal(h.c.globalAlpha,1);
 return names.join(' ');
}
assert.ok(paths>10);
for(const [w,height] of [[1280,720],[1366,768],[1600,900],[1920,1080],[3440,1440],[3840,2160]]){
 globalThis.innerWidth=w;globalThis.innerHeight=height;
 h.resize();
 g.camera.aspect=w/height;g.camera.updateProjectionMatrix();g.camera.updateMatrixWorld();
 assert.ok(h.canvas.width<=2304&&h.canvas.height<=1536);
 for(let i=0;i<modes.length;i++){
   g.mode=i;g.squad=i===4||i===8;g.duration=modes[i].secs;
   g.director.horde=i===5?{pending:13,upgrades:[2,1,0],picked:false,active:true,next:g.time+7}:null;
   g.op=i===6||i===7?{instruction:()=>i===6?'调查记录':'防守 A 区',voice:3.2,story:{call:'凌川'},line:'收到。',armed:0,target:0,defuse:1.2}:null;
   const labels=draw();assert.equal(maps,1);
   if(i===3)assert.match(labels,/训练武器库/);
   if(i===5){g.director.horde.active=false;assert.match(draw(),/波次补给/)}
   if(i===7)assert.match(labels,/拆除装置/);
   g.mapOpen=true;assert.match(draw(),/收起地图/);g.mapOpen=false;
   g.scoreboard=true;const live=draw();assert.match(live,/实时战况.*松开 Tab 收起.*击杀.*阵亡.*命中率.*生命.*护甲/);assert.match(live,g.squad?/蓝队.*红队.*作战中/:/本局规则/);g.scoreboard=false;
 }
}
g.squad=false;g.mode=3;g.duration=0;g.time=79.3;
g.maxHp=200;g.hp=123;g.maxArmor=0;g.armor=0;
Object.assign(g.rules,{radar:false,armor:0,health:200,time:-1,supplies:0});
let value=draw();assert.match(value,/123/);assert.match(value,/∞/);assert.equal(maps,0);
assert.match(value,/01:19/);assert.doesNotMatch(value,/^.*NaN/);
g.scoreboard=true;value=draw();assert.match(value,/不限时/);assert.match(value,/无限/);g.scoreboard=false;
g.rules.radar=true;g.gun=tunedGun(0,0,[0,0,0,0,3]);g.scopeFov=24;g.ads=1;g.breath=.8;
value=draw();assert.match(value,/变倍/);assert.match(value,/屏息/);assert.equal(maps,0);
g.time+=3;assert.doesNotMatch(draw(),/变倍/);
g.lowZoom=true;g.scopeFov=42;assert.match(draw(),/变倍/);
g.ads=0;g.melee={active:true,id:3,progress:0,spec:{name:'蝴蝶刀'}};
value=draw();assert.match(value,/蝴蝶刀/);assert.match(value,/轻击/);assert.doesNotMatch(value,/AR-31/);
g.melee={active:true,id:0,progress:.3,busy:true,heavy:true,spec:{name:'徒手格斗'}};
assert.match(draw(),/重击/);
g.melee.active=false;g.mobility.canClimb=true;g.mobility.kind='vault';assert.match(draw(),/翻越/);
g.mobility.kind='mantle';assert.match(draw(),/攀上/);
g.prone=1;assert.match(draw(),/起身/);g.prone=0;
g.action={text:'驾驶车辆'};assert.match(draw(),/驾驶车辆/);
g.feed=[{ttl:1}];draw();assert.equal(feed,1);
assert.ok(hits>0&&bars>0);
g.respawn=.43;assert.match(draw(),/即将复活/);
console.log('Nine modes, six screen sizes, hit hooks, optics, camera states, room rules, melee and navigation prompts passed.');
