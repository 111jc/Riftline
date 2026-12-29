import {makeKit} from './shared-kit.js';
import {addSleeves} from './shared-arm.js';
import OP01 from './OP01.js';
import OP02 from './OP02.js';
import OP03 from './OP03.js';
import OP04 from './OP04.js';
import OP05 from './OP05.js';
import OP06 from './OP06.js';
import OP07 from './OP07.js';
import OP08 from './OP08.js';
import OP09 from './OP09.js';
import OP10 from './OP10.js';
import OP11 from './OP11.js';
import OP12 from './OP12.js';

const kits={OP01,OP02,OP03,OP04,OP05,OP06,OP07,OP08,OP09,OP10,OP11,OP12};
export function buildMissionKit(rig,source){
  const k=makeKit(rig,source);
  kits[k.id](k);
  addSleeves(k);
  return {colors:k.colors,visibility:k.visibility,meshes:k.bake()};
}
