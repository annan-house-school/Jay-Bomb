import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {installedApp,installSteps} from '../app/game/install.mjs';
const manifest=JSON.parse(fs.readFileSync('public/manifest.webmanifest','utf8'));
assert.equal(manifest.display,'standalone');assert.equal(manifest.id,'/');assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.name,'Army Builders');
for(const icon of manifest.icons){const png=fs.readFileSync('public'+icon.src),[w,h]=icon.sizes.split('x').map(Number);assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h);}
assert(manifest.icons.some(i=>i.purpose==='maskable'));assert(installedApp({matchMedia:()=>({matches:true}),navigator:{}}));assert(installedApp({matchMedia:()=>({matches:false}),navigator:{standalone:true}}));assert(!installedApp({matchMedia:()=>({matches:false}),navigator:{}}));
assert(installSteps({userAgent:'iPhone Safari'}).some(s=>s.includes('Share')));assert(installSteps({userAgent:'Macintosh Safari',platform:'MacIntel',maxTouchPoints:5}).some(s=>s.includes('Home Screen')));assert(installSteps({userAgent:'Android Chrome'}).some(s=>s.includes('three-dot')));assert(installSteps({userAgent:'Macintosh Safari'}).some(s=>s.includes('Dock')));assert(installSteps({userAgent:'Chrome'}).some(s=>s.includes('Install')));
const handlers={},cached=[],deleted=[];let networkOK=true,networkCalls=0;
const offline={page:'offline'},context={URL,self:{location:{origin:'https://game.test'},addEventListener:(type,handler)=>handlers[type]=handler,skipWaiting:async()=>{},clients:{claim:async()=>{}}},caches:{open:async()=>({addAll:async list=>cached.push(...list)}),keys:async()=>['army-builders-install-old','another-app-cache'],delete:async key=>deleted.push(key),match:async()=>offline},fetch:async()=>{networkCalls++;if(!networkOK)throw Error('offline');return {page:'live'};}};
vm.runInNewContext(fs.readFileSync('public/sw.js','utf8'),context);
let task;handlers.install({waitUntil:p=>task=p});await task;assert.deepEqual(cached,['/offline.html','/icons/army-192.png']);handlers.activate({waitUntil:p=>task=p});await task;assert.deepEqual(deleted,['army-builders-install-old']);
for(const [method,path] of [['POST','/api/game'],['GET','/api/game'],['GET','/api/voice'],['GET','https://another.test/']]){let intercepted=false;handlers.fetch({request:{method,url:path.startsWith('https:')?path:'https://game.test'+path,mode:'navigate'},respondWith:()=>intercepted=true});assert.equal(intercepted,false);}
let response;handlers.fetch({request:{method:'GET',url:'https://game.test/',mode:'navigate'},respondWith:p=>response=p});assert.equal((await response).page,'live');networkOK=false;handlers.fetch({request:{method:'GET',url:'https://game.test/',mode:'navigate'},respondWith:p=>response=p});assert.equal(await response,offline);assert.equal(networkCalls,2);
console.log('Passed install manifest, real PNG sizes, maskable icon, installed-mode detection, platform steps, offline fallback, cache cleanup and uncached game/voice/save APIs.');
