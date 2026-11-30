import assert from 'node:assert/strict';
import * as T from 'three';
import {ArmyGame} from '../app/game/engine.ts';
import {teams} from '../app/game/teams.mjs';
function game(){const g=Object.create(ArmyGame.prototype);Object.assign(g,{scene:new T.Scene(),units:[],unitMeshes:new Map(),pieceMeshes:new Map(),obstacles:[],pieces:[],fx:[],input:{yaw:0},remote:{autoAim:false},autoAim:false,team:'blue',id:1000,rivalEase:1,time:0,burst(){},updateMeshes(){},onEnd(w){this.ended=w;}});return g;}
const players=teams.map((t,slot)=>({slot,profile:{size:[5,15,55,10000,125][slot],tier:slot,weapon:slot,armor:slot+1,ammo:slot,tools:slot===2?[2,4]:[0,1,2,3,4]}}));
const g=game();g.startRoom(players[0].profile,players,0,undefined,true);
assert.equal(g.team,'blue');assert.equal(g.isGuest,false);assert.equal(g.units.length,80);
for(const {slot,profile:p} of players){const units=g.units.filter(u=>u.team===teams[slot].id);assert.equal(units.reduce((n,u)=>n+u.weight,0),p.size);assert(units.every(u=>u.weapon===p.weapon&&u.armor===p.armor&&u.hp===100+p.tier*25));assert.equal(units.filter(u=>u.leader).length,1);}
const colors=players.map(({slot,profile:p})=>g.soldier(0xdf5744,false,p.tier,teams[slot].id,p.armor,p.weapon,true).getObjectByName('uniform').material.color.getHex());assert.equal(new Set(colors).size,5);
const leader=g.units.find(u=>u.team==='green'&&u.leader);leader.x=0;leader.z=0;leader.yaw=0;
g.roomBuild('green',0);assert.equal(g.pieces.length,0);g.roomBuild('green',2);assert.equal(g.pieces.length,1);assert.equal(g.roomResources.green.builds,39);assert.equal(g.roomResources.blue.builds,40);
g.pieces=[];g.roomInputs={};g.setRoomInputs([{slot:2,input:{x:10,z:-10,yaw:1,shoot:true,seq:2,build:4}}]);assert.equal(g.roomInputs.green.x,1);assert.equal(g.roomInputs.green.z,-1);
const gold=game();gold.startRoom(players[4].profile,players,4,undefined,false);assert.equal(gold.team,'gold');assert.equal(gold.units.length,0);gold.receive(g.snapshot());assert.equal(gold.units.length,80);assert.equal(gold.profile.weapon,4);assert.equal(gold.ammo,g.roomResources.gold.ammo);
g.setRoomInputs([{slot:1,left:true}]);assert(g.units.filter(u=>u.team==='red').every(u=>u.hp===0));
for(const u of g.units)if(u.team!=='purple')u.hp=0;g.tickRoom(.016);assert.equal(g.ended,'purple');
console.log('Passed five own army sizes/ranks/guns/armor, five distinct kits, separate tools and resources, bounded inputs, guest sync, leaving and last army standing.');
