import {armors} from './armor.mjs';
import {weapons} from './catalog.mjs';
export const allTools=[0,1,2,3,4];
export function ownedArmors(p){
 const values=Array.isArray(p.armors)?p.armors:Array.from({length:Math.max(0,Math.min(armors.length-1,p.armor||0))+1},(_,i)=>i);
 return [...new Set([0,...values,p.armor||0])].filter(n=>Number.isInteger(n)&&n>=0&&n<armors.length).sort((a,b)=>a-b);
}
export function normalizeLoadout(p){
 return {...p,armors:ownedArmors(p),deployedSize:Math.max(1,Math.min(p.size,Number.isInteger(p.deployedSize)?p.deployedSize:p.size)),tools:Array.isArray(p.tools)?[...new Set(p.tools)].filter(n=>allTools.includes(n)):allTools.slice()};
}
export function battleProfile(p){const ready=normalizeLoadout(p);return {...ready,size:ready.deployedSize};}
export function validLoadout(p,b){return Number.isInteger(b.size)&&b.size>=1&&b.size<=p.size&&Number.isInteger(b.weapon)&&b.weapon>=0&&b.weapon<weapons.length&&p.weapons.includes(b.weapon)&&Number.isInteger(b.armor)&&ownedArmors(p).includes(b.armor)&&Array.isArray(b.tools)&&b.tools.length<=5&&b.tools.every(n=>Number.isInteger(n)&&allTools.includes(n))&&new Set(b.tools).size===b.tools.length;}
