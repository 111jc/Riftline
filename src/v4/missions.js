import {V4_LIST,getV4} from './catalog.js';

// Key progress by outfit, not by character. The prototype and mission
// versions can share a face without sharing a claim or a combat advantage.
const orders={
  M01:    ['抢占先机','疾行超载期间，累计在地面冲刺 60 米。','sprint',60,'米'],
  OP02:   ['山口救援','用急救信标为自己或队友恢复 75 点生命。','heal',75,'点'],
  V4OP05: ['正面防线','用定向护盾挡下 100 点正面伤害。','block',100,'点'],
  OP04:   ['切断火网','用电弧震慑打断敌人 5 人次。','shock',5,'人次'],
  OP03:   ['穿过沙幕','使用烟幕封锁后步行进入烟区 2 次，每次布设只计一次。','smoke',2,'次'],
  OP08:   ['交叉火力','让哨戒机蜂有效击中敌人 12 次。','sentry',12,'次'],
  V4OP01: ['接续火力','借助弹挂快取完成 3 次加速换弹。','reload',3,'次'],
  OP01:   ['街口辨识','用双筒辨识标记视野内的敌人 5 人次。','identify',5,'人次'],
  OP05:   ['掩护推进','靠分层护板减免 70 点伤害。','block',70,'点'],
  OP06:   ['雪线测距','静止瞄准，用远镜校准对敌测距 3 人次。','range',3,'人次'],
  OP07:   ['低姿渗透','开启闭路供氧后累计蹲行 30 米。滑铲和匍匐不计。','crouch',30,'米'],
  OP09:   ['追索足迹','用丛林猎踪捕捉移动敌人的足迹 4 人次。','track',4,'人次'],
  OP10:   ['紧急止血','用战地止血恢复 60 点生命。','heal',60,'点'],
  OP11:   ['暗巷诱敌','用伪声诱饵引开或干扰敌人 4 人次。','decoy',4,'人次'],
  OP12:   ['守住侧翼','靠环视告警减免 55 点侧后方伤害。','block',55,'点']
};
export const operatorMissions=Object.freeze(V4_LIST.map(({id:key,index:id})=>{
  const [name,desc,event,goal,unit]=orders[key];
  return Object.freeze({id,key,name,desc,event,goal,unit,reward:60});
}));
export const missionFor=(actor=0)=>operatorMissions[getV4(actor).index];
const discrete=spec=>spec.unit==='次'||spec.unit==='人次';
const valid=(spec,n)=>Number.isFinite(n)&&n>=0&&n<=spec.goal&&(!discrete(spec)||Number.isInteger(n));
export function bankedDuty(p,spec=missionFor(p.actor)){
  const value=p.duties?.[spec.key];
  return valid(spec,value)?value:0;
}
export function normalizeDuties(duties){
  return Object.fromEntries(operatorMissions.map(spec=>[spec.key,bankedDuty({duties},spec)]));
}
export function dutyText(spec,value){
  return Math.floor(value+1e-8)+' / '+spec.goal+' '+spec.unit;
}

// Parallel to campaign objectives. Changes stay in the match checkpoint
// until a real result, so abandoning, inspecting and replaying the same
// save cannot bank the same contribution twice. Reaching the cap is also
// the permanent claim marker. No second button or currency write is needed.
export class OperatorDuty{
  constructor(g){
    this.g=g;
    const p=g.profile;
    this.spec=missionFor(p.actor);
    this.run=p.runs;
    this.start=this.value=bankedDuty(p,this.spec);
    this.enabled=!g.remote&&g.trial==null&&Number.isInteger(g.mode)&&g.mode>=0&&g.mode<=8&&g.mode!==3;
    this.movement=['sprint','crouch','smoke'].includes(this.spec.event);
    this.settled=false;
    this.pendingSmoke=false;
    this.x=g.pos.x;this.z=g.pos.z;
  }
  get complete(){return this.value>=this.spec.goal}
  get active(){
    const {g,spec}=this;
    return this.enabled&&!this.settled&&!g.remote&&!g.end&&g.profile.actor===spec.id&&g.profile.runs===this.run;
  }
  add(amount){
    const goal=this.spec.goal;
    this.value=this.value+amount>=goal-1e-7?goal:this.value+amount;
  }
  credit(event,amount=1){
    const {g,spec}=this;
    if(!this.active||this.complete||g.hp<=0||g.respawn>0||g.skill?.id!==spec.id||!(g.skill.ttl>0)||
       event!==spec.event||!valid(spec,amount)||amount<=0)return;
    // A successful cast alone does not mean the player used its cover.
    if(event==='smoke')this.pendingSmoke=true;
    else if(event!=='sprint'&&event!=='crouch')this.add(amount);
  }
  update(dt){
    const {g,spec}=this;
    if(!this.movement||!this.active||this.complete)return;
    const dx=g.pos.x-this.x,dz=g.pos.z-this.z;
    this.x=g.pos.x;this.z=g.pos.z;
    if(g.skill?.id!==spec.id||!(g.skill.ttl>0)||g.hp<=0||g.respawn>0||g.car||g.drone||
       g.mobility?.climbing||!g.grounded||g.prone>.01||g.slide>0||!(dt>0&&dt<=.25))return;
    const distance=Math.hypot(dx,dz);
    // Discard teleports (respawn, vehicle exits, forced repositioning)
    // and do not count input against an obstacle as travelled distance.
    if(!(distance>0&&distance<=dt*16+.001))return;
    if(spec.event==='sprint'&&g.sprinting||spec.event==='crouch'&&g.crouch>.5)this.add(distance);
    if(spec.event==='smoke'&&this.pendingSmoke){
      const inCover=g.smoke.fields.some(s=>s.fade>.5&&s.center.distanceToSquared(g.eyePos)<s.r*s.r&&
        g.skill.clouds.some(point=>point.distanceToSquared(s.origin)<.00001));
      if(inCover){this.add(1);this.pendingSmoke=false}
    }
  }
  save(){
    return this.active?{v:1,key:this.spec.key,run:this.run,start:this.start,value:this.value,smoke:this.pendingSmoke}:null;
  }
  load(d){
    if(!this.active)return;
    this.x=this.g.pos.x;this.z=this.g.pos.z;
    this.value=this.start;this.pendingSmoke=false;
    if(d?.v!==1||d.key!==this.spec.key||d.run!==this.run||d.start!==this.start||
       !valid(this.spec,d.value)||d.value<this.start)return;
    this.value=d.value;
    this.pendingSmoke=this.spec.event==='smoke'&&d.smoke===true&&this.g.skill.ttl>0;
  }
  settle(){
    const {spec,start,value,g:{profile:p}}=this;
    if(!this.active||bankedDuty(p,spec)!==start)return null;
    this.settled=true;
    const reward=this.complete&&start<spec.goal?spec.reward:0;
    (p.duties??={})[spec.key]=value;
    return {name:spec.name,reward,start,value,goal:spec.goal,unit:spec.unit};
  }
}
