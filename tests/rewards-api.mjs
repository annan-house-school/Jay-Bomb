import fs from 'node:fs';
import {weapons,armyRanks} from '../app/game/catalog.mjs';
import * as loadout from '../app/game/loadout.mjs';
import {partyAction} from '../app/api/game/party.mjs';
import {roomAction} from '../app/api/game/rooms.mjs';
import {armors} from '../app/game/armor.mjs';
import ts from 'typescript';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {createCupArmies,normalOpponent,cupRetryEase} from '../app/game/cup.ts';
import {cupRewards,winReward} from '../app/game/rewards.ts';
const sql=new DatabaseSync(':memory:');
for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+file,'utf8').replaceAll('--> statement-breakpoint',''));
const DB={
 prepare(query){return {bind(...args){return {
  async run(){const r=sql.prepare(query).run(...args);return {meta:{changes:Number(r.changes)}};},
  async first(){return sql.prepare(query).get(...args)||null;},
  async all(){return {results:sql.prepare(query).all(...args)};}
 };}};},
 async batch(stmts){sql.exec('BEGIN');try{const r=[];for(const s of stmts)r.push(await s.run());sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}
};
globalThis.__gearTest={weapons,armyRanks};globalThis.__partyTest={partyAction};globalThis.__armyTestLoadout=loadout;globalThis.__armyTestRoom={roomAction};globalThis.__armyTestEnv={DB};globalThis.__armyTestArmor={armors};globalThis.__armyTestRewards={winReward};globalThis.__armyTestCup={createCupArmies,normalOpponent,cupRetryEase};
const source=fs.readFileSync('app/api/game/route.ts','utf8')
 .replace("import {weapons,armyRanks} from '../../game/catalog.mjs';",'const {weapons,armyRanks}=globalThis.__gearTest;')
 .replace("import {partyAction} from './party.mjs';",'const {partyAction}=globalThis.__partyTest;')
 .replace("import {normalizeLoadout,battleProfile,validLoadout} from '../../game/loadout.mjs';",'const {normalizeLoadout,battleProfile,validLoadout}=globalThis.__armyTestLoadout;')
 .replace("import {roomAction} from './rooms.mjs';",'const {roomAction}=globalThis.__armyTestRoom;')
 .replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__armyTestEnv;')
 .replace("import { armors } from '../../game/armor.mjs';",'const {armors}=globalThis.__armyTestArmor;')
 .replace("import { winReward } from '../../game/rewards';",'const {winReward}=globalThis.__armyTestRewards;')
 .replace("import { createCupArmies, normalOpponent, cupRetryEase } from '../../game/cup';",'const {createCupArmies,normalOpponent,cupRetryEase}=globalThis.__armyTestCup;');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {POST}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
async function api(id,action,data={}){return (await POST(new Request('http://test/api/game',{method:'POST',headers:{'Content-Type':'application/json','x-player':id},body:JSON.stringify({action,...data})}))).json();}
const player=crypto.randomUUID();let total=0;
for(let round=0;round<4;round++){
 const match=await api(player,'create',{mode:'cup'});assert.equal(match.reward,cupRewards[round]);
 await api(player,'sync',{room:match.room,state:{winner:'blue',reward:999999,profile:{cup:3}}});
 const result=await api(player,'claim',{room:match.room});total+=cupRewards[round];
 assert.equal(result.reward,cupRewards[round]);assert.equal(result.profile.coins,total);assert.equal(result.profile.cup,round+1);
 const again=await api(player,'claim',{room:match.room});assert.equal(again.profile.coins,total);assert.equal(again.profile.cup,round+1);assert.equal(again.reward,cupRewards[round]);
}
assert.equal(total,50000);assert.equal((await api(player,'profile')).profile.trophies,1);
assert((await api(player,'create',{mode:'cup'})).error);
await api(player,'newcup');assert.equal((await api(player,'create',{mode:'cup'})).reward,5000);
const solo=await api(player,'create',{mode:'solo'});assert.equal(solo.reward,5000);
await api(player,'sync',{room:solo.room,state:{winner:'red'}});const lost=await api(player,'claim',{room:solo.room});assert.equal(lost.reward,0);assert.equal(lost.profile.coins,total);
// Existing matches retain their old promised 5,000 reward after migration.
const legacy=crypto.randomUUID();await api(legacy,'profile');
sql.prepare('INSERT INTO matches (id,host,mode,state,updated) VALUES (?,?,?,?,?)').run('OLDMATCH',legacy,'cup',JSON.stringify({winner:'blue'}),Date.now());
assert.equal((await api(legacy,'claim',{room:'OLDMATCH'})).reward,5000);
console.log('Passed cup rewards 5k/10k/15k/20k, saved totals, no double pay, no client reward spoof, losses, replay reset, trophy, and old-match compatibility.');

// Normal matches mirror the current army size for both small and capped armies.
const fixed=crypto.randomUUID();await api(fixed,'profile');
function editProfile(id,patch){const p=JSON.parse(sql.prepare('SELECT data FROM players WHERE id=?').get(id).data);sql.prepare('UPDATE players SET data=? WHERE id=?').run(JSON.stringify({...p,...(patch.size!==undefined&&patch.deployedSize===undefined?{deployedSize:patch.size}:{}),...patch}),id);}
for(const size of [5,15,55,10000]){editProfile(fixed,{size,wins:80});const match=await api(fixed,'create',{mode:'solo'});assert.equal(match.opponent.size,size);}
editProfile(fixed,{size:15,coins:100000,tier:0});await api(fixed,'newcup');
let current=await api(fixed,'create',{mode:'cup'});const locked=structuredClone(current.profile.cupArmies);assert.deepEqual(locked.map(o=>o.size),[12,15,18,21]);
await api(fixed,'sync',{room:current.room,state:{winner:'red'}});await api(fixed,'claim',{room:current.room});
await api(fixed,'buy',{item:'size'});await api(fixed,'buy',{item:'tier'});await api(fixed,'buy',{item:'ammo'});await api(fixed,'buy',{item:'weapon',index:2});await api(fixed,'equip',{index:2});
current=await api(fixed,'create',{mode:'cup'});assert.equal(current.profile.size,25);assert.equal(current.profile.tier,1);assert.deepEqual(current.opponent,{...locked[0],retryEase:.9});assert.deepEqual(current.profile.cupArmies,locked);
// A reload and later round also keep the original cup's opponents.
assert.deepEqual((await api(fixed,'profile')).profile.cupArmies,locked);
await api(fixed,'sync',{room:current.room,state:{winner:'blue'}});await api(fixed,'claim',{room:current.room});
await api(fixed,'buy',{item:'size'});current=await api(fixed,'create',{mode:'cup'});assert.deepEqual(current.opponent,{...locked[1],retryEase:1});assert.equal(current.profile.size,35);
await api(fixed,'loadout',{size:35,weapon:2,armor:0,tools:[0,2,4]});await api(fixed,'newcup');current=await api(fixed,'create',{mode:'cup'});assert.equal(current.profile.cup,0);assert.deepEqual(current.profile.cupArmies,createCupArmies(35));assert.notDeepEqual(current.profile.cupArmies,locked);
// Old saves acquire their snapshot once, preserving their existing round.
const oldSave=crypto.randomUUID();await api(oldSave,'profile');editProfile(oldSave,{size:55,cup:2});
const continued=await api(oldSave,'create',{mode:'cup'});assert.equal(continued.profile.cup,2);assert.deepEqual(continued.opponent,{...createCupArmies(55)[2],retryEase:1});
console.log('Passed equal normal armies, loss + troop/rank/ammo/weapon upgrades, saved frozen cup across reload and rounds, new cup refresh, and legacy saves.');

// Restarting after a final defeat returns to round one without losing earned gear.
editProfile(fixed,{cup:3,coins:12345,trophies:2});
const finalMatch=await api(fixed,'create',{mode:'cup'});
await api(fixed,'sync',{room:finalMatch.room,state:{winner:'red'}});await api(fixed,'claim',{room:finalMatch.room});
const beforeRestart=(await api(fixed,'profile')).profile;
const restarted=(await api(fixed,'newcup')).profile;
assert.equal(restarted.cup,0);
for(const field of ['coins','size','tier','weapons','weapon','ammo','wins','trophies'])assert.deepEqual(restarted[field],beforeRestart[field],field+' must be kept');
const firstRound=await api(fixed,'create',{mode:'cup'});assert.equal(firstRound.reward,5000);assert.deepEqual(firstRound.opponent,{...createCupArmies(restarted.deployedSize)[0],retryEase:1});
console.log('Passed restart after final loss: first round restored; coins, troop count, rank, weapons, ammo and trophies kept.');

// Retry help is saved once per loss, grows after further losses, and resets per cup.
const retryPlayer=crypto.randomUUID();await api(retryPlayer,'profile');
let retryMatch=await api(retryPlayer,'create',{mode:'cup'});assert.equal(retryMatch.opponent.retryEase,1);
for(let attempt=1;attempt<=3;attempt++){
 await api(retryPlayer,'sync',{room:retryMatch.room,state:{winner:'red',cupMeta:{cupId:'fake',round:3}}});
 await api(retryPlayer,'claim',{room:retryMatch.room});await api(retryPlayer,'claim',{room:retryMatch.room});
 assert.equal((await api(retryPlayer,'profile')).profile.cupLosses[0],attempt);
 retryMatch=await api(retryPlayer,'create',{mode:'cup'});assert.equal(retryMatch.opponent.retryEase,cupRetryEase(attempt));
}
await api(retryPlayer,'sync',{room:retryMatch.room,state:{winner:'blue'}});await api(retryPlayer,'claim',{room:retryMatch.room});
assert.equal((await api(retryPlayer,'create',{mode:'cup'})).opponent.retryEase,1);
await api(retryPlayer,'newcup');const resetRetry=await api(retryPlayer,'create',{mode:'cup'});assert.equal(resetRetry.opponent.retryEase,1);assert.deepEqual(resetRetry.profile.cupLosses,[0,0,0,0]);
assert.equal(cupRetryEase(100),.55);
console.log('Passed progressive retry help, persistence, duplicate-loss protection, protected round metadata, next-round reset and new-cup reset.');

const armored=crypto.randomUUID();assert.equal((await api(armored,'profile')).profile.armor,0);
assert((await api(armored,'buy',{item:'armor',index:1})).error);editProfile(armored,{coins:100000,size:55});
let armorBalance=100000;
for(let index=1;index<6;index++){
 const bought=await api(armored,'buy',{item:'armor',index});armorBalance-=armors[index].price;assert.equal(bought.profile.coins,armorBalance);assert.equal(bought.profile.armor,index);assert.equal(bought.profile.size,55);assert(armors[index].price>armors[index-1].price);
 assert((await api(armored,'buy',{item:'armor',index})).error);
}
assert.equal((await api(armored,'profile')).profile.armor,5);await api(armored,'buy',{item:'size'});assert.equal((await api(armored,'profile')).profile.armor,5);assert.equal((await api(armored,'newcup')).profile.armor,5);
console.log('Passed armor prices, coin deductions, no duplicate buys, saved whole-army protection, later recruits, and cup restart.');

const gunBuyer=crypto.randomUUID();await api(gunBuyer,'profile');editProfile(gunBuyer,{coins:100000,size:55});
for(let index=1;index<5;index++){const bought=await api(gunBuyer,'buy',{item:'weapon',index});assert.equal(bought.profile.weapon,index);assert(bought.profile.weapons.includes(index));}
assert.equal((await api(gunBuyer,'profile')).profile.weapon,4);assert.equal((await api(gunBuyer,'newcup')).profile.weapon,4);
console.log('Passed auto-equipping each purchased gun for the whole team and preserving it across saves/cups.');

// Owned troops stay at camp until the player adds them. Gear must be owned.
const managed=crypto.randomUUID();await api(managed,'profile');editProfile(managed,{coins:100000});
let more=await api(managed,'buy',{item:'size'});assert.equal(more.profile.size,15);assert.equal(more.profile.deployedSize,5);
assert((await api(managed,'loadout',{size:16,weapon:0,armor:0,tools:[]})).error);
assert((await api(managed,'loadout',{size:5,weapon:4,armor:0,tools:[]})).error);
assert((await api(managed,'loadout',{size:5,weapon:0,armor:5,tools:[]})).error);
await api(managed,'buy',{item:'weapon',index:4});await api(managed,'buy',{item:'armor',index:3});
const chosen=await api(managed,'loadout',{size:12,weapon:0,armor:0,tools:[0,2,4]});
assert.equal(chosen.profile.size,15);assert.equal(chosen.profile.deployedSize,12);assert.equal(chosen.profile.coins,56000);
const selected=await api(managed,'create',{mode:'solo'});assert.equal(selected.battleProfile.size,12);assert.equal(selected.opponent.size,12);assert.deepEqual(selected.battleProfile.tools,[0,2,4]);
assert.deepEqual((await api(managed,'profile')).profile.armors,[0,3]);
assert((await api(managed,'loadout',{size:5,weapon:0,armor:0,tools:[0,0]})).error);
console.log('Passed own troop reserves, add/remove without loss, owned gear choices, saved tools, and equal normal-match counts.');

// Five friends bring five separate owned armies, not a shared team choice.
const friends=Array.from({length:6},()=>crypto.randomUUID());
for(let i=0;i<6;i++){await api(friends[i],'profile');editProfile(friends[i],{size:5+i*10,deployedSize:3+i,tier:i%5,weapons:[0,i%5],weapon:i%5,armor:i%6,armors:[0,i%6]});}
const host=await api(friends[0],'create',{mode:'room',arena:'snow'});assert.equal(host.roomInfo.phase,'lobby');const codeRoom=host.room;
for(let i=1;i<5;i++){const joined=await api(friends[i],'join',{room:codeRoom});assert.equal(joined.roomInfo.ownSlot,i);assert.equal(joined.battleProfile.size,3+i);assert.equal(joined.battleProfile.weapon,i%5);assert.equal(joined.battleProfile.tier,i%5);}
assert((await api(friends[5],'join',{room:codeRoom})).error);
assert((await api(friends[0],'roomStart',{room:codeRoom})).error);
for(let i=0;i<5;i++)await api(friends[i],'roomReady',{room:codeRoom,ready:true});
assert((await api(friends[1],'roomStart',{room:codeRoom})).error);
const countdown=await api(friends[0],'roomStart',{room:codeRoom});assert.equal(countdown.roomInfo.phase,'countdown');assert.equal(countdown.roomInfo.startAt-countdown.roomInfo.serverNow,5000);assert.equal(countdown.roomInfo.arena,'snow');
assert(!JSON.stringify(countdown).includes(friends[0]));assert(!JSON.stringify(countdown).includes(friends[1]));
assert((await api(friends[2],'roomReady',{room:codeRoom,ready:false})).error);
assert((await api(friends[5],'join',{room:codeRoom})).error);
sql.prepare('UPDATE rooms SET start_at=? WHERE id=?').run(Date.now()-1,codeRoom);
const started=await api(friends[0],'sync',{room:codeRoom,input:{x:1,z:0,yaw:1}});assert.equal(started.roomInfo.phase,'battle');
await api(friends[3],'sync',{room:codeRoom,input:{x:.5,yaw:2,shoot:true}});
const controls=await api(friends[0],'sync',{room:codeRoom});assert.equal(controls.inputs.find(p=>p.slot===3).input.shoot,true);
await api(friends[2],'leave',{room:codeRoom});assert((await api(friends[0],'sync',{room:codeRoom})).inputs.find(p=>p.slot===2).left);
// Gold wins and gets exactly one reward; host and all other armies lose.
await api(friends[0],'sync',{room:codeRoom,state:{units:[],winner:'gold'}});
const goldWin=await api(friends[4],'claim',{room:codeRoom});assert.equal(goldWin.reward,5000);assert.equal(goldWin.profile.coins,5000);
assert.equal((await api(friends[4],'claim',{room:codeRoom})).profile.coins,5000);
assert.equal((await api(friends[0],'claim',{room:codeRoom})).reward,0);
await api(friends[0],'sync',{room:codeRoom,state:{units:[],winner:''}});
assert.equal((await api(friends[1],'sync',{room:codeRoom})).roomInfo.phase,'ended');
const host2=await api(friends[0],'create',{mode:'room'});await api(friends[1],'join',{room:host2.room});for(let i=0;i<2;i++)await api(friends[i],'roomReady',{room:host2.room,ready:true});await api(friends[0],'roomStart',{room:host2.room});await api(friends[1],'leave',{room:host2.room});assert.equal((await api(friends[0],'sync',{room:host2.room})).roomInfo.phase,'lobby');
console.log('Passed five own armies, full-room limit, ready checks, host-only start, shared 5s countdown, locked setup, controls, leaving, privacy, any-army win and no double pay.');

// Every new weapon/armor can actually be bought, saved, equipped and brought to a fight.
const collector=crypto.randomUUID();await api(collector,'profile');editProfile(collector,{coins:20000000});
for(let index=1;index<weapons.length;index++){const r=await api(collector,'buy',{item:'weapon',index});assert(!r.error);assert.equal(r.profile.weapon,index);assert(r.profile.weapons.includes(index));}
for(let index=1;index<armors.length;index++){const r=await api(collector,'buy',{item:'armor',index});assert(!r.error);assert.equal(r.profile.armor,index);assert(r.profile.armors.includes(index));}
for(let tier=1;tier<armyRanks.length;tier++){const before=(await api(collector,'profile')).profile;const r=await api(collector,'buy',{item:'tier'});assert.equal(r.profile.tier,tier);assert.equal(before.coins-r.profile.coins,armyRanks[tier].price);}
assert((await api(collector,'buy',{item:'tier'})).error);assert((await api(collector,'buy',{item:'weapon',index:weapons.length})).error);assert((await api(collector,'buy',{item:'armor',index:armors.length})).error);
const kit={size:5,weapon:14,armor:15,tools:[0,2,4]};assert(!(await api(collector,'loadout',kit)).error);const top=await api(collector,'create',{mode:'solo'});assert.equal(top.battleProfile.weapon,14);assert.equal(top.battleProfile.armor,15);assert.equal(top.battleProfile.tier,14);const saved=(await api(collector,'profile')).profile;assert.equal(saved.weapon,14);assert.equal(saved.armor,15);assert.equal(saved.tier,14);
console.log('Passed all 15 weapons, all 15 bought armor tiers, all 15 army levels, growing coin costs, top-tier save/equip/match use and out-of-range buy rejection.');
