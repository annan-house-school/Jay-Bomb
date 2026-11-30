import {armyRanks} from '../app/game/catalog.mjs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ArmyGame, weapons } from '../app/game/engine.ts';
const profile=tier=>({tier,size:5,weapon:0,ammo:0});
function unit(team,leader=false){return {id:team==='blue'?1:101,team,x:0,z:team==='blue'?10:-10,hp:10000,max:10000,weight:1,yaw:team==='blue'?0:Math.PI,cool:0,leader,weapon:0};}
function game(tier){const g=Object.create(ArmyGame.prototype);Object.assign(g,{profile:profile(tier),enemyProfile:profile(tier),scene:new THREE.Scene(),pieces:[],fx:[],units:[],reload:0,ammo:24,burst(){},beep(){}});return g;}
// Exercise the real shot logic for every rank and weapon. An AI captain
// must use the same cooldown and damage as an ordinary teammate bot.
for(let tier=0;tier<armyRanks.length;tier++)for(let weapon=0;weapon<weapons.length;weapon++){
 const g=game(tier),blue=unit('blue'),red=unit('red',true);blue.weapon=red.weapon=weapon;blue.z=5;red.z=-5;g.units=[blue,red];
 assert.deepEqual(g.botStats(blue),g.botStats(red));
 g.shoot(blue);const damageBlue=10000-red.hp,delayBlue=blue.cool;
 g.shoot(red);assert.equal(10000-blue.hp,damageBlue);assert.equal(red.cool,delayBlue);assert(damageBlue>0);
 red.leader=false;red.cool=0;blue.hp=10000;g.shoot(red);assert.equal(10000-blue.hp,damageBlue);assert.equal(red.cool,delayBlue);
}
// Same-level bot movement mirrors across the field, including squad leaders.
for(let tier=0;tier<armyRanks.length;tier++){
 const g=game(tier),blue=unit('blue'),red=unit('red',true);blue.z=30;red.z=-30;g.units=[blue,red];
 const moves=[];g.move=(u,x,z)=>moves.push({team:u.team,x,z});g.shoot=()=>{};
 g.tickBot(blue,.1);g.tickBot(red,.1);assert.equal(moves.length,2);assert(Math.abs(moves[0].x+moves[1].x)<1e-10);assert(Math.abs(moves[0].z+moves[1].z)<1e-10);
}
// A distant human leader must not pull a bot away from a rival in range.
{
 const g=game(0),blue=unit('blue'),leader=unit('blue',true),red=unit('red',true);blue.z=0;leader.z=35;leader.id=0;red.z=-20;g.units=[blue,leader,red];
 const moves=[];let fired=false;g.move=(u,x,z)=>moves.push(z);g.shoot=()=>{fired=true;};g.tickBot(blue,.1);assert(fired);assert(moves.every(z=>z<0),'bot must advance towards the rival, not retreat to its leader');
}
console.log('Passed equal bot damage, firing speed and movement at all 15 ranks, all 15 weapons, captain promotion, and nearby-rival engagement.');
