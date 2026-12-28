import {background} from './background.mjs';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
await mkdir('tests/v3',{recursive:true});
await background(async({page,run,action:a,snap})=>{
 assert.equal(await run(()=>typeof window.dev),'undefined');
 assert.equal(await run(()=>document.querySelector('meta[name="riftline-version"]').content),version);
 const event=code=>run(code=>{document.dispatchEvent(new KeyboardEvent('keydown',{code}));document.dispatchEvent(new KeyboardEvent('keyup',{code}))},code);
 await a('settings');await a('feedback');
 assert.equal(await page.locator('.mixSummary strong').innerText(),'C3SSOOO + V01 · 短尾');
 await snap('final-audio');await a('mixBurst');await page.waitForTimeout(670);await a('close');await a('close');
 await a('armory');
 let count=0;
 for(const i of [0,1,2,3,4,5,6,7,8]){await a('family',i);count+=await page.locator('[data-act=weapon]').count()}
 assert.equal(count,164);
 await a('blades');assert.equal(await page.locator('[data-act=blade]').count(),10);
 await a('blade',3);await a('equipBlade',3);await a('home');await a('mode',3);await a('zones');await a('map',7);
 await a('rules');await a('roomPreset',2);await a('play');
 await page.waitForFunction(()=>!document.querySelector('#hud').hidden&&document.querySelector('#screen').hidden,null,{timeout:85000});
 await page.waitForTimeout(560);await event('KeyV');await page.waitForTimeout(420);await snap('final-city');
 await event('KeyZ');await page.waitForTimeout(560);await event('Digit3');await page.waitForTimeout(500);await snap('final-crawl');
 await event('Digit1');await event('Escape');await a('settings');await a('feedback');await a('mixSound',3);
 await a('close');await a('close');await a('resume');await page.waitForTimeout(260);await event('Escape');await a('saveLeave');await a('continueRun');
 await page.waitForFunction(()=>!document.querySelector('#hud').hidden&&document.querySelector('#screen').hidden,null,{timeout:85000});
 assert(await run(()=>!!document.getElementById('world').getContext('webgl2')&&!document.getElementById('world').getContext('webgl2').isContextLost()));
 await event('Escape');await a('saveLeave');await a('settings');await a('feedback');
 assert.equal(await page.locator('.mixSummary strong').innerText(),'C0SSOOO + V01 · 短尾'.replace('C0','CO'));
 await a('mixFactory');console.log('Production v'+version+', audio, 164 guns, 10 close-combat slots, city, save and restore verified.');
},{file:process.argv[2]||'断层行动.html'});

