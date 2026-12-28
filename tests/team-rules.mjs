import assert from 'node:assert/strict';
import {createTeamState,scoreTeamKill,advanceTeam} from '../src/team-rules.js';

const sites=[[0,0],[14,0],[28,0]];
const player={hp:100,pos:{x:0,y:0,z:0},respawn:0};
const actor=(team,x,hp=100)=>({team,hp,pos:[x,0,0],respawn:0});
const close=(n,k)=>assert.ok(Math.abs(n-k)<1e-6,n+' vs '+k);
{
  const s=createTeamState(4,2);
  assert.equal(scoreTeamKill(s,4,-1),false);assert.equal(scoreTeamKill(s,8,0),false);
  assert.equal(scoreTeamKill(s,4,1),true);assert.deepEqual(s.points,[0,1]);
  assert.ok(!advanceTeam(s,{mode:4,time:640,duration:0}).ended);
  scoreTeamKill(s,4,1);assert.equal(scoreTeamKill(s,4,1),false);
  assert.deepEqual(advanceTeam(s,{mode:4,time:4,duration:90}),{red:0,blue:2,winner:1,reason:'limit',ended:true,rotated:false});
}
{
  const s=createTeamState(8,2);assert.equal(s.cap,120);
  const red=actor(0,0),blue=actor(1,.31);
  const step=(actors,dt=1)=>advanceTeam(s,{mode:8,dt,time:1,duration:0,sites,actors});
  step([red,blue]);assert.equal(s.zoneTeam,-1);assert.equal(s.contested,true);assert.deepEqual(s.points,[0,0]);
  red.hp=0;step([red,blue]);assert.equal(s.zoneTeam,1);assert.deepEqual(s.points,[0,1]);
  red.hp=100;red.respawn=.4;step([red,blue]);assert.equal(s.zoneTeam,1);assert.deepEqual(s.points,[0,2]);
  red.respawn=0;step([red,blue]);assert.ok(s.contested);
  step([actor(0,0),actor(1,6)]);assert.equal(s.zoneTeam,0);
  step([actor(1,0),actor(1,1)]);assert.deepEqual(s.points,[1,3]);
  step([]);assert.equal(s.zoneTeam,-1);assert.equal(s.contested,false);
  step([{team:1,hp:100,pos:{x:0,y:6,z:0}}]);assert.equal(s.zoneTeam,-1);
  step([{team:1,hp:100,pos:{x:5.95,y:1.2,z:0}}]);assert.equal(s.zoneTeam,1);
  step([{team:1,hp:100,pos:{x:1,y:2.59,z:2}}]);assert.equal(s.zoneTeam,1);
  step([{team:1,hp:100,pos:{x:0,y:4.38,z:0}}]);assert.equal(s.zoneTeam,-1);
  step([{team:1,hp:100,pos:{x:0,y:-4.38,z:0}}]);assert.equal(s.zoneTeam,-1);
}
{
  const s=createTeamState(8);
  const args={mode:8,sites:sites.map(([x,z])=>({pos:{x,y:0,z}})),player,actors:[actor(0,14)]};
  advanceTeam(s,{...args,dt:44.83,time:44.83});
  const t=advanceTeam(s,{...args,dt:.46,time:45.29});
  assert.equal(t.rotated,true);assert.equal(s.zone,1);assert.equal(s.zoneTeam,0);
  close(s.points[1],45);close(s.points[0],.29);close(s.zoneIn,44.71);
  const next=advanceTeam(s,{...args,dt:46,time:91.29,actors:[actor(0,14),actor(1,28)].values()});
  assert.ok(next.rotated);assert.equal(s.zone,2);close(s.points[0],45);close(s.points[1],46.29);
}
{
  const s=createTeamState(8);s.points=[47.38,47.5];
  const tie=advanceTeam(s,{mode:8,sites,actors:[],player,dt:1,time:60.64,duration:60});
  assert.equal(tie.reason,'time');assert.equal(tie.winner,-1);close(s.points[1],47.86);
  const t=createTeamState(8);t.points=[119.94,3];
  const win=advanceTeam(t,{mode:8,sites,actors:[actor(0,0)],dt:.18,time:300,duration:480});
  assert.equal(win.winner,0);assert.equal(win.reason,'limit');close(t.points[0],120);close(t.zoneIn,44.94);
}
for(const hz of [20,30,60,120,240]){
  const s=createTeamState(8),actors=sites.map(([x])=>actor(1,x));
  for(let k=1;k<=120*hz;k++){
    const r=advanceTeam(s,{mode:8,dt:1/hz,time:k/hz,duration:480,sites,actors});
    assert.equal(r.ended,k===120*hz);
  }
  close(s.points[1],120);assert.equal(s.zone,2);close(s.zoneIn,15);
}
console.log('Shared team rules passed: rotation, contest, respawn, cap, tie and timed integration at 20–240 Hz.');

