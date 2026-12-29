// The inspection fixture and live Mobility route share the same world
// axes, contact frames and phase. The stage supplies geometry explicitly.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
function ease(a,b,t){
  const u=clamp((t-a)/(b-a),0,1);
  return u*u*(3-2*u);
}
export function sampleTraversal(name,phase,options={}){
  if(name!=='Climb'&&name!=='Vault')return null;
  const vault=name==='Vault',t=clamp(phase,0,1);
  const height=clamp(options.climbHeight>0?options.climbHeight:vault?.91:1.76,.18,3.4);
  const step=!vault&&height<1.1;
  const depth=options.climbDepth>0?options.climbDepth:vault?.34:1.62,width=2.02;
  const ledge=options.climbReach>0?options.climbReach:vault?.78:step?.8:.74;
  const finish=options.climbEndReach>0?options.climbEndReach:vault?depth+.523:.49;
  const near=ledge-.346,end=ledge+finish,stop=vault?0:height;
  const lift=ease(.052,.393,t),cross=ease(.398,.808,t),land=ease(.812,.975,t);
  const peak=ease(.17,.47,t)*(1-ease(.53,.835,t));

  const reach=near*ease(0,.338,t)+(end-near)*cross;
  const y=(height+.035)*lift*(1-land)+stop*land+(vault?.094:.052)*peak;
  const high=Math.max(height+(vault?.888:1.03),1.815);
  const dip=.043*ease(.862,.943,t)*(1-ease(.943,1,t));
  const eye=Math.max(.57,mix(mix(1.62,high,ease(.083,.461,t)),stop+1.62,ease(.572,.958,t))-y-.063*ease(.002,.139,t)*(1-ease(.14,.32,t))-dip);
  return {x:0,y,z:-reach,height,depth,width,ledge,grabDistance:ledge-reach,ledgeHeight:height-y,eye,endReach:finish};
}

// Contact windows shared by the first-person rig and the visible body.
export function traversalBeats(name,phase,options={}){
  const t=Math.max(0,Math.min(1,phase)),vault=name==='Vault';
  const height=Number.isFinite(options.climbHeight)&&options.climbHeight>0?
    options.climbHeight:vault?.91:1.76;
  const step=!vault&&height<1.1;
  const pulse=(a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
  const high=ease(1.5,2.93,height);
  const wind=step?pulse(0,.102,.113,.259):vault?pulse(0,.123,.262,.429):pulse(0,.072,.08,.172);
  const reaching=step?pulse(.136,.317,.724,.917):vault?pulse(.026,.154,.352,.585):pulse(.014,.135,.362,.646);
  const left=step?0:vault?pulse(.082,.191,.422,.576):pulse(.088,.177+.077*high,.392,.55);
  const right=vault||step?0:pulse(.094,.187+.077*high,.436,.573);

  const push=step?0:vault?pulse(.208,.39,.49,.596):pulse(.19+.06*high,.354,.434,.595);
  const tuck=step?pulse(.196,.397,.678,.886):vault?pulse(.173,.394,.593,.831):pulse(.276,.513,.669,.89);
  const land=step?pulse(.551,.702,.731,.934):vault?pulse(.771,.925,.933,1):pulse(.54,.69,.71,.912);
  const recover=ease(step?.716:vault?.753:.702,1,t);
  return {kind:step?'step':vault?'vault':'climb',wind,reaching,left,right,push,tuck,land,recover};
}
