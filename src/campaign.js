import {labels} from './data.js';
export const chapters=[
 {map:0,title:'失联的车队',call:'岚影',intro:'一支载有抗体的车队在矿区失联。调度员最后发来一段雨声，但这里几个月没下过雨。找到他的行车记录。',steps:[
  [0,'调取行车记录','货单被改过。查一下 B 区称重站的原始数据。'],
  [1,'核对货物重量','车上只有空箱。封条来自雾汐港，带着记录撤离。']
 ],outro:'沾着盐粒的封条上有一个手写编号，和失踪的港务拖轮一致。'},
 {map:1,title:'沉默的航标',call:'深潜',intro:'拖轮离开后，港口的调度频道反复播放同一分钟的杂音。切断伪造信号，找出接走货物的飞机。',steps:[
  [1,'破译港务密钥','有人在冒用我们的频率。先恢复雷达站。'],
  [2,'重启雷达','守住雷达，等待飞机轨迹回传。',18]
 ],outro:'飞机沿山脊一路北上，最后的坐标落在一座已经注销的研究站。'},
 {map:2,title:'白噪声',call:'霜翎',intro:'研究站还在耗电。有人借着暴风雪把抗体转运到南方。把备用发电机接通，找回实验室的黑匣子。',steps:[
  [0,'接通备用电源','应急电源还要一点时间。掩护电机。',14],
  [2,'读取试验台记录','这不是抗体，是第一批感染样本。带走黑匣子。']
 ],outro:'黑匣子里的语音只有六个字。「别让他们开箱。」目的地是琥珀城。'},
 {map:3,title:'最后的封条',call:'凌川',intro:'琥珀城即将举行一场地下拍卖。两处仓库分别存放着样本和运输密钥。切断冷链，在拍卖前销毁货物。',steps:[
  [1,'停用冷链','拍卖方已经收到警报。直奔 A 区！'],
  [0,'启动封存程序','守住控制台，等封存装置完成净化。',22]
 ],outro:'密封柜的温度回到零下，竞价频道安静了。天亮前，第一支真正的医疗车队抵达了山口。'}
];
export class Operation {
 constructor(g){
  this.g=g;this.ch=g.profile.chapter||0;this.story=chapters[this.ch];this.stage=0;this.hold=0;
  this.armed=-1;this.fuse=0;this.defuse=0;this.line='';this.voice=0;
  if(g.mode===6)this.say(this.story.steps[0][1]+'，随后等待我的消息。');
 }
 get target(){return this.g.mode===7?this.armed:this.story.steps[this.stage]?.[0]??-1}
 say(text){this.line=text;this.voice=6;this.g.audio.play('ping')}
 instruction(){
  if(this.g.mode===7)return this.armed<0?'选择 A / B 安装装置':'守住 '+labels[this.armed]+' 点　'+Math.ceil(this.fuse)+' s';
  if(this.hold>0)return '守住 '+labels[this.target]+' 区　'+Math.ceil(this.hold)+' s';
  return this.target<0?'抵达绿色信标撤离':labels[this.target]+'　'+this.story.steps[this.stage][1];
 }
 interact(s){
  const g=this.g;
  if(g.mode===7){
   this.armed=s.id;this.fuse=28;s.used=true;g.msg('装置已启动  ·  阻止拆除');g.audio.play('deploy');
  }else{
   const row=this.story.steps[this.stage];if(!row||row[0]!==s.id||this.hold>0)return;
   this.say(row[2]);s.used=true;g.stats.intel++;
   if(row[3])this.hold=row[3];else this.stage++;
  }
  g.director.noise(s.pos,70);
  if(this.hold||this.armed>=0)this.reinforce(s);
 }
 reinforce(s){
  const g=this.g,d=g.director;
  const sp=g.field.enemies.filter(([x,z])=>Math.hypot(x-s.pos.x,z-s.pos.z)>16).sort((a,b)=>Math.hypot(a[0]-s.pos.x,a[1]-s.pos.z)-Math.hypot(b[0]-s.pos.x,b[1]-s.pos.z));
  let k=0;
  for(const e of d.units){
   if(e.hp<=0&&k<4&&sp[k])d.spawn(e,sp[k++]);
   e.alarm=40;
  }
 }
 get securing(){return this.hold>0||this.armed>=0}
 tick(dt){
  const g=this.g;this.voice=Math.max(0,this.voice-dt);
  if(g.mode===7&&this.armed>=0){
   const site=g.sites[this.armed];
   const nearby=g.director.units.some(e=>e.hp>0&&site.pos.distanceTo(e.pos)<2.65);
   this.defuse=nearby?this.defuse+dt:Math.max(0,this.defuse-dt*2);
   if(this.defuse>=5){g.finish(false,'装置已被守军拆除');return}
   const cadence=this.fuse<6?3:1;
   if(Math.floor(this.fuse*cadence)!==Math.floor((this.fuse-dt)*cadence))g.audio.play('ping');
   this.fuse-=dt;
   if(this.fuse<=0){
    g.finish(true,'爆破完成');g.explode(site.pos.clone().setY(.6),10,470);
   }
  }else if(g.mode===6){
   if(this.hold>0){
    const site=g.sites[this.target];
    if(site.pos.distanceTo(g.pos)<=11&&!g.drone)this.hold=Math.max(0,this.hold-dt);
    else if(!g.msgTime)g.msg('请回到终端 11 米内',1.4);
    if(this.hold===0){this.stage++;this.say(this.target<0?'任务已完成，赶往绿色信标撤离。':'收到记录，转向 '+labels[this.target]+' 点。')}
   }
   if(this.target<0){
    g.extract=g.exit.pos.distanceTo(g.pos)<5.25&&!g.drone?g.extract+dt:0;
    if(g.extract>=3){g.profile.unlocked=Math.max(g.profile.unlocked,Math.min(this.ch+1,chapters.length-1));g.finish(true,this.story.outro)}
   }
  }
 }
 serialize(){return {stage:this.stage,hold:this.hold,ch:this.ch,armed:this.armed,defuse:this.defuse,fuse:this.fuse}}
 restore(data){if(!data)return;for(let k of Object.keys(this.serialize()))if(Number.isFinite(data[k]))this[k]=data[k];this.story=chapters[this.ch]||chapters[0]}
}
