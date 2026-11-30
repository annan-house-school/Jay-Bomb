export const teams=[
 {id:'blue',name:'Blue',color:0x347fc5,light:0x5bc7f5,dark:0x214f7c},
 {id:'red',name:'Orange',color:0xd77c35,light:0xffac5a,dark:0x825229},
 {id:'green',name:'Green',color:0x3d9c69,light:0x83e2a9,dark:0x235d40},
 {id:'purple',name:'Purple',color:0x9563bf,light:0xd8adff,dark:0x5d397f},
 {id:'gold',name:'Gold',color:0xc59b31,light:0xffdc6d,dark:0x7a5b20},
];
export function teamInfo(id){return teams.find(t=>t.id===id)||teams[0];}
