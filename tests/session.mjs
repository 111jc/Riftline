import {localPair,Session,decode,protocol,socketTransport} from '../src/session.js';
import {Vector3} from 'three';
import assert from 'node:assert/strict';
const world={time:12,mode:4,map:4,index:1,yaw:.15,pitch:.1,armor:100,hp:80,field:{revision:4},pos:new Vector3(3.2,0,6),director:{wave:0,points:[0,2],actors:[{id:0,team:1,variant:2,hp:103,pos:new Vector3(7,1,2),yaw:-.7}]},fleet:{cars:[]}};
const local=new Session(world),other=new Session(world);
const [one,two]=localPair(),a=[],b=[];
local.listen(m=>a.push(m));other.listen(m=>b.push(m));local.connect(one,'server',true);other.connect(two,'client');
const input={key:k=>k==='KeyW',tap:k=>k==='KeyG',trigger:true,aim:true,wheel:0,dx:5,dy:2};
other.advance(.02,input);local.advance(.02,input);assert.equal(b.at(-1).type,'snapshot');assert.equal(b.at(-1).payload.actors[0].hp,103);assert.equal(a.at(-1).type,'input');assert.equal(a.at(-1).payload.keys,1);
const last=a.length;
two.send(JSON.stringify(a.at(-1)));two.send('{}');two.send('not-json');assert.equal(a.length,last);assert(!decode(JSON.stringify({v:protocol,seq:12,peer:'bad',type:'input',payload:{}})));
const fake={readyState:1,bufferedAmount:0,send(){this.sent=true},close(){}};
const socket=socketTransport(fake);socket.send('hi');assert(fake.sent);fake.bufferedAmount=300000;assert(!socket.send('hi'));
other.close();assert.equal(a.at(-1).type,'leave');local.close();
console.log('Protocol 2: two local peers, input, snapshot, deduplication, malformed packet and backpressure passed')
