import assert from 'node:assert/strict';
import * as T from 'three';
import {ArmyGame,weapons} from '../app/game/engine.ts';
import {coverLayout,coverHit,insideCover} from '../app/game/cover.mjs';
const layout=coverLayout();assert.equal(layout.length,50);
for(const o of layout){assert(o.h>1.45);assert(layout.some(v=>v.x===-o.x&&v.z===-o.z&&v.kind===o.kind));}
const box={x:0,z:0,w:5,d:2,h:2.5,yaw:0,r:3,kind:'crate'};
assert(coverHit(box,new T.Vector3(0,1.45,6),new T.Vector3(0,1.45,-6))!==null);
assert.equal(coverHit(box,new T.Vector3(4,1.45,6),new T.Vector3(4,1.45,-6)),null);
assert.equal(coverHit(box,new T.Vector3(0,4,6),new T.Vector3(0,4,-6)),null);
assert(coverHit({...box,yaw:Math.PI/2},new T.Vector3(6,1.45,0),new T.Vector3(-6,1.45,0))!==null);
function unit(team,z){return {id:team==='blue'?1:101,team,x:0,z,hp:100,max:100,weight:1,yaw:team==='blue'?0:Math.PI,cool:0,leader:false,weapon:0};}
function game(){const g=Object.create(ArmyGame.prototype);Object.assign(g,{profile:{tier:0},enemyProfile:{tier:0},units:[unit('blue',6),unit('red',-6)],obstacles:[box],pieces:[],scene:new T.Scene(),fx:[],rivalEase:1,burst(){}});return g;}
const g=game();g.shoot(g.units[0]);assert.equal(g.units[1].hp,100,'crate must protect target');g.shoot(g.units[1]);assert.equal(g.units[0].hp,100,'cover protects both teams');
const trace=g.fx[0].obj.geometry.getAttribute('position');assert(Math.abs(trace.getZ(1)-1)<1e-6,'shot visibly ends on the crate');
for(const u of g.units){u.x=4;u.cool=0;}g.shoot(g.units[0]);assert(g.units[1].hp<100,'step beside cover to hit the target');
const mover=unit('blue',3);g.move(mover,0,-6);assert(mover.z>1,'cannot walk through a crate');
const wall={...box,w:.5,d:8};g.obstacles=[wall];mover.x=-2;mover.z=0;g.move(mover,4,0);assert(mover.x<0,'cannot tunnel through a thin wall');
// Bot flanks scenery rather than firing into it forever.
const flank=game();let fired=0;flank.shoot=()=>fired++;const bot=flank.units[0];for(let i=0;i<200;i++)flank.tickBot(bot,.05);assert(fired>0,'bot eventually gets a clear shot');assert(!insideCover(box,bot.x,bot.z,.4));
// Easier bot-only matches: reduced hits and longer gaps. Online remains equal.
const base=game();base.obstacles=[];base.shoot(base.units[1]);const baseDamage=100-base.units[0].hp,baseDelay=base.units[1].cool;
const easy=game();easy.obstacles=[];easy.rivalEase=.85;easy.shoot(easy.units[1]);assert(Math.abs((100-easy.units[0].hp)-baseDamage*.85)<1e-8);assert(easy.units[1].cool>baseDelay);
const retry=game();retry.obstacles=[];retry.rivalEase=.85*.9;retry.shoot(retry.units[1]);assert(100-retry.units[0].hp<100-easy.units[0].hp);assert(retry.units[1].cool>easy.units[1].cool);
const online=game();online.obstacles=[];online.enemyProfile.human=true;online.rivalEase=.2;online.shoot(online.units[1]);assert.equal(100-online.units[0].hp,baseDamage);assert.equal(online.units[1].cool,baseDelay);
// Actual game start applies the mode's assistance and avoids scenery spawns.
for(const [enemy,expected] of [[{human:false,retryEase:.8},.68],[{human:true},1]]){
 const started=game();Object.assign(started,{unitMeshes:new Map(),pieceMeshes:new Map(),id:1000,updateMeshes(){}});
 started.obstacles=layout;const profile={size:60,tier:0,weapon:0,ammo:0};started.start(profile,{...profile,...enemy});assert(Math.abs(started.rivalEase-expected)<1e-8);assert(started.units.every(u=>!started.blockedAt(u.x,u.z)));
}
console.log('Passed 50 paired covers, 3D shot blocking, side shots, wall collision, bot flanking, softer rivals, easier retries, online fairness and safe spawns.');
