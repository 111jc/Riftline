import {profile,defaults,tunedGun,weapons,save,normalize} from '../src/data.js';
import {cards,daily,order,isActive,topup,claimPass,seasonLevel,draw,equip,entitlement,pool} from '../src/market.js';
import assert from 'node:assert/strict';
const bag=new Map();
globalThis.localStorage={getItem:k=>bag.get(k)??null,setItem:(k,v)=>bag.set(k,v)};
const p=profile();
p.coins=119;assert.equal(draw(p,0),null);assert.equal(p.coins,119);
assert.equal(weapons.length,164);
const legacy=normalize({primary:3,secondary:5,coins:97,skin:[1,0,0,6,0,0],owned:[1,36],kits:[1,2,0,0,0,0]});
assert.equal(legacy.coins,97);assert.equal(legacy.primary,3);assert.equal(legacy.skin[3],6);
assert.equal(legacy.skin[23],0);assert.equal(legacy.kits[1],2);assert.equal(legacy.kits[17],0);
const total=weapons.length*7;
p.coins=total*120+500;
for(let k=0;k<total;k++){
 const it=draw(p,0);
 assert(it.i<weapons.length&&it.i>=0&&it.s>0&&it.s<=7);
 assert(p.owned.includes(it.key));
 assert.equal(p.owned.length,k+1);assert.equal(p.owned.length,new Set(p.owned).size);
 assert.equal(p.coins,(total-1-k)*120+500);
}
assert.equal(draw(p,0),null);assert.equal(p.coins,500);
p.skin[3]=6;p.kits[2]=2;
save(p);assert.deepEqual(p,profile());
for(let i=0;i<weapons.length;i++){
 const normal=tunedGun(i,0);
 assert.equal(normal,weapons[i]);assert(tunedGun(i,2).reload<normal.reload);
 assert(tunedGun(i,1).breach>1);assert(tunedGun(i,1).kick>normal.kick)
}
assert.equal(defaults.owned.length,0);assert.equal(defaults.coins,600);
assert.equal(order(p,'gear',0),'余额不足');
topup(p,648);assert.equal(p.coins,65300);
for(let i=0;i<9;i++)assert.equal(order(p,'gear',i),null);
assert.deepEqual(p.load,[0,1,2]);
assert(!entitlement(p,3));equip(p,2);equip(p,3);assert(entitlement(p,3));
assert.equal(draw(p,1),null);assert.equal(pool(p,2).length,0);
for(let i=0;i<3;i++){
 assert.equal(order(p,'cards',i),null);
 assert(daily(p,i));assert(!daily(p,i));
 if(i!==2){
  const last=p.cards[i]-1;assert.equal(isActive(p,i,last),true);
  assert(daily(p,i,last));assert(!daily(p,i,last+1));
 }else assert(daily(p,i,999999));
}
p.passXP=5700;assert.equal(seasonLevel(p),20);
claimPass(p);assert.equal(p.redeemed.length,20);
assert.equal(order(p,'passes',0),null);claimPass(p);assert.equal(p.redeemed.length,40);
const before=p.coins;claimPass(p);assert.equal(before,p.coins);
assert.deepEqual(p,profile());const extra=structuredClone(defaults);extra.coins=weapons.length*3*340+9*400;
for(let i=0;i<weapons.length*3;i++)assert(draw(extra,2).s>=5);
assert.equal(draw(extra,2),null);for(let i=0;i<9;i++)assert(draw(extra,1).gear);
assert.equal(pool(extra,1).length,0);
console.log('All three case pools, 1148 skins, equipment, daily membership expiry and 40 pass rewards passed.');

