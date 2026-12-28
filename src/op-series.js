// Model-space measurements, in millimetres. Each row positions the feed, grip,
// bore, fitted optics and moving controls for both animation and the armoury.
import {paint} from './op-geometry.js';
import {serviceRifle} from './op-series-rifles.js';
import {compactWeapon,sidearm} from './op-series-compact.js';
import {longRange} from './op-series-precision.js';
import {supportWeapon} from './op-series-support.js';
import {fieldSight} from './op-series-parts.js';
import {importedM4} from './op-m4.js';

const specs={};
function body(id,color,front,hand,end,muzzle,mag,railY,scope,sight,lens,radius,adsZ,features){
  specs[id]={base:color,front,hand,end,muzzle,mag,railY,scope,sight,lens,radius,adsZ,
    reticle:(id*7+1)%4,action:'normal',throw:46,...features};
}
const tube='tube',open='reflex',scope='marksman';
body(42,0xae9e78,-158,-10,-203,-237,37,27,open,56,-96,13,249,{muzzleY:3,magY:-135,throw:42,slideSight:false,reticle:2});
body(43,0x48514e,-162,-282,-397,-587,-93,35,open,78,-13,19,249,{charge:[-40,19,52],throw:53,reticle:1});
body(44,0x62724e,-191,-326,-441,-848,-97,37,scope,98,126,29,204,{action:'bolt',handY:-10,throw:113,hiltZ:63,reticle:2,fieldScale:11.29});
body(45,0x4b5253,-175,-282,-361,-583,-103,34,open,79,-26,19,241,{charge:[45,3,-16],throw:58});
body(46,0x666865,-153,-253,-352,-487,-89,36,tube,78,-17,18,239,{charge:[-43,17,43],throw:46});
body(47,0x667357,-132,-217,-298,-511,142,51,tube,94,21,18,248,{action:'bullpup',handY:-19,charge:[-47,15,-169]});
body(48,0xa48d65,-196,-322,-456,-691,-112,38,tube,84,23,21,261,{charge:[-48,8,-122],throw:67});
body(49,0x45605c,-121,-231,-343,-475,136,64,open,106,10,18,249,{action:'bullpup',charge:[-41,27,-55],throw:41});
body(50,0x494e51,-166,-294,-396,-541,-93,51,tube,94,-1,19,246,{charge:[-38,29,-84],throw:45});
body(51,0x575c58,-189,-324,-468,-722,-109,35,tube,82,11,20,248,{charge:[-47,1,-82],handY:-7,throw:62});
body(52,0x526458,-166,-273,-371,-526,-92,33,open,77,-19,19,227,{charge:[43,1,-28]});
body(53,0x58626a,-178,-291,-402,-597,-104,36,tube,82,16,20,252,{charge:[46,1,-14],throw:51});
body(54,0x454e4b,-157,-234,-309,-552,-84,30,open,72,-18,17,249,{charge:[44,2,-3],throw:39});
body(55,0x907659,-148,-251,-364,-506,-91,35,tube,77,-12,17,232,{charge:[-43,14,39],throw:48});
body(56,0x646f58,-136,-238,-362,-514,153,55,open,99,-11,19,252,{action:'bullpup',handY:-7,charge:[-39,28,-45],throw:48});

body(57,0x424c51,-133,-225,-287,-378,-82,30,tube,71,-11,17,219,{charge:[-42,15,-202],throw:37});
body(58,0x8a805e,-162,-223,-274,-338,-113,38,open,81,-18,18,232,{charge:[-43,8,-119],handY:-6,throw:34});
body(59,0x667068,-172,-237,-281,-363,-88,53,tube,93,-37,17,224,{action:'top',magY:29,handY:-9,charge:[-31,7,-232],throw:35});
body(60,0x38474b,-90,-149,-217,-274,42,33,open,70,1,16,224,{heelFeed:true,magY:-164,handY:-21,charge:[-31,22,47],throw:34});
body(61,0x54574f,-114,-178,-234,-321,40,29,open,68,-5,17,225,{heelFeed:true,magY:-149,handY:-6,charge:[-37,16,-122],throw:40});
body(62,0x565b4c,-126,-235,-323,-405,-224,33,tube,76,-8,17,230,{action:'helix',magY:-44,handY:-38,charge:[46,3,-24],throw:43});
body(63,0x484340,-98,-153,-184,-365,41,26,open,66,0,17,228,{heelFeed:true,magY:-164,handY:-6,charge:[-33,13,-85],throw:28});
body(64,0x796447,-143,-235,-314,-407,-84,33,tube,76,-16,18,234,{charge:[-41,17,46],throw:39});
body(65,0x4f514c,-158,-258,-318,-508,-111,33,open,77,-8,19,254,{action:'drum',magX:-31,magY:-131,handY:-21,charge:[45,16,-54]});
body(66,0x666956,-126,-213,-306,-422,39,36,open,78,-22,18,238,{heelFeed:true,magY:-144,handY:-8,charge:[-43,7,-87]});

body(67,0x444d47,-151,-304,-413,-754,-87,33,scope,83,83,23,173,{charge:[45,3,-49],handY:-4,throw:57,reticle:4});
body(68,0x727375,-172,-306,-438,-706,-101,40,scope,91,96,24,187,{charge:[52,3,-68],handY:-13,throw:61,reticle:5});
body(69,0x595f5d,-141,-281,-388,-638,-78,32,scope,78,72,21,162,{charge:[45,5,-41],handY:-11,throw:51,reticle:6});
body(70,0x4b5a54,-146,-253,-328,-623,-84,32,scope,83,97,24,178,{charge:[44,3,-15],throw:48,reticle:4});
body(71,0x908468,-183,-320,-478,-758,-106,40,scope,94,103,25,185,{charge:[-41,8,-89],throw:61,reticle:5});
body(72,0x96805f,-181,-341,-494,-851,-105,38,scope,92,97,24,184,{charge:[-42,15,54],throw:59,reticle:6});
body(73,0x536349,-159,-305,-388,-744,-86,34,scope,89,108,25,182,{action:'bolt',handY:-14,throw:95,hiltZ:51,reticle:1});
body(74,0x505653,-233,-359,-587,-987,-134,45,scope,105,127,28,210,{heavy:true,charge:[64,8,-53],throw:96,handY:-11,reticle:3});
body(75,0x6e7848,-178,-315,-468,-823,-91,38,scope,96,106,26,194,{action:'bolt',handY:-11,throw:111,hiltZ:65,reticle:2});
body(76,0x92805f,-184,-331,-494,-807,-98,39,scope,97,122,27,204,{action:'bolt',handY:-8,throw:107,hiltZ:61,reticle:1});
body(77,0x636954,-170,-309,-447,-781,-96,37,scope,92,91,24,173,{action:'bolt',handY:-14,throw:99,hiltZ:55,reticle:5});
body(78,0x63666a,-123,-252,-384,-673,158,49,scope,107,116,28,204,{action:'bolt',handY:-11,throw:97,hiltZ:124,reticle:2});
body(79,0x837766,-224,-367,-601,-995,-129,45,scope,114,144,32,225,{action:'bolt',handY:-15,throw:125,hiltZ:69,reticle:3});

body(80,0x474d4e,-143,-301,-422,-672,-96,30,open,65,13,17,232,{action:'pump',magY:-56,handY:-21,throw:62});
body(81,0x586166,-161,-315,-447,-662,-97,32,tube,71,2,17,238,{action:'tubeLoad',magY:-57,handY:-19,charge:[46,2,-46],throw:54});
body(82,0x424b4b,-176,-289,-411,-561,-106,43,open,85,7,20,251,{action:'drum',magX:-35,magY:-144,charge:[-45,22,-98],throw:63});
body(83,0x525852,-179,-291,-423,-604,-109,36,open,79,-16,19,247,{charge:[48,4,-28],throw:57});
body(84,0x746d4f,-102,-263,-380,-498,-43,44,open,86,-14,18,255,{action:'pump',handY:-21,magY:-64,throw:53});
body(85,0x595c5a,-139,-259,-354,-479,-91,31,open,66,8,16,239,{action:'pump',magY:-56,handY:-18,throw:57});
body(86,0x7f6750,-164,-299,-404,-610,-98,36,tube,78,15,20,246,{charge:[-44,5,-27],handY:-8,throw:52});
body(87,0x796f56,-200,-308,-432,-611,-113,46,tube,92,14,21,262,{action:'belt',magY:-108,magX:-55,handY:-10,charge:[54,3,-6],throw:73,hingeY:22,hingeZ:-189});
body(88,0x53594e,-216,-338,-494,-811,-124,49,open,95,21,21,272,{action:'belt',magY:-122,magX:-51,handY:-16,charge:[55,2,-26],throw:81,hingeY:23,hingeZ:-204});
body(89,0x484e4d,-198,-336,-504,-747,-116,44,tube,92,13,21,268,{action:'belt',magY:-110,magX:-48,handY:-12,charge:[56,4,-7],throw:73,hingeY:22,hingeZ:-189});
body(90,0x54594f,-203,-315,-441,-721,-116,45,open,90,27,21,259,{action:'belt',magY:-118,magX:-51,handY:-9,charge:[51,5,-14],throw:67,hingeY:22,hingeZ:-194});
body(91,0x4b5449,-178,-315,-437,-698,-106,37,tube,84,9,21,246,{action:'drum',magX:-29,magY:-132,charge:[43,5,-13],throw:53});
body(92,0x4d5b53,-177,-329,-477,-659,-99,37,tube,86,23,21,257,{charge:[-41,17,47],throw:54});
body(93,0x485259,-135,-10,-135,-157,35,20,open,46,44,12,260,{muzzleY:2,magY:-134,throw:31});
body(94,0x767a78,-146,-10,-146,-176,34,23,open,49,41,13,257,{muzzleY:2,magY:-137,throw:35});
body(95,0xa9aba5,-135,-10,-140,-164,35,21,open,49,40,13,253,{muzzleY:2,magY:-139,throw:34});
body(96,0x465453,-146,-10,-149,-333,37,24,open,51,40,13,265,{muzzleY:2,magY:-139,throw:41});
body(97,0x465251,-141,-10,-153,-183,45,22,open,48,44,13,249,{muzzleY:2,magY:-178,throw:33});
body(98,0x5d6466,-86,-10,-247,-269,-43,28,tube,59,-7,14,237,{muzzleY:3,magY:-11,action:'revolver',cylinderY:-11,cylinderZ:-43,slideSight:false});
body(99,0x827769,-144,-10,-145,-177,33,20,open,47,47,13,255,{muzzleY:2,magY:-147,throw:35});
export const seriesSpecs=specs;
export function makeSeries(id,parts,model,helpers){
  const m=paint(model.base),n=model.proto;
  if(n!==5&&id!==43)helpers.grip(parts.body,n,m);
  if(id===43)importedM4(parts,helpers);
  else if(n===5)sidearm(id,parts,model,helpers,m);
  else if(n===1)compactWeapon(id,parts,model,helpers,m);
  else if(n===2)longRange(id,parts,model,helpers,m);
  else if(n===3||n===4)supportWeapon(id,parts,model,helpers,m);
  else serviceRifle(id,parts,model,helpers,m);
  if(!model.skipOptic)fieldSight(parts.optic,id,model,helpers,m);
}
