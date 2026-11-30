const gun=(name,damage,rate,ammo,range,price,kind='rifle',color=0x4b6752,effect='shot',knock=0)=>({name,damage,rate,ammo,range,price,kind,color,effect,knock});
// Existing item numbers stay the same so saved armies keep all their gear.
export const weapons=[
 gun('Rifle',18,.38,24,36,0),gun('SMG',20,.27,40,28,5000,'smg',0x526879),gun('Sniper',42,.42,12,75,10000,'sniper',0x4b5d41),gun('Heavy shotgun',60,.4,12,30,18000,'shotgun',0x956a44),gun('Blaster',85,.32,12,40,30000,'energy',0x34728a,'blast',1.2),
 gun('Pump shotgun',90,.30,16,44,45000,'pump',0xa87543),
 gun('Assault rifle',100,.28,32,48,60000,'rifle',0x3e7b65),
 gun('Tactical shotgun',112,.26,36,50,80000,'shotgun',0x59759a),
 gun('Burst rifle',125,.24,40,55,105000,'burst',0x9b6d47),
 gun('Auto shotgun',140,.22,44,58,135000,'auto',0x7c528e),
 gun('Heavy assault rifle',160,.20,48,65,170000,'heavy',0xa05b52),
 gun('Marksman rifle',185,.18,52,80,210000,'sniper',0x568ca1),
 gun('Minigun',215,.16,80,90,260000,'minigun',0x6c788b),
 gun('Plasma rifle',250,.14,84,100,320000,'energy',0x7153b0,'blast',1.5),
 gun('Galaxy cannon',300,.12,96,110,400000,'cannon',0xd3ad4b,'blast',2),
];
export const armyRanks=[
 ['Red Army',0xdf5744],['Blue Army',0x4385c6],['Camo Army',0x66794a],['Air Army',0x709db1],['Elite Army',0x3f5353],
 ['Marine Army',0x287b8c],['Ranger Army',0x437a40],['Commando Army',0x8f6042],['Special Forces Army',0x6c617b],['Armored Army',0x5b7897],['Drone Army',0x348e9a],['Cyber Army',0x7857ac],['Space Army',0x5478cb],['Galaxy Army',0xaa5292],['Titan Army',0xc39a37],
].map(([name,color],level)=>({name:String(name),color:Number(color),price:level*8000,health:100+level*25}));
