import assert from 'node:assert/strict';
import {ArmyGame} from '../app/game/engine.ts';
const g=Object.create(ArmyGame.prototype);
for(let tier=0;tier<5;tier++){
 const blue=g.soldier(0xdf5744,false,tier,'blue',5,4,true),orange=g.soldier(0xdf5744,false,tier,'red',5,4,true);
 assert.notEqual(blue.getObjectByName('uniform').material.color.getHex(),orange.getObjectByName('uniform').material.color.getHex());
 assert.equal(blue.userData.armyTier,tier);assert.equal(orange.userData.armyTier,tier);assert.equal(blue.userData.armor,5);assert.equal(orange.userData.armor,5);
 assert(blue.getObjectByName('weapon-4'));assert(orange.getObjectByName('weapon-4'));
 if(tier>=2){assert(blue.getObjectByName('camo-pattern'));assert(orange.getObjectByName('camo-pattern'));}
}
const offline=g.soldier(0xdf5744,false,0,'blue',0,0,false);assert.equal(offline.getObjectByName('uniform').material.color.getHex(),0xdf5744);
console.log('Passed distinct online kits at all 5 army ranks, retained camo, armor and weapons, and unchanged offline army colour.');
