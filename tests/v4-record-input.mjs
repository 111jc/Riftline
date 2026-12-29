// Shared between the simulator preflight and the browser input pass. Only the
// debug pass can see g. The release build replays the captured key list.
export function scheduleInputs(){
  globalThis.__routeInput=(frame,fps,follow,g)=>{
    const t=frame/fps,keys=[],at=s=>frame===Math.round(s*fps),on=(a,b)=>t>=a&&t<b;
    let dx=0,dy=0;
    const tap=(time,key)=>{if(at(time))keys.push(key)};
    if(follow){
      tap(0,'Backquote');
      if(on(.25,.75)||on(7.69,8.18)||on(12.62,13.14))keys.push('KeyD');
      if(on(.85,2.63)||on(3.0,3.15)||on(6.3,7.28)||on(8.37,11.29)||on(14.35,15.68))keys.push('KeyW');
      if(on(4.35,4.98))keys.push('KeyS');
      if(on(5.1,6.11)||on(12.03,12.57))keys.push('KeyA');
      if(on(.92,1.47)||on(6.3,7.22)||on(8.37,10.18))keys.push('ShiftLeft');
      tap(1.31,'ControlLeft');
      tap(3.1,'Space');tap(6.52,'Space');
      tap(10.87,'Space');
      if(on(11.96,13.27))keys.push('ControlLeft');
      tap(13.81,'KeyZ');tap(16.22,'KeyZ');
      if(on(17.14,18.41))keys.push('Mouse2');
      if(on(17.54,17.85)||on(18.03,18.21))keys.push('Mouse0');
      tap(18.58,'KeyR');tap(21.33,'Digit2');
      if(on(22.04,22.75))keys.push('KeyE');
      tap(22.27,'Mouse0');tap(22.69,'Mouse0');
      tap(23.4,'Digit1');tap(24.15,'Digit4');
      tap(27.88,'KeyV');tap(28.23,'Mouse0');tap(29.12,'Mouse2');
      tap(30.42,'Digit3');tap(30.72,'Mouse0');tap(31.43,'Mouse0');
      tap(32.14,'Digit1');tap(32.55,'KeyH');
      tap(35.35,'KeyT');if(on(35.87,36.54))keys.push('Space');
      tap(38.55,'KeyT');
    }else{
      if(on(.18,5.36)||on(9.76,11)||on(15.8,17.3))keys.push('KeyW');
      if(on(.36,4.39)||on(9.76,11))keys.push('ShiftLeft');
      tap(1.45,'ControlLeft');
      if(on(6.1,6.94)||on(12.3,12.95))keys.push('KeyA');
      if(on(7.22,8.07)||on(13.6,14.22))keys.push('KeyD');
      tap(5.45,'KeyX');tap(8.61,'KeyR');tap(13.5,'Digit2');tap(16.1,'Digit1');
      tap(17.45,'Digit4');
      if(on(21.72,23.5))keys.push('Tab');
      // Debug discovery only. Restrict the camera to enemies currently visible
      // to the player. Retail playback consumes only the recorded input list.
      if(g&&t>2.6&&!g.respawn){
        const visible=[];
        for(const e of g.director.units){
          if(!e.hp||e.safety>0||!e.model.root.visible)continue;
          const mark=e.pos.clone();mark.y+=1.28;
          const aim=mark.clone().sub(g.camera.position);
          const distance=aim.length(),dot=aim.normalize().dot(g.aim);
          if(dot<.68||distance>49||!g.director.clearPath(g.camera.position,mark))continue;
          visible.push({id:e.id,distance,dot,aim,score:distance*.34+(1-dot)*85});
        }
        const target=visible.sort((a,b)=>a.score-b.score)[0];
        if(target&&!g.reload){
          const {aim,distance,dot}=target;
          const yaw=Math.atan2(-aim.x,-aim.z),pitch=Math.asin(aim.y);
          const sensitivity=.0021*(1-g.ads*.35);
          const cx=(g.yaw+g.drift-yaw),cy=g.pitch+g.rise-pitch;
          const limit=(delta,rate)=>Math.round(Math.max(-40,Math.min(40,delta*rate/sensitivity)));
          dx=limit(Math.atan2(Math.sin(cx),Math.cos(cx)),.28);
          dy=limit(cy,.31);
          if(distance>6)keys.push('Mouse2');
          if(dot>1-.26/(distance*distance)&&g.ammo.ammo>0&&(g.ammo.auto||frame%7===0))keys.push('Mouse0');
        }
      }
    }
    return {keys,dx,dy};
  }
}
