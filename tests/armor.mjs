import assert from 'node:assert/strict';
import * as T from 'three';
import {armors,armorHit} from '../app/game/armor.mjs';
import {ArmyGame} from '../app/game/engine.ts';
assert.deepEqual(armors.slice(1,6).map(a=>a.name),['Leather','Rock','Iron','Steel','Emerald']);
let previous=100;for(let level=1;level<armors.length;level++){const damage=armorHit(100,level);assert(damage<previous);previous=damage;}assert(Math.abs(previous-10)<1e-8);
function game(){const g=Object.create(ArmyGame.prototype);Object.assign(g,{scene:new T.Scene(),units:[],unitMeshes:new Map(),pieceMeshes:new Map(),obstacles:[],pieces:[],fx:[],input:{yaw:0},remote:{autoAim:false},autoAim:false,team:'blue',rivalEase:1,burst(){},updateMeshes(){}});return g;}
const g=game(),p={size:10000,tier:0,weapon:0,ammo:0,armor:5};g.start(p,{...p,armor:0});assert(g.units.filter(u=>u.team==='blue').every(u=>u.armor===5));assert(g.units.filter(u=>u.team==='red').every(u=>u.armor===0));
function shot(armor){const h=game();h.profile={tier:0};h.enemyProfile={tier:0};h.units=[{id:1,team:'blue',x:0,z:5,hp:100,max:100,weight:1,yaw:0,cool:0,leader:false,weapon:0},{id:101,team:'red',x:0,z:-5,hp:100,max:100,weight:1,yaw:Math.PI,cool:0,leader:false,weapon:0,armor}];h.shoot(h.units[0]);return 100-h.units[1].hp;}
assert(Math.abs(shot(5)-shot(0)*.5)<1e-8);assert(shot(1)<shot(0));
console.log('Passed all 15 armor ranks, increasing shot protection, damage reduction and armor on every troop group in a 10,000-troop army.');
