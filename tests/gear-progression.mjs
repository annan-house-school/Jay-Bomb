import assert from 'node:assert/strict';
import * as T from 'three';
import {weapons,armyRanks} from '../app/game/catalog.mjs';
import {armors,armorHit} from '../app/game/armor.mjs';
import {ArmyGame} from '../app/game/engine.ts';
assert.equal(weapons.length,15);assert.equal(armyRanks.length,15);assert.equal(armors.length,16);assert.equal(weapons[5].name,'Pump shotgun');assert(weapons.some(w=>w.name==='Assault rifle'));
for(let i=1;i<weapons.length;i++)assert(weapons[i].price>weapons[i-1].price);
for(let i=1;i<armors.length;i++){assert(armors[i].price>armors[i-1].price);assert(armorHit(100,i)<armorHit(100,i-1));}assert(armorHit(100,15)>0);
for(let i=1;i<armyRanks.length;i++){assert(armyRanks[i].price>armyRanks[i-1].price);assert(armyRanks[i].health>armyRanks[i-1].health);}assert.equal(new Set(armyRanks.map(a=>a.color)).size,15);
// Actual shot counts, fire rate and clip reloads: higher-priced guns never take longer.
for(const hp of [100,200,300,450,1000])for(let armor=0;armor<armors.length;armor++){
 let last=Infinity;for(const w of weapons){const shots=Math.ceil(hp/armorHit(w.damage,armor)),time=(shots-1)*w.rate+Math.floor((shots-1)/w.ammo)*1.7;assert(time<=last,`${w.name} slower at HP ${hp}, armor ${armor}`);last=time;}
}
const g=Object.create(ArmyGame.prototype);Object.assign(g,{scene:new T.Scene(),units:[],unitMeshes:new Map(),pieceMeshes:new Map(),obstacles:[],pieces:[],fx:[],updateMeshes(){}});
for(let rank=0;rank<15;rank++){const p={size:10000,tier:rank,weapon:rank,armor:rank+1,ammo:0};g.start(p,p);const units=g.units.filter(u=>u.team==='blue');assert.equal(units.reduce((s,u)=>s+u.weight,0),10000);assert(units.every(u=>u.max===armyRanks[rank].health&&u.weapon===rank&&u.armor===rank+1));const soldier=g.soldier(armyRanks[rank].color,false,rank,'blue',rank+1,rank);assert(soldier.getObjectByName('weapon-'+rank));assert.equal(soldier.getObjectByName('uniform').material.color.getHex(),armyRanks[rank].color);if(rank>=5)assert(soldier.getObjectByName('army-rank-badge'));}
console.log('Passed larger real catalogs, strictly growing prices/protection/health, faster-or-equal kills across all armor, distinct army colors, new 3D gun models, and top gear on every 10,000-troop group.');
