import './embedded.js';
import {installOperators} from './bridge.js';
import {createV4Actor} from './actor.js';
installOperators(createV4Actor);
