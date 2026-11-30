import {weapons,armyRanks} from '../../game/catalog.mjs';
import { env } from 'cloudflare:workers';
import {normalizeLoadout,battleProfile,validLoadout} from '../../game/loadout.mjs';
import {partyAction} from './party.mjs';
import {roomAction} from './rooms.mjs';
import { armors } from '../../game/armor.mjs';
import { winReward } from '../../game/rewards';
import { createCupArmies, normalOpponent, cupRetryEase } from '../../game/cup';
const initial=()=>({coins:0,size:5,tier:0,weapons:[0],weapon:0,ammo:0,wins:0,cup:0,trophies:0,armor:0,armors:[0],deployedSize:5,tools:[0,1,2,3,4]});
const prices={size:2000,tier:8000,ammo:3000};
export async function POST(req:Request){
 try{
 const b:any=await req.json(); if(!b||typeof b!=='object')return Response.json({error:'Please try again.'},{status:400}); const id=req.headers.get('x-player');
 if(!id||!/^[-a-zA-Z0-9]{20,80}$/.test(id))return Response.json({error:'Please reload the game.'},{status:400});
 const db=env.DB!; await db.prepare('INSERT OR IGNORE INTO players (id,data) VALUES (?,?)').bind(id,JSON.stringify(initial())).run();
 const row:any=await db.prepare('SELECT data FROM players WHERE id=?').bind(id).first(); let p=normalizeLoadout(JSON.parse(row.data));
 if(['partyInvite','partyJoin','partyLeave','partyDecline','partySync','partySignal'].includes(b.action)){let ice;try{ice=JSON.parse((env as any).VOICE_ICE_SERVERS||'null');}catch{}return partyAction(db,id,b,Array.isArray(ice)?ice:undefined);}
 const save=async()=>{const r=await db.prepare('UPDATE players SET data=? WHERE id=? AND data=?').bind(JSON.stringify(p),id,row.data).run();if(!r.meta.changes)throw Error('Profile changed. Try again.');};
 if((b.action==='create'&&['room','queue'].includes(b.mode))||['join','roomReady','roomStart'].includes(b.action)||(['sync','claim','leave'].includes(b.action)&&b.room)){const r=await roomAction(db,id,p,b);if(r)return r;}
 if(b.action==='loadout'){if(!validLoadout(p,b))return Response.json({error:'Pick troops and gear you own.'});p.deployedSize=b.size;p.weapon=b.weapon;p.armor=b.armor;p.tools=b.tools;await save();return Response.json({profile:p});}
 if(b.action==='profile')return Response.json({profile:p});
 if(b.action==='buy'){
 let cost=0;
 if(b.item==='size'&&p.size<10000){cost=prices.size;p.size=Math.min(10000,p.size+10);}
 else if(b.item==='armor'&&Number.isInteger(b.index)&&b.index>0&&b.index<armors.length&&!p.armors.includes(b.index)){cost=armors[b.index].price;p.armor=b.index;p.armors.push(b.index);}
 else if(b.item==='tier'&&p.tier<armyRanks.length-1){cost=armyRanks[p.tier+1].price;p.tier++;}
 else if(b.item==='ammo'&&p.ammo<10){cost=prices.ammo*(p.ammo+1);p.ammo++;}
 else if(b.item==='weapon'&&Number.isInteger(b.index)&&b.index>0&&b.index<weapons.length&&!p.weapons.includes(b.index)){cost=weapons[b.index].price;p.weapons.push(b.index);p.weapon=b.index;}
 else return Response.json({error:'You already have this.'});
 if(p.coins<cost)return Response.json({error:'You need more coins.'}); p.coins-=cost;await save();return Response.json({profile:p});
 }
 if(b.action==='equip'){if(p.weapons.includes(b.index)){p.weapon=b.index;await save();}return Response.json({profile:p});}
 if(b.action==='newcup'){p.cup=0;p.cupArmies=createCupArmies(battleProfile(p).size);p.cupId=crypto.randomUUID();p.cupLosses=[0,0,0,0];await save();return Response.json({profile:p});}
 if(b.action==='create'){
 const mode=['solo','cup','room','queue'].includes(b.mode)?b.mode:'solo';
 if(mode==='queue'){
 const found:any=await db.prepare("SELECT id FROM matches WHERE mode='queue' AND guest IS NULL AND host!=? AND updated>? ORDER BY updated LIMIT 1").bind(id,Date.now()-30000).first();
 if(found){const r=await db.prepare('UPDATE matches SET guest=?,updated=? WHERE id=? AND guest IS NULL').bind(id,Date.now(),found.id).run();if(r.meta.changes)return Response.json({room:found.id,role:'guest',profile:p});}
 }
 if(mode==='cup'&&p.cup>=4)return Response.json({error:'You won the cup! Start a new cup first.'});
 let opponent=null,cupMeta=null;
 if(mode==='cup'){
  let changed=false;
  if(!Array.isArray(p.cupArmies)||p.cupArmies.length!==4){p.cupArmies=createCupArmies(battleProfile(p).size);changed=true;}
  if(!p.cupId){p.cupId=crypto.randomUUID();changed=true;}
  if(!Array.isArray(p.cupLosses)||p.cupLosses.length!==4){p.cupLosses=[0,0,0,0];changed=true;}
  if(changed)await save();
  opponent={...p.cupArmies[p.cup],retryEase:cupRetryEase(p.cupLosses[p.cup])};
  cupMeta={cupId:p.cupId,round:p.cup};
 }else if(mode==='solo')opponent=normalOpponent(battleProfile(p));
 const reward=winReward(mode,p.cup);
 const rid=crypto.randomUUID().replaceAll('-','').slice(0,8).toUpperCase();
 await db.prepare('INSERT INTO matches (id,host,mode,state,updated,reward) VALUES (?,?,?,?,?,?)').bind(rid,id,mode,JSON.stringify({profile:battleProfile(p),opponent,cupMeta}),Date.now(),reward).run();
 return Response.json({room:rid,role:'host',profile:p,battleProfile:battleProfile(p),reward,opponent});
 }
 if(b.action==='join'){
 const rid=String(b.room).trim().toUpperCase();
 const r=await db.prepare("UPDATE matches SET guest=?,updated=? WHERE id=? AND guest IS NULL AND host!=? AND mode IN ('room','queue') AND updated>?").bind(id,Date.now(),rid,id,Date.now()-180000).run();
 return Response.json(r.meta.changes?{room:rid,role:'guest',profile:p}:{error:'Room not found or full.'});
 }
 const m:any=await db.prepare('SELECT * FROM matches WHERE id=? AND (host=? OR guest=?)').bind(b.room,id,id).first();
 if(!m)return Response.json({error:'This match has closed.'},{status:404});
 if(b.action==='leave'){if(id===m.host)await db.prepare('DELETE FROM matches WHERE id=?').bind(m.id).run();else await db.prepare('UPDATE matches SET guest=NULL WHERE id=?').bind(m.id).run();return Response.json({ok:true});}
 if(b.action==='sync'){
 if(id===m.host&&b.state&&JSON.stringify(b.state).length<180000)await db.prepare('UPDATE matches SET state=?,updated=? WHERE id=?').bind(JSON.stringify({...b.state,cupMeta:JSON.parse(m.state).cupMeta??null}),Date.now(),m.id).run();
 if(id===m.guest&&b.input&&JSON.stringify(b.input).length<1200)await db.prepare('UPDATE matches SET input=?,updated=? WHERE id=?').bind(JSON.stringify(b.input),Date.now(),m.id).run();
 const gp:any=m.guest?await db.prepare('SELECT data FROM players WHERE id=?').bind(m.guest).first():null;
 return Response.json({state:JSON.parse(m.state),input:JSON.parse(m.input),guest:!!m.guest,guestProfile:gp?JSON.parse(gp.data):null,updated:m.updated});
 }
 if(b.action==='claim'){
 const st=JSON.parse(m.state);if(!['blue','red'].includes(st.winner))return Response.json({error:'The match is still on.'});
 const bit=id===m.host?1:2; const win=st.winner===(id===m.host?'blue':'red');
 const reward=win?m.reward:0;
 if(m.rewarded&bit)return Response.json({profile:p,reward});
 const statements=[];
 const meta=st.cupMeta;
 if(!win&&m.mode==='cup'&&meta&&Number.isInteger(meta.round)&&meta.round>=0&&meta.round<4){
  const path=`$.cupLosses[${meta.round}]`;
  statements.push(db.prepare(`UPDATE players SET data=json_set(data,?,coalesce(json_extract(data,?),0)+1) WHERE id=? AND json_extract(data,'$.cupId')=? AND json_extract(data,'$.cup')=? AND EXISTS(SELECT 1 FROM matches WHERE id=? AND (rewarded & ?)=0)`).bind(path,path,id,meta.cupId,meta.round,m.id,bit));
 }
 if(win)statements.push(db.prepare(`UPDATE players SET data=json_set(data,'$.coins',json_extract(data,'$.coins')+?,'$.wins',json_extract(data,'$.wins')+1,'$.cup',json_extract(data,'$.cup')+?,'$.trophies',json_extract(data,'$.trophies')+CASE WHEN ?=1 AND json_extract(data,'$.cup')=3 THEN 1 ELSE 0 END) WHERE id=? AND EXISTS(SELECT 1 FROM matches WHERE id=? AND (rewarded & ?)=0)`).bind(reward,m.mode==='cup'?1:0,m.mode==='cup'?1:0,id,m.id,bit));
 statements.push(db.prepare('UPDATE matches SET rewarded=rewarded|? WHERE id=? AND (rewarded & ?)=0').bind(bit,m.id,bit));
 await db.batch(statements);
 const fresh:any=await db.prepare('SELECT data FROM players WHERE id=?').bind(id).first();p=JSON.parse(fresh.data);
 return Response.json({profile:p,reward});
 }
 return Response.json({error:'Please try again.'},{status:400});
 }catch(e){console.error(e);return Response.json({error:'Could not link up. Please try again.'},{status:500});}
}
