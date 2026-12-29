import {restoreField} from '../../src/restore-field.js';
let packed;
export function load(data){packed=data}
export function createServerField(map){return restoreField(map,packed)}
