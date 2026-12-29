// Camera-space viewmodel, world-space legs and opponents, and armoury models.
export {createArms} from './op-arms.js';
export {createGun} from './op-weapons.js';
export {createLegs} from './op-rig.js';
import {createEnemy as legacyEnemy} from './op-enemy.js';
export {setOperatorQuality} from './op-quality.js';
import {createOperator as legacyOperator} from './op-actor.js';
import {currentOperators} from './v4/bridge.js';
export {createZombie} from './op-zombie.js';

export function createOperator(...args){
  return (currentOperators()||legacyOperator)(...args);
}
export function createEnemy(scene,variant=0,team=0,options={}){
  const create=currentOperators();
  if(!create)return legacyEnemy(scene,variant,team);
  const actor=options.actor??[0,2,4][variant]??0;
  return create(scene,{actor},[0,4,2][variant]??0,0,null,{...options,team,npc:true});
}
