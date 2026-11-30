import assert from 'node:assert/strict';
import * as T from 'three';
import {ArmyGame,weapons} from '../app/game/engine.ts';
// Count actual hits plus reload time: higher-priced guns must win sooner.
for(const hp of [100,125,150,175,200,225])for(const armor of [0,.1,.2,.3,.4,.5]){
 let previous=Infinity;
 for(const w of weapons){const shots=Math.ceil(hp/(w.damage*(1-armor)));const ttk=(shots-1)*w.rate+Math.floor((shots-1)/w.ammo)*1.7;assert(ttk<=previous,`${w.name} must not be slower at hp ${hp}, armor ${armor}`);previous=ttk;}
}
function game(){const g=Object.create(ArmyGame.prototype);Object.assign(g,{scene:new T.Scene(),units:[],unitMeshes:new Map(),pieceMeshes:new Map(),pieces:[],obstacles:[],fx:[],time:1,profile:{tier:0},enemyProfile:{tier:0},input:{yaw:0},team:'blue',autoAim:false,rivalEase:1,burst(){},updateMeshes(){}});return g;}
const g=game(),p={size:10000,tier:0,weapon:4,ammo:0,armor:0};g.start(p,{...p,weapon:0});assert(g.units.filter(u=>u.team==='blue').every(u=>u.weapon===4));
const shooter={id:0,team:'blue',x:0,z:6,hp:100,max:100,weight:1,yaw:0,cool:0,leader:true,weapon:4};
const victim={...shooter,id:100,team:'red',z:-6,leader:false};const nearby={...victim,id:101,x:2};const friend={...victim,id:1,team:'blue',x:2.5};
g.units=[shooter,victim,nearby,friend];g.shoot(shooter);assert(victim.hp<100);assert(nearby.hp<100,'blast splashes nearby rivals');assert.equal(friend.hp,100);assert(victim.z<-6,'blast pushes surviving rival back');assert(g.fx.length>=12,'beam, ring and sparks must be visible');
const covered=game();covered.units=[{...shooter,cool:0},{...victim,hp:100}];covered.obstacles=[{x:0,z:0,w:6,d:2,h:3,yaw:0}];covered.shoot(covered.units[0]);assert.equal(covered.units[1].hp,100,'cover still blocks the blaster');
const models=game();for(let i=0;i<5;i++){const mesh=models.weaponMesh(i);assert.equal(mesh.name,'weapon-'+i);assert(mesh.children.length>=2);}
const guest=game();guest.arena=g.arena;guest.receive({...g.snapshot(),units:[],pieces:[],time:1});assert(guest.fx.length>=12,'online guest sees the host blast');const before=guest.fx.length;guest.receive({...g.snapshot(),units:[],pieces:[],time:1});assert.equal(guest.fx.length,before,'online blast is shown only once');
console.log('Passed gun speed progression with armor and reloads, whole-army guns, distinct models, blaster beam/ring/sparks, splash, knockback, friendly safety and cover.');
