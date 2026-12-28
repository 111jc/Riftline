// Shared game balancing. Physics callers supply the travelled distance and
// the obstruction result. No renderer or client profile is required.
export const projectileRange=240;
export const distanceFactor=(meters,range)=>Math.max(.47,Math.min(1,1.38-meters/range*.39));
export const areaDamage=(meters,radius,power,transmission=1)=>
 radius>0&&meters<radius?power*(1-Math.max(0,meters)/radius)*transmission:0;
