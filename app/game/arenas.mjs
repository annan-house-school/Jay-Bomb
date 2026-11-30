import {coverLayout} from './cover.mjs';
export const arenas = [
 {id:'forest',name:'Forest Camp',hint:'Trees, crates and sandbag walls',ground:0x778566,sky:0xb8c9b1,line:0x849273,crate:0x947347,wall:0x959b85,rock:0x969781,bag:0xa5a078},
 {id:'desert',name:'Desert Ruins',hint:'Sand, old stone walls and ruins',ground:0xd1ad74,sky:0xe8cfa3,line:0xc29c63,crate:0x9b713c,wall:0xc29966,rock:0xb18b5d,bag:0xb5a17a},
 {id:'town',name:'Town Streets',hint:'Roads, buildings and street barriers',ground:0x747d82,sky:0xb2c5d4,line:0x687379,crate:0x6c8091,wall:0xa5a9a4,rock:0x8e969c,bag:0x8c967d},
 {id:'snow',name:'Snow Base',hint:'Snow, ice blocks and a frozen base',ground:0xdbe8ed,sky:0xb8d3e3,line:0xcadbe4,crate:0x7796a4,wall:0xb1cbd8,rock:0x8fbacb,bag:0xb8cbd1},
];
export function arenaInfo(id){return arenas.find(a=>a.id===id)||arenas[0];}
export function cupArena(round){return arenas[Math.max(0,Math.min(3,Math.floor(round)))].id;}
export function arenaCover(id){
 const arena=arenaInfo(id).id;
 return coverLayout().map(o=>{
  if(arena==='desert')return {...o,x:o.z,z:-o.x,yaw:o.yaw+Math.PI/2};
  if(arena==='town'&&o.kind==='rock')return {...o,kind:'building',w:4,d:3.6,h:5.6};
  if(arena==='snow')return {...o,x:-o.z,z:o.x,yaw:o.yaw-Math.PI/2,kind:o.kind==='rock'?'ice':o.kind};
  return o;
 });
}
