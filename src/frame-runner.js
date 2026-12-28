// The offline client integrates motion in bounded slices and commits a single
// visual frame. It must never replay mouse deltas or one-shot controls on a
// catch-up slice. The headless team server owns its own fixed clock.
const maxSlice=.022,maxSteps=3;
export function advanceFrame(game,input,seconds){
 if(game.end||!Number.isFinite(seconds)||seconds<=0)return 0;
 const total=Math.min(maxSlice*maxSteps,seconds);
 const count=Math.min(maxSteps,Math.ceil(total/maxSlice)),dt=total/count;
 let advanced=0;
 try{
  for(let i=0;i<count&&!game.end;i++){
   game.deferPose=i+1<count;
   game.simulate(dt,input);
   input.next();advanced+=dt;
  }
 }finally{game.deferPose=false}
 if(advanced>0)presentFrame(game,advanced);
 return advanced;
}

// Shared finalization for a local mission or a projected server snapshot.
// These operations never change weapon cadence, movement or round scores.
export function presentFrame(game,dt){
 game.impacts.update();
 game.field.update(dt,game.time);
 game.fx.update(dt);
 if(game.circle){
  const d=game.director,c=game.circle;
  c.position.copy(game.sites[d.zone].pos);c.position.y+=.052;
  c.material.color.setHex(d.zoneTeam===1?0x5adfff:d.zoneTeam===0?0xff5349:0xffb653);
  c.material.opacity=.76+.22*Math.sin(game.time*5);
 }
 game.audio.atmosphere(game);
 if(game.remote)return;
 game.audio.motor(game.drone?3:game.fleet.cars.indexOf(game.car),game.car?.speed||0);
 game.exit.root.userData.update?.(game.time);
 for(const item of game.supplies)if(item.used&&item.opened!==null){
  const k=Math.max(0,Math.min(1,(game.time-item.opened)*2.4));
  item.root.userData.open(1-(1-k)**3);if(k>=1)item.opened=null;
 }
}
