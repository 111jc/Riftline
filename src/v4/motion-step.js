import {clamp,ease,mix,sides} from './motion-ik.js';
import {curve,bodyPose,swingArm,boot,pulse} from './motion-obstacle.js';

// D03: compress, sweep both arms forward, land on bent knees, then rise.
const trunk=curve([
  [0,.952,.012,2,1,1],[.067,.781,-.059,23,0,5],
  [.126,.673,-.107,37,-1,11],[.171,.736,-.081,32,-2,6],
  [.247,1.054,-.022,14,0,-6],[.343,1.296,-.095,16,2,2],
  [.449,1.389,-.128,19,3,9],[.573,1.339,-.091,24,2,13],
  [.641,1.265,-.042,26,0,15],[.715,1.146,-.091,34,-3,8],
  [.778,1.212,-.107,30,-3,4],[.916,1.614,.006,8,0,1],
  [1,1.678,.012,1,0,0]
]);
const arm=curve([
  [0,-7,28,14,31],[.083,-37,11,21,39],[.128,-52,9,24,46],
  [.174,-27,28,27,55],[.255,37,41,22,71],
  [.342,62,34,16,77],[.434,77,24,14,82],
  [.581,70,21,18,74],[.732,56,23,22,78],
  [.841,28,28,23,63],[.94,-2,31,17,39],[1,-8,29,13,33]
]);

const path=curve([
  [0,0,-.038,0,0],[.121,0,-.127,0,0],[.184,0,-.219,27,23],
  [.245,.13,-.279,49,29],[.327,.524,-.231,52,18],
  [.416,.846,-.091,33,2],[.501,.912,.02,13,0],
  [.561,.864,.129,2,0],[.612,.764,.213,6,3],
  [.655,.72,.22,11,9],[.71,.72,.126,0,0],[1,.72,-.038,0,0]
]);
export function stepUp(ik,g){
  const {t,height,beat,edge,length,landing}=g;
  const [h,z,tilt,turn,gaze]=trunk(t);
  const raised=h+(height-.72)*ease(.17,.394,t)+(landing-height)*ease(.721,.964,t);
  const shift=.018*beat.wind-.025*beat.tuck+.022*beat.land;
  bodyPose(ik,g,shift,raised,z,tilt,turn,-3*beat.land,-turn*.44,tilt*.45,1.7*beat.land,
    gaze,-turn*.6,0,2+7*beat.reaching-2*beat.land);
  for(const s of sides){
    const delay=s*.009*pulse(t,.117,.26,.752,.963);
    const [swing,bend,ab,twist]=arm(t+delay);
    swingArm(ik,s,swing,ab,bend,s*(2.5+2*beat.reaching),twist,.145+.131*(1-beat.reaching),-2+7*beat.reaching);
    const u=t-delay,[y,z0,pitch,toe]=path(u);
    const w=ease(.185,.303,u),land=ease(.434,.646,u);
    const take=clamp(edge-g.approach*g.dot-.038,-.263,.01);

    const arrival=edge+length-.041+s*.048*pulse(t,.373,.63,.815,.978);
    const stride=mix(mix(take,z0,w),arrival,land);
    const sole=y+(height-.72)*ease(.186,.41,u)+(landing-height)*ease(.744,.975,u);
    const flex=beat.tuck*.033+beat.land*.036;
    boot(ik,g,s,s*(.18+flex),stride,sole,pitch,8*s,0,toe,s*(.248+.12*beat.tuck),.015,1,1-w+land);
  }
}
