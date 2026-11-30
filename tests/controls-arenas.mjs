import assert from 'node:assert/strict';
import * as T from 'three';
import {ArmyGame} from '../app/game/engine.ts';
import {arenas,arenaCover,arenaInfo,cupArena} from '../app/game/arenas.mjs';
import {stickAxes,turnYaw} from '../app/game/controls.mjs';
assert.equal(arenas.length,4);assert.deepEqual([0,1,2,3].map(cupArena),['forest','desert','town','snow']);
assert.equal(arenaInfo('invalid').id,'forest');
for(const a of arenas){const cover=arenaCover(a.id);assert.equal(cover.length,50);for(const o of cover)assert(cover.some(v=>v.x===-o.x&&v.z===-o.z&&v.kind===o.kind));}
assert(arenaCover('town').some(o=>o.kind==='building'));assert(arenaCover('snow').some(o=>o.kind==='ice'));
assert.notDeepEqual(arenaCover('desert'),arenaCover('forest'));
assert.deepEqual(stickAxes(0,0),{x:0,y:0});assert.deepEqual(stickAxes(80,20,40,true),{x:1,y:0});
assert.deepEqual(stickAxes(-40,0),{x:-1,y:0});assert.deepEqual(stickAxes(0,-40),{x:0,y:-1});
assert(Math.abs(Math.hypot(...Object.values(stickAxes(100,100)))-1)<1e-9);
for(const fps of [30,60,120]){let yaw=0;for(let i=0;i<fps;i++)yaw=turnYaw(yaw,1,1/fps);assert(Math.abs(yaw+2.7)<1e-9);assert.equal(turnYaw(yaw,0,.1),yaw);}
function game(){const g=Object.create(ArmyGame.prototype);Object.assign(g,{scene:new T.Scene(),worldGroup:new T.Group(),arena:'forest',units:[],unitMeshes:new Map(),pieceMeshes:new Map(),pieces:[],obstacles:[],fx:[],profile:{tier:0,weapon:0,ammo:0},enemyProfile:{tier:0},input:{x:0,z:0,yaw:0,shoot:false},remote:{autoAim:true,manualTurn:false},autoAim:true,team:'blue',ammo:24,reload:0,burst(){}});return g;}
// Build and swap all real world geometry without requiring a graphics card.
const world=game();let first;for(const a of arenas){world.setArena(a.id);assert.equal(world.worldGroup.name,'arena-'+a.id);assert.equal(world.scene.children.length,1,'old world must be removed');assert.equal(world.obstacles.length,50);assert(world.worldGroup.children.length>50);if(!first)first=world.worldGroup;}
assert(!world.scene.children.includes(first));assert.equal(world.snapshot().arena,'snow');
// The guest uses the host's map, not its own local map choice.
world.receive({arena:'town',units:[],pieces:[],time:0});assert.equal(world.arena,'town');
// Spawn safety in every real map for the full 10,000-troop representation.
for(const a of arenas){const g=game();g.obstacles=arenaCover(a.id);g.updateMeshes=()=>{};const p={size:10000,tier:0,weapon:0,ammo:0};g.start(p,p);assert(g.units.every(u=>!g.blockedAt(u.x,u.z)));assert.equal(g.units.filter(u=>u.team==='blue').reduce((sum,u)=>sum+u.weight,0),10000);}
// Auto-aim chooses the nearest living visible rival, and ignores friends and cover.
const aim=game();const u={id:0,team:'blue',x:0,z:0,hp:100,max:100,weight:1,yaw:0,cool:0,leader:true,weapon:0};
const close={...u,id:101,team:'red',x:5,z:0,leader:false};const far={...close,id:102,x:0,z:-15};const friend={...u,id:1,x:1};aim.units=[u,friend,far,close];
assert.equal(aim.nearestRival(u).id,101);aim.aimAtNearest(u);assert(Math.abs(u.yaw+Math.PI/2)<1e-8);
u.yaw=0;aim.input.yaw=0;aim.shoot(u,true);assert(close.hp<100,'auto-aim must turn and hit the nearest rival on fire');assert.equal(far.hp,100);
close.hp=0;assert.equal(aim.nearestRival(u).id,102);close.hp=100;
aim.obstacles=[{x:2.5,z:0,w:1,d:3,h:3,yaw:0}];assert.equal(aim.nearestRival(u).id,102);
aim.obstacles=[];aim.pieces=[{id:90,type:0,x:2.5,z:0,yaw:Math.PI/2,hp:220,team:'red'}];assert.equal(aim.nearestRival(u).id,102);
aim.pieces=[];u.cool=0;u.yaw=0;close.hp=100;aim.turnInput=1;aim.shoot(u,true);assert.equal(close.hp,100,'joystick turning must override auto-aim');
// A release from a movement/turn stick cannot stop another finger firing.
aim.drag=true;aim.dragPointer=11;aim.touchFire=true;aim.input.shoot=true;aim.stopPointer({pointerId:22});assert(aim.drag);assert(aim.input.shoot);
aim.stopPointer({pointerId:11});assert(!aim.drag);assert(aim.input.shoot);
aim.keys=new Set(['w']);aim.turnInput=1;aim.touchMove=true;aim.resetInput();assert.equal(aim.turnInput,0);assert.equal(aim.input.shoot,false);assert.equal(aim.input.x,0);assert(!aim.touchMove);
// Real controller turning is frame-rate independent and does not steal touch movement.
const originalNavigator=globalThis.navigator;let axes=[0,0,1,0];Object.defineProperty(globalThis,'navigator',{value:{getGamepads:()=>[{axes,buttons:Array.from({length:16},()=>({pressed:false}))}]},configurable:true});
for(const fps of [30,60,120]){const g=game();Object.assign(g,{padPrev:[],active:true,paused:false,winner:'',turnInput:0});for(let i=0;i<fps;i++)g.gamepad(1/fps);assert(Math.abs(g.input.yaw+2.7)<1e-8);g.touchMove=true;g.input.x=.8;axes=[1,0,0,0];g.gamepad();assert.equal(g.input.x,.8);axes=[0,0,1,0];}
Object.defineProperty(globalThis,'navigator',{value:originalNavigator,configurable:true});
// Laptop arrow keys turn without strafing, and stop as soon as released.
for(const fps of [30,60,120]){const g=game();Object.assign(g,{keys:new Set(['arrowright']),active:true,paused:false,winner:'',isGuest:true,turnInput:0,padTurn:0,time:0,autoAim:false,gamepad:()=>false,updateMeshes(){}});for(let i=0;i<fps;i++)g.tick(1/fps);assert(Math.abs(g.input.yaw+2.7)<1e-8);assert.equal(g.input.x,0);const yaw=g.input.yaw;g.keys.clear();g.tick(.1);assert.equal(g.input.yaw,yaw);g.keys.add('arrowleft');g.tick(.1);assert(g.input.yaw>yaw);g.paused=true;const pausedYaw=g.input.yaw;g.tick(.1);assert.equal(g.input.yaw,pausedYaw);}
console.log('Passed four real maps and cover, map swaps and online sync, safe spawns, two joystick axes, frame-rate independent turning, auto-aim, manual override and multi-touch release.');
// Real laptop movement uses all four keys, beats stale joystick input, and stops on release.
for(const [key,axis,sign] of [['w','z',-1],['a','x',-1],['s','z',1],['d','x',1]]){
 const g=game();g.updateMeshes=()=>{};const p={size:1,tier:0,weapon:0,ammo:0};g.start(p,p);Object.assign(g,{keys:new Set([key]),gamepad:()=>false,tickBot(){},touchMove:true,turnInput:0,padTurn:0});const me=g.units.find(u=>u.team==='blue'),before={x:me.x,z:me.z};g.tick(.1);assert((me[axis]-before[axis])*sign>0,key+' moves in the shown direction');assert.equal(g.touchMove,false);const stopped={x:me.x,z:me.z};g.keys.clear();g.tick(.1);assert.equal(me.x,stopped.x);assert.equal(me.z,stopped.z);
}
const facing=game();facing.updateMeshes=()=>{};facing.start({size:1,tier:0,weapon:0,ammo:0},{size:1,tier:0,weapon:0,ammo:0});Object.assign(facing,{keys:new Set(['w']),gamepad:()=>false,tickBot(){},turnInput:0,padTurn:0});facing.input.yaw=Math.PI/2;const captain=facing.units.find(u=>u.team==='blue'),startX=captain.x;facing.tick(.1);assert(captain.x<startX,'W follows the new facing direction after a turn');
console.log('Passed W forward, A left, S back, D right, movement relative to the view, keyboard priority over stale touch, and release-to-stop.');
const {controlMode}=await import('../app/game/controls.mjs');
assert.equal(controlMode('auto',5,false),'touch','phone/tablet still gets sticks if a mouse changes hover');assert.equal(controlMode('auto',0,true),'touch');assert.equal(controlMode('auto',0,false),'keys');assert.equal(controlMode('touch',0,false),'touch');assert.equal(controlMode('keys',10,true),'keys');
// Actual stick axes drive movement and turning together, without losing held fire.
const mobile=game();mobile.updateMeshes=()=>{};mobile.start({size:1,tier:0,weapon:0,ammo:0},{size:1,tier:0,weapon:0,ammo:0});Object.assign(mobile,{keys:new Set(),gamepad:()=>false,tickBot(){},touchMove:true,turnInput:1,padTurn:0,touchFire:true,autoAim:false});const mobileAxes=stickAxes(25,-25);mobile.input.x=mobileAxes.x;mobile.input.z=-mobileAxes.y;const troop=mobile.units.find(u=>u.team==='blue'),origin={x:troop.x,z:troop.z};mobile.tick(.1);assert(troop.x!==origin.x&&troop.z!==origin.z);assert(mobile.input.yaw<0);assert(mobile.input.shoot);mobile.turnInput=0;mobile.touchMove=false;mobile.touchFire=false;mobile.keys.clear();mobile.input.shoot=false;const released={x:troop.x,z:troop.z,yaw:mobile.input.yaw};mobile.tick(.1);assert.equal(troop.x,released.x);assert.equal(troop.z,released.z);assert.equal(mobile.input.yaw,released.yaw);
console.log('Passed phone/tablet/hybrid input choice, manual control choice, simultaneous joystick move/turn/fire and stop-on-release.');
// Exercise the actual keydown/keyup handlers, including focus on party buttons and non-English key labels.
function event(code,key,target={tagName:'BUTTON',closest:selector=>selector==='button'?{}:null}){return {code,key,target,preventDefault(){this.prevented=true;}};}
for(const [code,key,axis,direction] of [['KeyW','ц','z',-1],['KeyA','ф','x',-1],['KeyS','ы','z',1],['KeyD','в','x',1]]){
 const g=game();g.updateMeshes=()=>{};g.start({size:1,tier:0,weapon:0,ammo:0},{size:1,tier:0,weapon:0,ammo:0});Object.assign(g,{keys:new Set(),gamepad:()=>false,tickBot(){},turnInput:0,padTurn:0});const me=g.units.find(u=>u.team==='blue'),old=me[axis],down=event(code,key);g.keyDown(down);assert(down.prevented);g.tick(.1);assert((me[axis]-old)*direction>0,code+' must move from the real event handler');g.keyUp(event(code,key,{tagName:'INPUT'}));const stopped=me[axis];g.tick(.1);assert.equal(me[axis],stopped);
}
const guarded=game();Object.assign(guarded,{active:true,keys:new Set()});guarded.keyDown(event('KeyW','w',{tagName:'INPUT'}));assert.equal(guarded.keys.size,0);guarded.keyDown({...event('KeyW','w'),ctrlKey:true});assert.equal(guarded.keys.size,0);guarded.keyDown(event('Space',' '));assert.equal(guarded.keys.size,0);
console.log('Passed real key events from party buttons, physical WASD on changed keyboard layouts, key release in text fields, and typing/browser/button shortcut protection.');
