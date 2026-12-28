// Shared match scoring. Team zero is red, one is blue. Positions can be
// simulation vectors, packed XYZ coordinates or map layout [x,z] entries.
export const TEAM_DEATHMATCH=4,HARDPOINT=8,ZONE_SECONDS=45,ZONE_RADIUS=6,ZONE_HEIGHT=2.85;
const EPS=1e-8;
const team=n=>n===0||n===1;
const valid=v=>Number.isFinite(v)&&v>=0;
export function createTeamState(mode,teamGoal=30){
  const goal=Number.isInteger(teamGoal)&&teamGoal>0?teamGoal:30;
  return {points:[0,0],cap:mode===HARDPOINT?120:goal,zone:0,
    zoneIn:ZONE_SECONDS,contested:false,zoneTeam:-1};
}
export function scoreTeamKill(state,mode,scoringTeam){
  if(mode!==TEAM_DEATHMATCH||!team(scoringTeam))return false;
  // Both teams can have already committed a lethal shot on this tick.
  // Resolve the winner only after all impacts have contributed their points.
  if(state.end||state.points[scoringTeam]>=state.cap)return false;
  state.points[scoringTeam]=Math.min(state.cap,state.points[scoringTeam]+1);
  return true;
}
function within(p,site){
  const a=site?.pos??site;
  if(!p||!a)return false;
  const dx=(p.x??p[0])-(a.x??a[0]);
  const dy=(p.y??(p.length===3?p[1]:0))-(a.y??(a.length===3?a[1]:0));
  const dz=(p.z??p[p.length-1])-(a.z??a[a.length-1]);
  // Match the visible ground ring while jumping. The 2.59 m cargo tops
  // are reachable cover, but a separate storey above a site cannot score.
  return Math.abs(dy)<=ZONE_HEIGHT&&dx*dx+dz*dz<ZONE_RADIUS*ZONE_RADIUS;
}
const masks=new WeakMap();
function mark(mask,sites,start,count,actor,side){
  if(!actor||actor.hp<=0||actor.respawn>0||!team(side))return;
  for(let n=0;n<count;n++){
    const i=(start+n)%sites.length;
    if(mask[i]&(1<<side))continue;
    if(within(actor.pos,sites[i]))mask[i]|=1<<side;
  }
}
function presence(state,sites,actors,player,dt){
  let mask=masks.get(state);
  if(!mask||mask.length!==sites.length){
    mask=new Uint8Array(sites.length);masks.set(state,mask);
  }else mask.fill(0);
  // Normally just the live site. If this tick rotates, evaluate the next
  // site too without exhausting an iterator of players a second time.
  const start=state.zone,count=dt+EPS<state.zoneIn?1:
    Math.min(sites.length,2+Math.floor((dt+EPS-state.zoneIn)/ZONE_SECONDS));
  if(player)mark(mask,sites,start,count,player,player.team??1);
  if(actors)for(const actor of actors){
    mark(mask,sites,start,count,actor,actor.team);
    if(count===1&&mask[start]===3)break;
  }
  return mask;
}
function occupy(state,mask){
  state.contested=mask===3;
  state.zoneTeam=mask===1?0:mask===2?1:-1;
}

// 'time' is the clock at the END of the step. Integrate only the part of
// the frame before timeout and split it exactly at a hardpoint rotation.
export function advanceTeam(state,{mode,dt=0,time=0,duration=0,sites=[],actors,player}){
  const timed=valid(duration)&&duration>0;
  let remaining=valid(dt)?dt:0,rotated=false;
  if(timed&&time>duration)remaining=Math.max(0,remaining-(time-duration));
  const capped=()=>state.points[0]>=state.cap-EPS||state.points[1]>=state.cap-EPS;
  if(mode===HARDPOINT&&sites.length){
    if(!Number.isInteger(state.zone)||state.zone>=sites.length||state.zone<0)state.zone=0;
    if(!valid(state.zoneIn)||state.zoneIn>ZONE_SECONDS)state.zoneIn=ZONE_SECONDS;
    const mask=presence(state,sites,actors,player,remaining);
    occupy(state,mask[state.zone]);
    while(remaining>EPS&&!capped()){
      const team=state.zoneTeam;
      const untilCap=team<0?Infinity:Math.max(0,state.cap-state.points[team]);
      const t=Math.min(remaining,state.zoneIn,untilCap);
      if(team>=0)state.points[team]=Math.min(state.cap,state.points[team]+t);
      remaining-=t;state.zoneIn-=t;
      if(state.zoneIn<=EPS){
        state.zone=(state.zone+1)%sites.length;state.zoneIn=ZONE_SECONDS;
        occupy(state,mask[state.zone]);rotated=true;
      }
    }
  }
  const red=Math.min(state.cap,Math.floor(state.points[0]+EPS));
  const blue=Math.min(state.cap,Math.floor(state.points[1]+EPS));
  const reason=capped()?'limit':timed&&time>=duration-EPS?'time':'';
  const winner=!reason||red===blue?-1:red>blue?0:1;
  return {rotated,ended:!!reason,winner,red,blue,reason};
}

