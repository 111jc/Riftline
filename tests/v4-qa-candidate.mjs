// Isolated A/B run on the integrated game code. --uncorrected disables only
// the generated phalanx table, leaving every other setting exactly the same.
// No workspace file is modified. This hook is never imported by the game.
import {registerHooks} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const file=new URL('../src/v4/weapon-fingers.js',import.meta.url).href;
const off=process.argv.includes('--uncorrected');
const table=process.env.V4_FINGER_TABLE;
if(!off&&!table)throw Error('Use --uncorrected, or provide V4_FINGER_TABLE for a candidate ESM file');
const url=off?null:pathToFileURL(resolve(table)).href;
if(url===file)throw Error('Run directly to verify the installed table');
registerHooks({load(path,context,nextLoad){
  if(path!==file)return nextLoad(path,context);
  const source=off?'export function refineGrip(id,grip,shapeR,shapeL,trigger){return {shapeR,shapeL,trigger}}':
    'export {refineGrip} from '+JSON.stringify(url);
  return {format:'module',shortCircuit:true,source};
}});

