export const armors = [
 {name:'No armor',price:0,block:0,color:0x667957},
 {name:'Leather',price:3000,block:.1,color:0x9a663d},
 {name:'Rock',price:7000,block:.2,color:0x8f9695},
 {name:'Iron',price:12000,block:.3,color:0xa7bbc5},
 {name:'Steel',price:20000,block:.4,color:0x596f84},
 {name:'Emerald',price:35000,block:.5,color:0x28ad79},
 {name:'Sapphire',price:50000,block:.55,color:0x3866c7},
 {name:'Ruby',price:70000,block:.60,color:0xc54058},
 {name:'Diamond',price:95000,block:.65,color:0x8cdce6},
 {name:'Titanium',price:125000,block:.70,color:0x929fb7},
 {name:'Obsidian',price:160000,block:.74,color:0x514669},
 {name:'Plasma',price:200000,block:.78,color:0x54d4c9},
 {name:'Dragon',price:250000,block:.82,color:0xc76436},
 {name:'Cosmic',price:310000,block:.85,color:0x9063c2},
 {name:'Star',price:380000,block:.88,color:0xb5d6ee},
 {name:'Infinity',price:460000,block:.90,color:0xe9c965},
];
export function armorInfo(level=0){return armors[Math.max(0,Math.min(armors.length-1,Math.floor(level)))]||armors[0];}
export function armorHit(damage,level=0){return damage*(1-armorInfo(level).block);}
