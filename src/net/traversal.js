// Visual descriptors for an already authorised climb. Never transmit the
// controller's route, destination coordinates, collider, input or path list.
// Distances beyond the maximum 3.76 m route are irrelevant to the pose.
const quant=n=>Math.round(n*10000)/10000;
const dot=angle=>Math.max(.38,Math.abs(Math.cos(angle||0)));
function endReach(s){
 if(!s.climbDepth)return;
 const across=.38/dot(s.climbEdgeAngle);
 // Same nominal rail/box distances as Mobility. Non-standard rock and
 // short landing routes are encoded only when their end reach differs.
 return s.vault?s.climbDepth+across+.143:Math.min(across+.104,s.climbDepth-.153);
}
export function addTraversal(s,pose){
 if(!pose||!s.climb)return;
 if(pose.climbTuck)s.climbTuck=true;
 if(pose.climbDepth>0)s.climbDepth=quant(Math.min(4,pose.climbDepth));
 if(Number.isFinite(pose.climbEdgeAngle)&&Math.abs(pose.climbEdgeAngle)>.00005)s.climbEdgeAngle=quant(pose.climbEdgeAngle);
 const rise=pose.climbLandingY-pose.climbStartY;
 if(Math.abs(rise-(s.vault?0:s.climbHeight))>.0001)s.climbRise=quant(rise);
 const nominal=endReach(s),actual=pose.climbEndReach;
 if(Number.isFinite(nominal)&&Math.abs(nominal-actual)>.0005)s.climbEndReach=quant(actual);
}
export function validTraversal(s){
 const {climbTuck:t,climbDepth:d,climbRise:r,climbEdgeAngle:a,climbEndReach:e}=s;
 if(t===undefined&&d===undefined&&r===undefined&&a===undefined&&e===undefined)return true;
 return s.climb>0&&(t===undefined||typeof t==='boolean')&&
  (d===undefined||Number.isFinite(d)&&d>0&&d<=4)&&
  (r===undefined||Number.isFinite(r)&&Math.abs(r)<=4)&&
  (a===undefined||Number.isFinite(a)&&Math.abs(a)<=1.19)&&
  (e===undefined||Number.isFinite(e)&&e>0&&e<=3.76);
}
export function projectTraversal(v,p){
 const active=p.climb>0;
 v.climbTuck=active&&!!p.climbTuck;
 v.climbDepth=active?p.climbDepth:undefined;
 v.climbEdgeAngle=active?p.climbEdgeAngle||0:0;
 v.climbEdgeDot=dot(v.climbEdgeAngle);
 v.climbEndReach=active?p.climbEndReach??endReach(p):undefined;
 if(!active){
  v.climbStartY=v.climbLandingY=undefined;return;
 }
 const top=Number.isFinite(p.ledgeHeight)?p.pos[1]+p.ledgeHeight:
  (p.eyePos?.[1]??p.pos[1]+(p.eye||0))+(p.grabHeight||0);
 v.climbStartY=top-(p.climbHeight||0);
 v.climbLandingY=Number.isFinite(p.climbRise)?v.climbStartY+p.climbRise:p.vault?v.climbStartY:top;
}
