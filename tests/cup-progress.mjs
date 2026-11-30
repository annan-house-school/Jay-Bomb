import assert from 'node:assert/strict';
import {cupOpponent} from '../app/game/cup.ts';
import {weapons} from '../app/game/engine.ts';
for(const size of [5,15,55,500,8000,10000]){
 let previous;
 for(let round=0;round<4;round++){
  const rival=cupOpponent(size,round);
  assert(rival.size>=5&&rival.size<=10000);
  if(previous){
   assert(rival.tier>previous.tier,'each next round has a higher army rank');
   assert(rival.size>=previous.size,'no next round loses troops');
   const power=weapons[rival.weapon].damage/weapons[rival.weapon].rate;
   const oldPower=weapons[previous.weapon].damage/weapons[previous.weapon].rate;
   assert(power>=oldPower,'later weapon must have at least the previous firepower');
  }
  previous=rival;
 }
}
assert.deepEqual([0,1,2,3].map(r=>cupOpponent(5,r).size),[5,7,9,11]);
assert.deepEqual(cupOpponent(15,1),cupOpponent(15,1),'retry stays at its cup round');
assert.deepEqual(cupOpponent(5,9),cupOpponent(5,3));
console.log('Passed: all four cup rounds grow harder, small and capped armies, weapon power, and stable retries.');
