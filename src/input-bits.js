// Retain the low 19 input bits and keep the high positions reserved.
const keys=['KeyW','KeyS','KeyA','KeyD','ShiftLeft','Space','KeyC','KeyQ','KeyE','KeyR','KeyG','KeyF','KeyT','KeyX','KeyH','KeyZ','KeyV','Digit1','Digit2',null,null,'Digit3','Digit4','Digit5','Digit6',null,null,'KeyY',null,null,null,'KeyB'];
const extraKeys=['KeyN','KeyM'];
export const encodeExtra=(input,f)=>extraKeys.reduce((n,key,i)=>input[f](key)?n|(1<<i):n,0);
export const encodeKeys=(input,f)=>keys.reduce((n,key,j)=>key&&input[f](key)?n|(1<<j):n,0);

const index=new Map(keys.map((key,j)=>[key,j]).filter(([key])=>key));
export const held=(mask,code)=>index.has(code)&&!!(mask&(1<<index.get(code)));
export const keyMask=keys.reduce((x,k,j)=>k?x|(1<<j):x,0);
export const extraMask=(1<<extraKeys.length)-1;
