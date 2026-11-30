import * as T from 'three';
import {teams,teamInfo} from './teams.mjs';
import {armorInfo,armorHit} from './armor.mjs';
import { GameAudio } from './audio.mjs';
import { insideCover, coverHit } from './cover.mjs';
import { arenaInfo, arenaCover } from './arenas.mjs';
import { turnYaw, keyboardKey, typingTarget } from './controls.mjs';
import {weapons,armyRanks} from './catalog.mjs';
export {weapons};
export const tiers=armyRanks.map(r=>r.name);
type Unit={id:number,team:string,x:number,z:number,hp:number,max:number,weight:number,yaw:number,cool:number,leader:boolean,weapon:number,armor?:number};
type Piece={id:number,type:number,x:number,z:number,yaw:number,hp:number,team:string};
type Obstacle={x:number,z:number,r:number,w:number,d:number,h:number,yaw:number,kind:string};
type Input={x:number,z:number,yaw:number,shoot:boolean,build:number,seq:number,reload:number,autoAim:boolean,manualTurn:boolean};
const empty=():Input=>({x:0,z:0,yaw:0,shoot:false,build:-1,seq:0,reload:0,autoAim:true,manualTurn:false});
const colors=armyRanks.map(r=>r.color);
export class ArmyGame{
 roomMode=false;roomPlayers:any[]=[];roomInputs:Record<string,any>={};roomResources:Record<string,any>={};arena='forest';worldGroup=new T.Group();turnInput=0;autoAim=true;dragPointer:number|null=null;padTurn=0;pointerTurning=false;renderer:T.WebGLRenderer;scene=new T.Scene();camera=new T.PerspectiveCamera(48,1,.1,230);clock=new T.Clock();
 units:Unit[]=[];pieces:Piece[]=[];unitMeshes=new Map<number,T.Group>();pieceMeshes=new Map<number,T.Group>();fx:{obj:T.Object3D,time:number,velocity?:T.Vector3,grow?:number,fade?:boolean,max?:number}[]=[];
 padPrev:boolean[]=[];padFire=false;keys=new Set<string>();input=empty();remote=empty();isGuest=false;active=false;paused=false;winner='';time=0;team='blue';profile:any;enemyProfile:any;
 blastEvents:{id:number,from:{x:number,y:number,z:number},at:{x:number,y:number,z:number}}[]=[];blastId=0;lastSeenBlast=0;lastBlast=-1;rivalEase=1;viewMode='third';ammo=24;reserve=120;reload=0;buildLeft=40;selectedBuild=0;buildMode=false;level=1;audio=new GameAudio();drag=false;lastX=0;raf=0;lastUI=0;lastRemoteSeq=-1;lastReloadSeq=0;guestAmmo=24;guestReserve=120;guestReload=0;guestBuildLeft=40;
 onUI:(s:any)=>void;onEnd:(winner:string)=>void;hostEl:HTMLElement;resizeObs:ResizeObserver;id=1000;mini=false;error='';
 constructor(el:HTMLElement,onUI:(s:any)=>void,onEnd:(winner:string)=>void){
 this.hostEl=el;this.onUI=onUI;this.onEnd=onEnd;
 this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.setClearColor(0xb8c9b1);el.appendChild(this.renderer.domElement);this.renderer.domElement.tabIndex=0;this.renderer.domElement.setAttribute('aria-label','Battle view. W A S D to move. Arrow keys to turn.');
 this.scene.fog=new T.Fog(0xb8c9b1,65,145);this.scene.add(new T.HemisphereLight(0xeaf3de,0x526147,2.5));
 const sun=new T.DirectionalLight(0xffedbd,3);sun.position.set(30,55,20);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-65;sun.shadow.camera.right=65;sun.shadow.camera.top=65;sun.shadow.camera.bottom=-65;this.scene.add(sun);
 this.makeWorld();this.resizeObs=new ResizeObserver(()=>this.resize());this.resizeObs.observe(el);this.resize();
 this.keyDown=this.keyDown.bind(this);this.keyUp=this.keyUp.bind(this);window.addEventListener('keydown',this.keyDown,true);window.addEventListener('keyup',this.keyUp,true);window.addEventListener('blur',this.blur);
 this.renderer.domElement.addEventListener('pointerdown',this.pointerDown);window.addEventListener('pointermove',this.pointerMove);window.addEventListener('pointerup',this.pointerUp);
 this.loop();
 }
 box(w:number,h:number,d:number,c:number,x=0,y=0,z=0){const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:c,roughness:.88}));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;}
 setArena(id:string){
  const next=arenaInfo(id).id;if(next===this.arena&&this.worldGroup?.children.length)return;
  if(this.worldGroup){this.scene.remove(this.worldGroup);this.disposeObject(this.worldGroup);}
  this.worldGroup=new T.Group();this.arena=next;this.makeWorld();
 }
 makeWorld(){
  const a=arenaInfo(this.arena),world=this.worldGroup;world.name=`arena-${a.id}`;this.scene.add(world);this.renderer?.setClearColor(a.sky);this.scene.fog=new T.Fog(a.sky,65,145);
  world.add(this.box(160,.5,160,a.ground,0,-.35,0));
  if(a.id==='town'){
   world.add(this.box(9,.025,130,0x404c56,0,-.07,0),this.box(130,.025,9,0x404c56,0,-.06,0));
   for(let n=-60;n<=60;n+=8)world.add(this.box(.16,.025,3,0xf0dfa0,0,-.04,n),this.box(3,.025,.16,0xf0dfa0,n,-.03,0));
  }else for(let i=-70;i<=70;i+=10)world.add(this.box(140,.015,.07,a.line,0,-.085,i),this.box(.07,.015,140,a.line,i,-.085,0));
  // Each place has its own skyline and landmarks, outside the fighting area.
  for(let i=0;i<36;i++){
   const angle=i*2.39996,r=50+(i%6)*3,x=Math.sin(angle)*r,z=Math.cos(angle)*r,g=new T.Group();
   if(a.id==='forest'||a.id==='snow'){
    g.add(this.box(.7,3,.7,a.id==='snow'?0x6c7d83:0x665139,0,1.4,0));
    const top=new T.Mesh(new T.ConeGeometry(2.5,6,5),new T.MeshStandardMaterial({color:a.id==='snow'?0xf4fbff:i%2?0x435c40:0x536d46}));top.position.y=5;top.castShadow=true;g.add(top);
    if(a.id==='snow'&&i%5===0)g.add(this.box(4,2,3,0x99bfcf,0,1,0));
   }else if(a.id==='desert'){
    if(i%3===0){g.add(this.box(1,5,1,0x72844b,0,2.5,0),this.box(2.7,.6,.6,0x72844b,.7,3,0),this.box(.6,2,.6,0x72844b,1.8,3.7,0));}
    else {const dune=new T.Mesh(new T.ConeGeometry(6+i%4,5+i%3,6),new T.MeshStandardMaterial({color:i%2?0xc19864:0xe1bb81}));dune.position.y=1.5;g.add(dune);}
    if(i%6===0)g.add(this.box(2,9,2,0xb99668,-3,4.5,0),this.box(2,6,2,0xb99668,3,3,0),this.box(8,1,2,0xb99668,0,6,0));
   }else{
    const h=8+(i%4)*3;g.add(this.box(7,h,6,i%2?0x7e94a3:0xad9d8c,0,h/2,0),this.box(7.5,.5,6.5,0x485c67,0,h,0));
    for(let row=2;row<h-1;row+=3)for(const col of [-2,0,2])g.add(this.box(.9,1.3,.08,i%3?0xcbe6e9:0xffd797,col,row,3.04));
   }
   g.position.set(x,0,z);world.add(g);
  }
  this.obstacles=arenaCover(a.id);
  for(const o of this.obstacles){const g=this.sceneryCover(o);g.position.set(o.x,0,o.z);g.rotation.y=o.yaw;world.add(g);}
  for(const side of [-1,1]){
   const camp=new T.Group();camp.add(this.box(9,1,7,a.id==='snow'?0xa9c6d4:a.id==='desert'?0xb99460:0x687353,0,.4,0));
   if(a.id==='town')camp.add(this.box(8,4,6,side<0?0x698ca3:0xaa7a69,0,2,0),this.box(8.5,.4,6.5,0x3a505e,0,4,0));
   else{const roof=new T.Mesh(new T.ConeGeometry(6,3,4),new T.MeshStandardMaterial({color:a.id==='snow'?0xf1f8fc:side<0?0x547e94:0x995d46}));roof.rotation.y=Math.PI/4;roof.position.y=2.4;camp.add(roof);}
   camp.position.set(side*33,0,side*30);world.add(camp);
   world.add(this.box(.13,8,.13,0xd7d8c0,side*31,4,side*25),this.box(3,1.8,.12,side<0?0x58a5d0:0xdd6b52,side*31+1.5,7,side*25));
  }
 }
 obstacles:Obstacle[]=[];
 sceneryCover(o:Obstacle){
  const g=new T.Group(),a=arenaInfo(this.arena);
  if(o.kind==='crate'){
   g.add(this.box(o.w,o.h,o.d,a.crate,0,o.h/2,0));
   for(const x of [-o.w/2+.13,o.w/2-.13])for(const z of [-o.d/2-.02,o.d/2+.02])g.add(this.box(.18,o.h,.12,0xb29462,x,o.h/2,z));
   for(const y of [.2,o.h-.2])g.add(this.box(o.w,.18,o.d+.1,0x6e5739,0,y,0));
  }else if(o.kind==='sandbags'){
   g.add(this.box(o.w,o.h,o.d,a.bag,0,o.h/2,0));
   for(let row=0;row<3;row++)for(let col=0;col<4;col++)g.add(this.box(o.w/4-.08,o.h/3-.06,o.d+.06,row%2?a.bag:0xb7b18e,-o.w/2+(col+.5)*o.w/4,(row+.5)*o.h/3,0));
  }else if(o.kind==='wall'){
   g.add(this.box(o.w,o.h,o.d,a.wall,0,o.h/2,0));
   for(let row=1;row<4;row++)g.add(this.box(o.w,.055,o.d+.02,0x747d69,0,row*o.h/4,0));
   for(const x of [-o.w/2+.2,o.w/2-.2])g.add(this.box(.35,o.h+.12,o.d+.12,0x7d8973,x,(o.h+.12)/2,0));
  }else if(o.kind==='building'){g.add(this.box(o.w,o.h,o.d,0x9ba9ad,0,o.h/2,0),this.box(o.w+.1,.2,o.d+.1,0x516775,0,o.h,0));for(const x of [-o.w/4,o.w/4])for(const y of [1.5,4])g.add(this.box(.65,.9,.06,0xcbe5eb,x,y,o.d/2+.03));}
  else g.add(this.box(o.w,o.h,o.d,o.kind==='ice'?0x8dbfda:a.rock,0,o.h/2,0));
  return g;
 }
 staticHit(from:T.Vector3,to:T.Vector3){let nearest=Infinity;for(const o of this.obstacles??[]){const t=coverHit(o,from,to);if(t!==null&&t<nearest)nearest=t;}return Number.isFinite(nearest)?nearest:null;}
 blockedAt(x:number,z:number){
  if((this.obstacles??[]).some(o=>insideCover(o,x,z,.45)))return true;
  return this.pieces.some(p=>{if(p.hp<=0||p.type===1||p.type===2||p.type===4)return false;return insideCover({x:p.x,z:p.z,w:p.type===0?4.5:4.6,d:p.type===0?.5:4.6,yaw:p.yaw},x,z,.45);});
 }

 weaponMesh(index:number){
  const g=new T.Group();g.name=`weapon-${index}`;
  const color=weapons[index].color;
  g.add(this.box(index===4?.42:.23,.26,index===1?.55:.8,color,0,0,0));
  if(['shotgun','pump','auto'].includes(weapons[index].kind)){for(const x of [-.12,.12])g.add(this.box(.16,.16,.85,0x63717b,x,.02,-.55));g.add(this.box(.38,.24,.26,0x956a44,0,-.03,-.15));}
  else if(weapons[index].effect==='blast'){
   g.add(this.box(.4,.32,.85,0x34728a,0,0,-.45));
   const core=new T.Mesh(new T.SphereGeometry(.18,8,6),new T.MeshStandardMaterial({color:0x8cffff,emissive:0x28ddd5,emissiveIntensity:1.8}));core.position.set(0,.2,-.28);g.add(core);
   for(const z of [-.5,-.85]){const ring=new T.Mesh(new T.TorusGeometry(.23,.055,5,12),new T.MeshBasicMaterial({color:0x65ffff}));ring.position.z=z;g.add(ring);}
  }else{g.add(this.box(.12,.12,index===2?1.35:.58,0x182720,0,.03,index===2?-.8:-.55));if(index===2){g.add(this.box(.17,.14,.6,0x6d8896,0,.23,-.2));}if(index===1)g.add(this.box(.18,.45,.2,0x526879,0,-.3,.05));}
  if(index>=5){const w=weapons[index];g.add(this.box(.15,.38,.22,w.color,0,-.24,.12));if(w.kind==='pump')g.add(this.box(.34,.25,.32,0x80572f,0,-.1,-.55));if(w.kind==='burst'||w.kind==='heavy')g.add(this.box(.28,.13,.55,0xc9b46a,0,.22,-.15));if(w.kind==='sniper')g.add(this.box(.2,.18,.75,0x9ac8d1,0,.24,-.25));if(w.kind==='minigun'){for(let i=0;i<6;i++){const a=i*Math.PI/3;g.add(this.box(.09,.09,1.1,0x46515f,Math.sin(a)*.19,Math.cos(a)*.19,-.65));}g.add(this.box(.5,.5,.36,w.color,0,-.15,.1));}if(w.kind==='cannon')g.add(this.box(.65,.45,.72,0xd8c776,0,-.05,-.45));}
  return g;
 }
 soldier(color:number,leader=false,tier=0,team='blue',armor=0,weapon=0,online=false){
 const g=new T.Group(),shirt=online?teamInfo(team).color:color;g.userData={team,armyTier:tier,armor,weapon,online};const body=this.box(.92,1.15,.56,shirt,0,1.2,0);body.name='uniform';g.add(body);
 g.add(this.box(.98,.18,.61,team==='blue'?0x6fbad5:0xf0a06d,0,1.12,0));
 g.add(this.box(.7,.64,.65,0xe9bf89,0,2.07,0));
 const hat=new T.Mesh(new T.SphereGeometry(.5,10,6,0,Math.PI*2,0,Math.PI/2),new T.MeshStandardMaterial({color:tier>=2?0x424e34:shirt}));hat.position.y=2.35;g.add(hat);g.add(this.box(1,.12,.8,tier>=2?0x424e34:shirt,0,2.31,0));
 for(const x of [-.25,.25]){g.add(this.box(.33,.65,.37,0x35443b,x,.36,0));g.add(this.box(.38,.22,.58,0x303832,x,.12,-.08));}
 for(const x of [-.62,.62])g.add(this.box(.3,.75,.34,shirt,x,1.23,-.2));
 const gun=this.weaponMesh(weapon);gun.position.set(.48,1.35,-.72);g.add(gun);
 if(armor>0){const plate=armorInfo(armor);g.add(this.box(1.02,.85,.16,plate.color,0,1.3,-.37));for(const x of [-.61,.61])g.add(this.box(.4,.23,.57,plate.color,x,1.66,0));g.add(this.box(.18,.18,.04,0xe6e9d5,0,1.45,-.48),this.box(.48,.13,.04,online?teamInfo(team).light:0xe6e9d5,0,1.1,-.48));}
 if(tier>=2){const camo=new T.Group();camo.name='camo-pattern';camo.add(this.box(.3,.3,.03,online?teamInfo(team).dark:0x9ba475,-.2,1.35,-.3),this.box(.3,.28,.03,online?teamInfo(team).light:0x424e34,.19,1.05,-.3));for(const x of [-.63,.63])camo.add(this.box(.32,.2,.06,online?teamInfo(team).dark:0x424e34,x,1.3,-.39));g.add(camo);}
 if(tier>=3){g.add(this.box(.9,.25,.1,0xc6d9db,0,1.48,-.34));}
 if(tier>=5){const badge=new T.Group();badge.name='army-rank-badge';for(let i=0;i<Math.min(5,tier-4);i++)badge.add(this.box(.10,.07,.04,0xf8d77b,-.25+i*.12,1.7,-.31));g.add(badge);g.add(this.box(.70,.75,.22,colors[tier],0,1.2,.41));}
 if(leader){const ring=new T.Mesh(new T.TorusGeometry(.8,.055,6,24),new T.MeshBasicMaterial({color:0xffd06b}));ring.rotation.x=-Math.PI/2;ring.position.y=.08;g.add(ring);}
 const bg=this.box(1.1,.09,.05,0x354438,0,3,0);const hp=this.box(1.05,.07,.06,team==='blue'?0x9cdef0:0xffb89b,0,3,.04);hp.name='hp';g.add(bg,hp);return g;
 }
 preview(profile:any){this.clearUnits();this.profile=profile;
 for(let i=0;i<5;i++){const u:Unit={id:i,team:'blue',x:(i%3-1)*2.1,z:Math.floor(i/3)*2.2,hp:100,max:100,weight:1,yaw:-.45,cool:0,leader:i===0,weapon:profile.weapon,armor:profile.armor||0};this.units.push(u);const m=this.soldier(colors[profile.tier],u.leader,profile.tier,'blue',profile.armor||0,profile.weapon);m.position.set(u.x,0,u.z);m.rotation.y=u.yaw;this.scene.add(m);this.unitMeshes.set(i,m);}
 this.active=false;this.camera.fov=48;this.camera.updateProjectionMatrix();for(const m of this.unitMeshes.values())m.visible=true;this.camera.position.set(12,12,18);this.camera.lookAt(0,1,0);}
 start(profile:any,enemy:any,level=1,guest=false,arena?:string){this.roomMode=false;this.clearUnits();if(arena)this.setArena(arena);this.turnInput=0;this.blastEvents=[];this.blastId=0;this.lastSeenBlast=0;this.lastBlast=-1;this.dragPointer=null;this.pointerTurning=false;this.profile=profile;this.enemyProfile=enemy;this.level=level;this.rivalEase=enemy.human?1:.85*(enemy.retryEase??1);this.isGuest=guest;this.team=guest?'red':'blue';this.winner='';this.time=0;this.paused=false;this.active=true;this.input=empty();this.remote=empty();this.lastRemoteSeq=-1;this.ammo=weapons[profile.weapon].ammo+profile.ammo*8;this.reserve=this.ammo*5;this.reload=0;this.buildLeft=40;this.guestBuildLeft=40;this.guestAmmo=weapons[enemy.weapon].ammo+enemy.ammo*8;this.guestReserve=this.guestAmmo*5;this.guestReload=0;this.lastReloadSeq=0;this.buildMode=false;
 if(!guest){for(const team of ['blue','red']){const p=team==='blue'?profile:enemy;const n=Math.min(p.size,60);for(let i=0;i<n;i++){const weight=Math.floor(p.size/n)+(i<p.size%n?1:0);const tier=p.tier;this.units.push({id:team==='blue'?i:100+i,team,x:(i%10-4.5)*2.25,z:(team==='blue'?1:-1)*(18+Math.floor(i/10)*2.1),hp:100+tier*25,max:100+tier*25,weight,yaw:team==='blue'?0:Math.PI,cool:Math.random(),leader:i===0,weapon:p.weapon,armor:p.armor||0});}}}
 for(const u of this.units){if(this.blockedAt(u.x,u.z)){const ox=u.x,oz=u.z;let found=false;for(let r=1;r<=8&&!found;r++)for(let k=0;k<16;k++){const a=k*Math.PI/8,x=Math.max(-42,Math.min(42,ox+Math.sin(a)*r)),z=Math.max(-42,Math.min(42,oz+Math.cos(a)*r));if(!this.blockedAt(x,z)){u.x=x;u.z=z;found=true;break;}}}}
 this.updateMeshes();this.renderer?.domElement.focus({preventScroll:true});this.audio?.effect('start');}
 profileForTeam(team:string){if(this.roomMode)return this.roomPlayers.find(p=>teams[p.slot].id===team)?.profile||this.profile;return team==='blue'?(this.isGuest?this.enemyProfile:this.profile):(this.isGuest?this.profile:this.enemyProfile);}
 allowedTools(team=this.team){return this.profileForTeam(team)?.tools??[0,1,2,3,4];}
 pickBuild(type:number){if(!this.allowedTools().includes(type))return;this.selectedBuild=type;this.buildMode=true;}
 toggleBuild(){this.buildMode=this.allowedTools().length?!this.buildMode:false;if(this.buildMode&&!this.allowedTools().includes(this.selectedBuild))this.selectedBuild=this.allowedTools()[0];}
 cycleBuild(step:number){const tools=this.allowedTools();if(!tools.length)return;this.pickBuild(tools[(Math.max(0,tools.indexOf(this.selectedBuild))+step+tools.length)%tools.length]);}
 startRoom(profile:any,players:any[],slot:number,arena:string,host:boolean){
  this.start(profile,{...profile,human:true},1,true,arena);this.roomMode=true;this.roomPlayers=players;this.roomInputs={};this.roomResources={};this.team=teams[slot].id;this.isGuest=!host;
  for(let n=0;n<players.length;n++){
   const player=players[n],p=player.profile,team=teams[player.slot].id,angle=Math.PI/2+n*Math.PI*2/players.length;
   const ammo=weapons[p.weapon].ammo+p.ammo*8;this.roomResources[team]={ammo,reserve:ammo*5,reload:0,builds:40,lastBuild:0,lastReload:0};
   if(!host)continue;const count=Math.min(20,p.size),columns=Math.min(5,count);
   for(let i=0;i<count;i++){
    const lateral=(i%columns-(columns-1)/2)*1.8,outward=Math.floor(i/columns)*1.8,x=Math.cos(angle)*(26+outward)-Math.sin(angle)*lateral,z=Math.sin(angle)*(26+outward)+Math.cos(angle)*lateral;
    const u:Unit={id:player.slot*100+i,team,x,z,hp:100+p.tier*25,max:100+p.tier*25,weight:Math.floor(p.size/count)+(i<p.size%count?1:0),yaw:Math.atan2(x,z),cool:Math.random(),leader:i===0,weapon:p.weapon,armor:p.armor||0};
    if(this.blockedAt(u.x,u.z)){let free=false;for(let r=1;r<=8&&!free;r++)for(let k=0;k<16;k++){const a=k*Math.PI/8,nx=Math.max(-42,Math.min(42,x+Math.sin(a)*r)),nz=Math.max(-42,Math.min(42,z+Math.cos(a)*r));if(!this.blockedAt(nx,nz)){u.x=nx;u.z=nz;free=true;break;}}}this.units.push(u);
   }
  }
  this.selectedBuild=this.allowedTools()[0]??0;this.syncRoomResource();this.updateMeshes();
 }
 syncRoomResource(){const r=this.roomResources[this.team];if(r){this.ammo=r.ammo;this.reserve=r.reserve;this.reload=r.reload;this.buildLeft=r.builds;}}
 setRoomInputs(rows:any[]){for(const r of rows){if(!teams[r.slot])continue;const team=teams[r.slot].id,i=r.input||{},axis=(v:any)=>Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;this.roomInputs[team]={x:axis(i.x),z:axis(i.z),yaw:Number.isFinite(i.yaw)?i.yaw:0,shoot:!!i.shoot,build:Number.isInteger(i.build)?i.build:-1,seq:Number.isInteger(i.seq)?i.seq:0,reload:Number.isInteger(i.reload)?i.reload:0,autoAim:i.autoAim!==false,manualTurn:!!i.manualTurn};if(r.left)for(const u of this.units)if(u.team===team)u.hp=0;}}
 roomBuild(team:string,type:number){
  const r=this.roomResources[team],u=this.units.find(v=>v.team===team&&v.leader&&v.hp>0);if(!r||r.builds<=0||!u||!this.allowedTools(team).includes(type))return;
  const x=u.x-Math.sin(u.yaw)*4,z=u.z-Math.cos(u.yaw)*4;if(this.pieces.some(p=>p.hp>0&&Math.hypot(p.x-x,p.z-z)<2))return;
  this.pieces.push({id:this.id++,type,x,z,yaw:u.yaw,hp:220,team});r.builds--;if(this.pieces.length>100){const old=this.pieces.shift()!,m=this.pieceMeshes.get(old.id);if(m){this.scene.remove(m);this.disposeObject(m);this.pieceMeshes.delete(old.id);}}this.audio?.effect('build');
 }
 tickRoom(dt:number){
  if(this.isGuest){if(this.input.shoot&&this.autoAim&&!this.input.manualTurn){const me=this.units.find(u=>u.team===this.team&&u.leader&&u.hp>0);if(me)this.aimAtNearest(me);}return;}
  for(const player of this.roomPlayers){const team=teams[player.slot].id,r=this.roomResources[team],i=team===this.team?this.input:this.roomInputs[team]||{};if(!r)continue;
   if(i.reload!==undefined&&i.reload!==r.lastReload){if(!r.reload&&r.reserve>0)r.reload=1.7;r.lastReload=i.reload;}
   if(i.seq!==undefined&&i.seq!==r.lastBuild){if(i.build>=0)this.roomBuild(team,i.build);r.lastBuild=i.seq;}
   if(r.reload>0){r.reload-=dt;if(r.reload<=0){r.reload=0;const need=weapons[player.profile.weapon].ammo+player.profile.ammo*8-r.ammo,take=Math.min(need,r.reserve);r.ammo+=take;r.reserve-=take;}}
  }
  for(const u of this.units){if(u.hp<=0)continue;u.cool-=dt;if(u.leader){const i=u.team===this.team?this.input:this.roomInputs[u.team]||{x:0,z:0,yaw:u.yaw},p=this.profileForTeam(u.team);u.yaw=i.yaw;const length=Math.max(1,Math.hypot(i.x||0,i.z||0)),speed=(6+p.tier*.3)*dt/length;this.move(u,(-Math.sin(u.yaw)*(i.z||0)+Math.cos(u.yaw)*(i.x||0))*speed,(-Math.cos(u.yaw)*(i.z||0)-Math.sin(u.yaw)*(i.x||0))*speed);if(i.shoot)this.shoot(u);}else this.tickBot(u,dt);}
  if(this.time>180)for(const u of this.units)if(u.hp>0)u.hp=Math.max(0,u.hp-dt*2);
  const alive=[...new Set(this.units.filter(u=>u.hp>0).map(u=>u.team))];if(alive.length<=1){this.winner=alive[0]||'draw';this.onEnd(this.winner);}this.syncRoomResource();
 }
 clearUnits(){for(const m of this.unitMeshes.values()){this.scene.remove(m);this.disposeObject(m);}for(const m of this.pieceMeshes.values()){this.scene.remove(m);this.disposeObject(m);}this.unitMeshes.clear();this.pieceMeshes.clear();this.units=[];this.pieces=[];}
 disposeObject(m:T.Object3D){m.traverse((o:any)=>{o.geometry?.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach((m:any)=>m.dispose());else o.material.dispose();}});}
 updateMeshes(){for(const u of this.units){let m=this.unitMeshes.get(u.id);if(!m){const p=this.profileForTeam(u.team);m=this.soldier(colors[p?.tier||0],u.leader,p?.tier||0,u.team,u.armor||0,u.weapon,this.roomMode||!!this.enemyProfile?.human);this.scene.add(m);this.unitMeshes.set(u.id,m);}m.visible=u.hp>0&&!(this.viewMode==='first'&&u.team===this.team&&u.leader&&this.active);m.position.set(u.x,this.heightAt(u.x,u.z)+Math.sin(this.time*10+u.id)*.035,u.z);m.rotation.y=u.yaw;const hp=m.getObjectByName('hp');if(hp)hp.scale.x=Math.max(.01,u.hp/u.max);}
 for(const p of this.pieces){let g=this.pieceMeshes.get(p.id);if(!g){g=this.buildMesh(p.type,p.team==='blue'?0x8a9c87:0xa28b77);g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;this.scene.add(g);this.pieceMeshes.set(p.id,g);}g.visible=p.hp>0;}}
 buildMesh(type:number,color:number){const g=new T.Group();
 if(type===0){for(let j=0;j<4;j++)g.add(this.box(4.5,.65,.3,color,0,.4+j*.7,0));for(const x of [-1.85,1.85])g.add(this.box(.19,3,.5,0x4d5f4c,x,1.5,0));}
 if(type===1)g.add(this.box(4.5,.25,4.5,color,0,.18,0));
 if(type===2){for(let j=0;j<7;j++)g.add(this.box(4,.32,.6,color,0,.18+j*.38,1.8-j*.6));}
 if(type===3){const m=new T.Mesh(new T.ConeGeometry(3.2,2.6,4),new T.MeshStandardMaterial({color}));m.rotation.y=Math.PI/4;m.position.y=1.3;g.add(m);}
 if(type===4){for(const x of [-1.8,1.8])for(const z of [-1.8,1.8])g.add(this.box(.15,3,.15,0x4d5f4c,x,1.5,z));const m=this.box(4.5,.25,4.5,color,0,3,0);g.add(m);}
 return g;}
 keyDown(e:KeyboardEvent){
  if(!this.active||typingTarget(e.target)||e.ctrlKey||e.metaKey||e.altKey)return;
  const k=keyboardKey(e),movement=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k);
  // Keep movement working after a call/build button is clicked; leave button shortcuts alone.
  if((e.target as HTMLElement)?.closest?.('button')&&!movement)return;
  if(movement||k===' ')e.preventDefault();this.keys.add(k);
  if(e.repeat)return;
  if((k==='escape'||k==='p')&&!this.enemyProfile?.human){this.paused=!this.paused;this.onUI({paused:this.paused});}
  if(k==='r')this.doReload();if(k==='b')this.toggleBuild();if('12345'.includes(k))this.pickBuild(Number(k)-1);if(k==='e'&&this.buildMode)this.build();
 }
 keyUp(e:KeyboardEvent){this.keys.delete(keyboardKey(e));}
 resetInput(){this.keys.clear();this.turnInput=0;this.touchMove=false;this.touchFire=false;this.drag=false;this.pointerTurning=false;this.dragPointer=null;this.input.x=0;this.input.z=0;this.input.shoot=false;}
 blur=()=>this.resetInput();
 pointerDown=(e:PointerEvent)=>{if(!this.active)return;this.renderer.domElement.focus({preventScroll:true});this.drag=true;this.pointerTurning=false;this.dragPointer=e.pointerId;this.lastX=e.clientX;if(e.pointerType==='mouse'){if(this.buildMode)this.build();else this.input.shoot=true;}};
 pointerMove=(e:PointerEvent)=>{if(!this.active)return;if(this.drag&&e.pointerId===this.dragPointer){if(Math.abs(e.clientX-this.lastX)>2)this.pointerTurning=true;this.input.yaw-=(e.clientX-this.lastX)*.008;this.lastX=e.clientX;}};
 stopPointer(e:{pointerId:number}){if(e.pointerId!==this.dragPointer)return;this.drag=false;this.pointerTurning=false;this.dragPointer=null;if(!this.touchFire)this.input.shoot=false;}
 pointerUp=(e:PointerEvent)=>this.stopPointer(e);
 doReload(){if(this.roomMode){this.input.reload++;return;}if(this.isGuest){this.input.reload++;return;}if(this.reload||this.reserve<=0)return;this.reload=1.7;this.audio?.effect('reload');}
 heightAt(x:number,z:number){let h=0;for(const p of this.pieces){if(p.hp<=0)continue;const rx=(x-p.x)*Math.cos(p.yaw)-(z-p.z)*Math.sin(p.yaw),rz=(x-p.x)*Math.sin(p.yaw)+(z-p.z)*Math.cos(p.yaw);if(p.type===2&&Math.abs(rx)<2&&Math.abs(rz)<2.2)h=Math.max(h,(2.2-rz)/4.4*2.7);if(p.type===1&&Math.abs(rx)<2.3&&Math.abs(rz)<2.3)h=Math.max(h,.3);}return h;}
 move(u:Unit,dx:number,dz:number){
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));
  for(let i=0;i<steps;i++){
   const x=Math.max(-43,Math.min(43,u.x+dx/steps)),z=Math.max(-43,Math.min(43,u.z+dz/steps));
   if(!this.blockedAt(x,z)){u.x=x;u.z=z;}
   else if(!this.blockedAt(x,u.z))u.x=x;
   else if(!this.blockedAt(u.x,z))u.z=z;
  }
 }
 moveBot(u:Unit,dx:number,dz:number){
  const sign=u.id%2?1:-1;
  for(const angle of [0,sign*.6,-sign*.6,sign*1.2,-sign*1.2,sign*Math.PI/2,-sign*Math.PI/2]){
   const x=dx*Math.cos(angle)-dz*Math.sin(angle),z=dx*Math.sin(angle)+dz*Math.cos(angle);
   if(!this.blockedAt(u.x+x,u.z+z)){this.move(u,x,z);return;}
  }
 }
 build(type=this.selectedBuild,team=this.team,seq?:number){if(!this.allowedTools(team).includes(type))return;if(this.roomMode){if(this.active&&!this.paused&&!this.winner&&this.buildLeft>0){this.input.build=type;this.input.seq++;}return;}if(!this.active||this.paused||this.winner||this.buildLeft<=0)return;const leader=this.units.find(u=>u.team===team&&u.leader&&u.hp>0)||this.units.find(u=>u.team===team&&u.hp>0);if(!leader)return;
 if(this.isGuest){this.input.build=type;this.input.seq++;return;}const x=leader.x-Math.sin(leader.yaw)*4,z=leader.z-Math.cos(leader.yaw)*4;if(this.pieces.some(p=>p.hp>0&&Math.hypot(p.x-x,p.z-z)<2))return;
 if(team==='red'&&this.enemyProfile?.human){if(this.guestBuildLeft<=0)return;this.guestBuildLeft--;}this.pieces.push({id:this.id++,type,x,z,yaw:leader.yaw,hp:220,team});if(team===this.team)this.buildLeft--;if(this.pieces.length>100){const old=this.pieces.shift()!;const m=this.pieceMeshes.get(old.id);if(m){this.scene.remove(m);this.disposeObject(m);this.pieceMeshes.delete(old.id);}}this.audio?.effect('build');}
 // Army colour and captain status never grant a bot a combat bonus.
 isHuman(u:Unit){return this.roomMode?u.leader:u.leader&&(u.team==='blue'||!!this.enemyProfile?.human);}
 botStats(u:Unit){const p=this.profileForTeam(u.team);const tier=p.tier;return {speed:2.7+tier*.15,fireDelay:2.8/(1+tier*.06),damage:.48,aim:.28};}
 nearestRival(u:Unit){
  let closest:Unit|undefined,range=weapons[u.weapon].range;
  const from=new T.Vector3(u.x,1.45+this.heightAt(u.x,u.z),u.z);
  for(const rival of this.units){
   if(rival.team===u.team||rival.hp<=0)continue;
   const distance=Math.hypot(rival.x-u.x,rival.z-u.z);if(distance>=range)continue;
   const to=new T.Vector3(rival.x,1.45+this.heightAt(rival.x,rival.z),rival.z);
   if(this.staticHit(from,to)!==null)continue;
   if(this.pieces.some(p=>p.hp>0&&p.type!==1&&p.type!==4&&coverHit({x:p.x,z:p.z,w:p.type===0?4.5:4.6,d:p.type===0?.5:4.6,h:3,yaw:p.yaw},from,to)!==null))continue;
   closest=rival;range=distance;
  }
  return closest;
 }
 aimAtNearest(u:Unit){const rival=this.nearestRival(u);if(!rival)return;u.yaw=Math.atan2(-(rival.x-u.x),-(rival.z-u.z));if(u.team===this.team)this.input.yaw=u.yaw;}
 hurtUnit(source:Unit,target:Unit,damage:number,knock=0){
  target.hp=Math.max(0,target.hp-armorHit(damage,target.armor||0));
  if(target.hp<=0){this.burst(target.x,target.z,target.team==='blue'?0x7bc7ee:0xf29268);if(target.leader){const next=this.units.find(v=>v.team===target.team&&v.hp>0);if(next)next.leader=true;}}
  else if(knock){const dx=target.x-source.x,dz=target.z-source.z,d=Math.max(.1,Math.hypot(dx,dz));this.move(target,dx/d*knock,dz/d*knock);}
 }
 blast(at:T.Vector3){
  if(this.time-(this.lastBlast??-1)<.08)return;this.lastBlast=this.time;
  const ring=new T.Mesh(new T.RingGeometry(.16,.34,24),new T.MeshBasicMaterial({color:0x59ffff,transparent:true,opacity:.85,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(at.x,this.heightAt(at.x,at.z)+.12,at.z);this.scene.add(ring);this.fx.push({obj:ring,time:.5,max:.5,grow:7,fade:true});
  for(let i=0;i<10;i++){const angle=i*Math.PI/5;const spark=new T.Mesh(new T.IcosahedronGeometry(.12,0),new T.MeshBasicMaterial({color:i%2?0x53f8f2:0xf5ffff,transparent:true,opacity:1}));spark.position.copy(at);this.scene.add(spark);this.fx.push({obj:spark,time:.45,max:.45,fade:true,velocity:new T.Vector3(Math.sin(angle)*(3+i%3),2+i%4,Math.cos(angle)*(3+i%3))});}
 }
 renderBlast(from:T.Vector3,at:T.Vector3){
  this.blast(at);const delta=at.clone().sub(from),beam=new T.Mesh(new T.CylinderGeometry(.075,.075,Math.max(.01,delta.length()),6),new T.MeshBasicMaterial({color:0x67ffff,transparent:true,opacity:.8}));beam.position.copy(from).add(at).multiplyScalar(.5);beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());this.scene.add(beam);this.fx.push({obj:beam,time:.14,max:.14,fade:true});
 }
 splash(source:Unit,at:T.Vector3,primary?:Unit){
  const pressure=source.team==='red'&&!this.enemyProfile?.human?(this.rivalEase??1):1;
  for(const target of this.units){if(target===primary||target.team===source.team||target.hp<=0||Math.hypot(target.x-at.x,target.z-at.z)>3.5)continue;
   const to=new T.Vector3(target.x,1.45+this.heightAt(target.x,target.z),target.z);if(this.staticHit(at,to)!==null)continue;
   if(this.pieces.some(p=>p.hp>0&&p.type!==1&&p.type!==4&&coverHit({x:p.x,z:p.z,w:p.type===0?4.5:4.6,d:p.type===0?.5:4.6,h:3,yaw:p.yaw},at,to)!==null))continue;
   const damage=weapons[source.weapon].damage*.3*(this.isHuman(source)?1:this.botStats(source).damage)*pressure*Math.max(1,Math.sqrt(source.weight/target.weight));this.hurtUnit(source,target,damage,.6);
  }
 }
 shoot(u:Unit,manual=false){if(u.cool>0||u.hp<=0)return;const human=this.isHuman(u);if(human){const assist=u.team===this.team?this.autoAim&&!this.pointerTurning&&!this.turnInput&&!this.padTurn&&!this.keys?.has('arrowleft')&&!this.keys?.has('arrowright'):(this.roomMode?this.roomInputs[u.team]?.autoAim:this.remote.autoAim)&&!(this.roomMode?this.roomInputs[u.team]?.manualTurn:this.remote.manualTurn);if(assist)this.aimAtNearest(u);}
 const w=weapons[u.weapon],skill=this.botStats(u),pressure=u.team==='red'&&!this.enemyProfile?.human?(this.rivalEase??1):1;u.cool=w.rate*(human?1:skill.fireDelay)/pressure;if(this.roomMode&&human){const r=this.roomResources[u.team];if(!r||r.reload>0)return;if(r.ammo<=0){if(r.reserve>0)r.reload=1.7;return;}r.ammo--;}if(!this.roomMode&&manual){if(this.reload)return;if(this.ammo<=0){this.doReload();return;}this.ammo--;}
 if(!this.roomMode&&u.team==='red'&&u.leader&&this.enemyProfile?.human){if(this.guestReload>0)return;if(this.guestAmmo<=0){if(this.guestReserve>0)this.guestReload=1.7;return;}this.guestAmmo--;}
 let target:Unit|undefined;let dist=w.range;for(const v of this.units){if(v.team===u.team||v.hp<=0)continue;const dx=v.x-u.x,dz=v.z-u.z,d=Math.hypot(dx,dz);const yaw=Math.atan2(-dx,-dz);const delta=Math.atan2(Math.sin(yaw-u.yaw),Math.cos(yaw-u.yaw));if(Math.abs(delta)<(human?.13:skill.aim)&&d<dist){dist=d;target=v;}}
 const from=new T.Vector3(u.x,1.45+this.heightAt(u.x,u.z),u.z);let end=new T.Vector3(u.x-Math.sin(u.yaw)*w.range,from.y,u.z-Math.cos(u.yaw)*w.range);if(target)end.set(target.x,1.45+this.heightAt(target.x,target.z),target.z);
 const sceneryT=this.staticHit(from,end),sceneryDistance=sceneryT===null?Infinity:from.distanceTo(end)*sceneryT;
 let block:Piece|undefined;let blockDist=dist;for(const p of this.pieces){if(p.hp<=0||p.type===1||p.type===4)continue;const dx=p.x-u.x,dz=p.z-u.z,d=Math.hypot(dx,dz),yaw=Math.atan2(-dx,-dz),delta=Math.atan2(Math.sin(yaw-u.yaw),Math.cos(yaw-u.yaw));if(d<blockDist&&Math.abs(delta)<Math.atan2(2.5,d)){block=p;blockDist=d;}}
 let hitTarget:Unit|undefined;if(sceneryT!==null&&sceneryDistance<blockDist){end.lerpVectors(from,end,sceneryT);}else if(block){block.hp-=w.damage*pressure*Math.max(1,Math.sqrt(u.weight));end.set(block.x,1.4,block.z);}else if(target){hitTarget=target;const damage=w.damage*pressure*(human?1:skill.damage)*Math.max(1,Math.sqrt(u.weight/target.weight));this.hurtUnit(u,target,damage,weapons[u.weapon].knock);if(human||target.team===this.team&&target.leader)this.audio?.effect('hit');}
 if(weapons[u.weapon].effect==='blast'){this.splash(u,end,hitTarget);this.renderBlast(from,end);this.blastEvents??=[];this.blastId=(this.blastId??0)+1;this.blastEvents.push({id:this.blastId,from:{x:from.x,y:from.y,z:from.z},at:{x:end.x,y:end.y,z:end.z}});if(this.blastEvents.length>12)this.blastEvents.shift();this.audio?.effect('blast');}
 else{const line=new T.Line(new T.BufferGeometry().setFromPoints([from,end]),new T.LineBasicMaterial({color:u.team==='blue'?0xffe5a0:0xffaa69,transparent:true,opacity:.85}));this.scene.add(line);this.fx.push({obj:line,time:.09});this.audio?.effect('shot',u.weapon,!human);}}
 burst(x:number,z:number,c:number){for(let i=0;i<7;i++){const m=this.box(.22,.22,.22,c,x+Math.sin(i)*.8,1+(i%3)*.5,z+Math.cos(i)*.8);this.scene.add(m);this.fx.push({obj:m,time:.65});}}
 snapshot(){return {roomPlayers:this.roomPlayers,roomResources:this.roomResources,blasts:this.blastEvents??[],arena:this.arena,units:this.units,pieces:this.pieces,time:this.time,winner:this.winner,level:this.level,profile:this.profile,guestAmmo:this.guestAmmo,guestReserve:this.guestReserve,guestReload:this.guestReload,guestBuildLeft:this.guestBuildLeft};}
 receive(s:any){if(!s.units)return;if(s.arena&&s.arena!==this.arena)this.setArena(s.arena);if(s.guestAmmo<this.ammo)this.audio?.effect(weapons[this.profile.weapon].effect==='blast'?'blast':'shot',this.profile.weapon);if(s.units.some((u:Unit)=>u.team===this.team&&u.hp<(this.units.find(v=>v.id===u.id)?.hp??u.hp)))this.audio?.effect('hit');if((s.pieces?.length||0)>this.pieces.length)this.audio?.effect('build');this.units=s.units;this.pieces=s.pieces||[];this.time=s.time;for(const b of s.blasts??[]){if(b.id>(this.lastSeenBlast??0)){this.renderBlast(new T.Vector3(b.from.x,b.from.y,b.from.z),new T.Vector3(b.at.x,b.at.y,b.at.z));this.lastSeenBlast=b.id;this.audio?.effect('blast');}}this.ammo=s.guestAmmo??this.ammo;this.reserve=s.guestReserve??this.reserve;this.reload=s.guestReload||0;this.buildLeft=s.guestBuildLeft??40;if(this.roomMode){this.roomPlayers=s.roomPlayers??this.roomPlayers;this.roomResources=s.roomResources??this.roomResources;this.syncRoomResource();}this.updateMeshes();if(s.winner&&!this.winner){this.winner=s.winner;this.onEnd(s.winner);}}
 setRemote(i:any){this.remote={...empty(),...i};if(this.remote.reload!==this.lastReloadSeq){if(this.guestReserve>0)this.guestReload=1.7;this.lastReloadSeq=this.remote.reload;}if(this.remote.seq!==this.lastRemoteSeq&&this.remote.build>=0){this.build(this.remote.build,'red');this.lastRemoteSeq=this.remote.seq;}}
 gamepad(dt=1/60){const p=Array.from(navigator.getGamepads?.()||[]).find(Boolean);if(!p){this.padTurn=0;this.padFire=false;return false;}const dz=(n:number)=>Math.abs(n)>.18?n:0;const x=dz(p.axes[0]||0),z=-dz(p.axes[1]||0);if(!this.touchMove&&(x||z)){this.input.x=x;this.input.z=z;}this.padTurn=dz(p.axes[2]||0);if(this.active&&!this.paused&&!this.winner&&!this.turnInput)this.input.yaw=turnYaw(this.input.yaw,this.padTurn,dt);this.padFire=!!p.buttons[7]?.pressed;if(this.padFire)this.input.shoot=true;const pressed=(n:number)=>!!p.buttons[n]?.pressed&&!this.padPrev[n];if(pressed(2))this.doReload();if(pressed(3))this.toggleBuild();if(pressed(4)){this.cycleBuild(-1);}if(pressed(5)){this.cycleBuild(1);}if(pressed(0)&&this.buildMode)this.build();if(pressed(9)&&!this.enemyProfile?.human){this.paused=!this.paused;this.onUI({paused:this.paused});}this.padPrev=p.buttons.map(b=>b.pressed);return !!(x||z);}
 tickBot(u:Unit,dt:number){
 const enemies=this.units.filter(v=>v.hp>0&&v.team!==u.team);if(!enemies.length)return;let target=enemies[0],nearest=999;for(const v of enemies){const d=Math.hypot(v.x-u.x,v.z-u.z);if(d<nearest){nearest=d;target=v;}}
 const dx=target.x-u.x,dz=target.z-u.z;u.yaw=Math.atan2(-dx,-dz);
 // Squads spread out and flank when cover blocks their shot.
 const scenery=this.staticHit(new T.Vector3(u.x,1.45+this.heightAt(u.x,u.z),u.z),new T.Vector3(target.x,1.45+this.heightAt(target.x,target.z),target.z))!==null;
 const cover=scenery||this.pieces.some(p=>p.hp>0&&p.team!==u.team&&Math.hypot(p.x-u.x,p.z-u.z)<9);const ideal=weapons[u.weapon].range*.46;
 const leader=this.units.find(v=>v.team===u.team&&v.leader&&v.hp>0);
 // Regroup only out of firing range; both armies keep fighting nearby rivals.
 const far=leader&&nearest>=weapons[u.weapon].range&&Math.hypot(u.x-leader.x,u.z-leader.z)>13;const skill=this.botStats(u);
 if(nearest>ideal||far||scenery){const tx=far&&leader?leader.x:target.x,tz=far&&leader?leader.z:target.z;const d=Math.max(1,Math.hypot(tx-u.x,tz-u.z));const flank=(u.id%2?1:-1)*(cover?1.5:0.65);this.moveBot(u,((tx-u.x)/d+Math.cos(u.yaw)*flank)*dt*skill.speed,((tz-u.z)/d-Math.sin(u.yaw)*flank)*dt*skill.speed);}
 else if(nearest<6)this.moveBot(u,-dx/Math.max(1,nearest)*dt*2,-dz/Math.max(1,nearest)*dt*2);
 if(nearest<weapons[u.weapon].range&&!scenery)this.shoot(u);
 }
 tick(dt:number){const pad=this.gamepad(dt);if(!this.active||this.paused||this.winner)return;this.input.autoAim=this.autoAim;this.time+=dt;
 const key=this.keys;const forward=(key.has('w')||key.has('arrowup')?1:0)-(key.has('s')||key.has('arrowdown')?1:0);const right=(key.has('d')?1:0)-(key.has('a')?1:0);const keyboardTurn=(key.has('arrowright')?1:0)-(key.has('arrowleft')?1:0);this.input.manualTurn=!!(this.pointerTurning||this.turnInput||this.padTurn||keyboardTurn);if(keyboardTurn)this.turnInput=0;this.input.yaw=turnYaw(this.input.yaw,keyboardTurn||this.turnInput,dt);
 const keyboardMove=['w','a','s','d','arrowup','arrowdown'].some(k=>key.has(k));if(keyboardMove)this.touchMove=false;if(keyboardMove||(!this.touchMove&&!pad)){this.input.x=right;this.input.z=forward;}this.input.shoot=this.input.shoot||key.has(' ')||this.touchFire;
 if(this.roomMode){this.tickRoom(dt);if(!key.has(' ')&&!this.drag&&!this.touchFire&&!this.padFire)this.input.shoot=false;this.updateMeshes();return;}
 if(!this.isGuest&&this.guestReload>0){this.guestReload-=dt;if(this.guestReload<=0){const want=weapons[this.enemyProfile.weapon].ammo+this.enemyProfile.ammo*8-this.guestAmmo,take=Math.min(want,this.guestReserve);this.guestAmmo+=take;this.guestReserve-=take;}}
 if(!this.isGuest&&this.reload>0){this.reload-=dt;if(this.reload<=0){const want=weapons[this.profile.weapon].ammo+this.profile.ammo*8-this.ammo,take=Math.min(want,this.reserve);this.ammo+=take;this.reserve-=take;}}
 if(this.isGuest&&this.input.shoot&&this.autoAim&&!this.input.manualTurn){const me=this.units.find(u=>u.team===this.team&&u.leader&&u.hp>0);if(me)this.aimAtNearest(me);}
 if(!this.isGuest){for(const u of this.units){if(u.hp<=0)continue;u.cool-=dt;const human=this.isHuman(u);if(human){const inp=u.team==='blue'?this.input:this.remote;u.yaw=inp.yaw;const n=Math.max(1,Math.hypot(inp.x,inp.z));const speed=6+(u.team==='blue'?this.profile:this.enemyProfile).tier*.3;this.move(u,(-Math.sin(u.yaw)*inp.z+Math.cos(u.yaw)*inp.x)*dt*speed/n,(-Math.cos(u.yaw)*inp.z-Math.sin(u.yaw)*inp.x)*dt*speed/n);if(inp.shoot){this.shoot(u,u.team==='blue');}}else{
 this.tickBot(u,dt);
 }}
 if(this.time>180){for(const u of this.units)if(u.hp>0)u.hp-=dt*2;}
 const blue=this.units.filter(u=>u.team==='blue'&&u.hp>0),red=this.units.filter(u=>u.team==='red'&&u.hp>0);if(!blue.length||!red.length){this.winner=blue.length?'blue':'red';this.onEnd(this.winner);}
 }
 if(!key.has(' ')&&!this.drag&&!this.touchFire&&!this.padFire)this.input.shoot=false;
 this.updateMeshes();}
 touchMove=false;touchFire=false;
 loop=()=>{this.raf=requestAnimationFrame(this.loop);const dt=Math.min(this.clock.getDelta(),.05);this.tick(dt);
 if(this.active){const me=this.units.find(u=>u.team===this.team&&u.leader&&u.hp>0)||(this.roomMode?this.units.find(u=>u.hp>0):this.units.find(u=>u.team===this.team));if(me){const yaw=this.input.yaw,h=this.heightAt(me.x,me.z);if(this.viewMode==='first'){this.camera.position.set(me.x,2.1+h,me.z);this.camera.lookAt(me.x-Math.sin(yaw)*30,2.1+h,me.z-Math.cos(yaw)*30);this.camera.fov=70;}else if(this.viewMode==='second'){this.camera.position.lerp(new T.Vector3(me.x-Math.sin(yaw)*8,4+h,me.z-Math.cos(yaw)*8),.16);this.camera.lookAt(me.x,1.4+h,me.z);this.camera.fov=52;}else{const desired=new T.Vector3(me.x+Math.sin(yaw)*10,8+h,me.z+Math.cos(yaw)*10);this.camera.position.lerp(desired,.13);this.camera.lookAt(me.x-Math.sin(yaw)*4,1.3+h,me.z-Math.cos(yaw)*4);this.camera.fov=48;}this.camera.updateProjectionMatrix();}}
 for(let i=this.fx.length-1;i>=0;i--){const f=this.fx[i];f.time-=dt;if(f.velocity){f.obj.position.addScaledVector(f.velocity,dt);f.velocity.y-=5*dt;}if(f.grow)f.obj.scale.addScalar(f.grow*dt);if(f.fade){const m=(f.obj as T.Mesh).material as T.Material;m.opacity=Math.max(0,f.time/(f.max||1));}if(f.time<=0){this.scene.remove(f.obj);this.disposeObject(f.obj);this.fx.splice(i,1);}}
 if(this.active&&performance.now()-this.lastUI>150){this.lastUI=performance.now();const alive=(team:string)=>this.units.filter(u=>u.team===team&&u.hp>0).reduce((s,u)=>s+u.weight,0);const me=this.units.find(u=>u.team===this.team&&u.leader&&u.hp>0);this.onUI({armies:this.roomMode?this.roomPlayers.map(p=>({team:teams[p.slot].id,name:teams[p.slot].name,count:alive(teams[p.slot].id)})):[],out:this.roomMode&&!this.units.some(u=>u.team===this.team&&u.hp>0),armor:armorInfo(me?.armor||0).name,armorBlock:Math.round(armorInfo(me?.armor||0).block*100),hp:Math.ceil(me?.hp||0),max:me?.max||100,blue:alive(this.team),red:alive(this.team==='blue'?'red':'blue'),ammo:this.ammo,reserve:this.reserve,reload:this.reload>0,time:Math.floor(this.time),builds:this.buildLeft,buildMode:this.buildMode,selectedBuild:this.selectedBuild});}
 this.renderer.render(this.scene,this.camera);
 };
 resize(){const w=this.hostEl.clientWidth,h=this.hostEl.clientHeight;this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 destroy(){cancelAnimationFrame(this.raf);this.audio.destroy();this.resizeObs.disconnect();window.removeEventListener('keydown',this.keyDown,true);window.removeEventListener('keyup',this.keyUp,true);window.removeEventListener('blur',this.blur);this.renderer.domElement.removeEventListener('pointerdown',this.pointerDown);window.removeEventListener('pointermove',this.pointerMove);window.removeEventListener('pointerup',this.pointerUp);this.scene.traverse((o:any)=>{o.geometry?.dispose();if(o.material)o.material.dispose?.();});this.renderer.dispose();this.renderer.domElement.remove();}
}
