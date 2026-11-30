import {battleProfile} from '../../game/loadout.mjs';
import {arenaInfo} from '../../game/arenas.mjs';
import {teams} from '../../game/teams.mjs';
const fail=text=>Response.json({error:text});
export async function roomAction(db,id,p,b){
 const now=Date.now();let room;
 if(b.action==='create'&&['room','queue'].includes(b.mode)){
  if(b.mode==='queue'){
   const found=await db.prepare("SELECT id FROM rooms WHERE mode='queue' AND phase='lobby' AND host!=? AND updated>? AND (SELECT count(*) FROM room_members WHERE room=rooms.id)<2 LIMIT 1").bind(id,now-30000).first();
   if(found)return roomAction(db,id,p,{action:'join',room:found.id});
  }
  const code=crypto.randomUUID().replaceAll('-','').slice(0,8).toUpperCase();
  await db.batch([
   db.prepare('INSERT INTO rooms (id,host,mode,arena,updated) VALUES (?,?,?,?,?)').bind(code,id,b.mode,arenaInfo(b.arena).id,now),
   db.prepare('INSERT INTO room_members (key,room,player,slot,profile,updated) VALUES (?,?,?,?,?,?)').bind(code+':0',code,id,0,JSON.stringify(battleProfile(p)),now)
  ]);room=await db.prepare('SELECT * FROM rooms WHERE id=?').bind(code).first();
 }else{
  room=await db.prepare('SELECT * FROM rooms WHERE id=?').bind(String(b.room||'').trim().toUpperCase()).first();
  if(!room)return ['join','roomReady','roomStart'].includes(b.action)?fail('Room not found. Ask your friend for a new code.'):null;
 }
 let member=await db.prepare('SELECT * FROM room_members WHERE room=? AND player=?').bind(room.id,id).first();
 if(b.action==='join'&&!member){
  if(room.phase!=='lobby')return fail('This fight has started. Join a new room.');
  const max=room.mode==='queue'?2:5;
  for(let slot=1;slot<max&&!member;slot++){
   const r=await db.prepare("INSERT OR IGNORE INTO room_members (key,room,player,slot,profile,updated) SELECT ?,?,?,?,?,? WHERE (SELECT phase FROM rooms WHERE id=?)='lobby' AND NOT EXISTS(SELECT 1 FROM room_members WHERE room=? AND player=?)").bind(room.id+':'+slot,room.id,id,slot,JSON.stringify(battleProfile(p)),now,room.id,room.id,id).run();
   if(r.meta.changes)member=await db.prepare('SELECT * FROM room_members WHERE room=? AND player=?').bind(room.id,id).first();
  }
  if(!member)member=await db.prepare('SELECT * FROM room_members WHERE room=? AND player=?').bind(room.id,id).first();
  if(!member)return fail('This room is full. Five players can play in one room.');
 }
 if(!member)return fail('You are not in this room.');
 if(b.action==='leave'){
  await db.prepare("UPDATE party_members SET status='left',session='',muted=1,updated=? WHERE room=? AND player=?").bind(now,room.id,id).run();
  if(room.host===id){if(room.phase!=='ended')await db.prepare("UPDATE rooms SET phase='closed' WHERE id=?").bind(room.id).run();}
  else if(['lobby','countdown'].includes(room.phase))await db.batch([db.prepare('DELETE FROM room_members WHERE key=?').bind(member.key),db.prepare("UPDATE rooms SET phase='lobby',start_at=NULL WHERE id=? AND phase='countdown'").bind(room.id)]);
  else await db.prepare("UPDATE room_members SET ready=-1,input='{}',updated=? WHERE key=?").bind(now,member.key).run();
  return Response.json({ok:true});
 }
 if(room.phase==='closed')return fail('The host left the room. Go back to camp to play again.');
 if(b.action==='roomReady'){
  if(room.phase!=='lobby')return fail('The fight is starting. You cannot change your army now.');
  await db.prepare("UPDATE room_members SET ready=?,profile=?,updated=? WHERE key=? AND (SELECT phase FROM rooms WHERE id=?)='lobby'").bind(b.ready?1:0,JSON.stringify(battleProfile(p)),now,member.key,room.id).run();
 }
 if(b.action==='roomStart'){
  if(room.host!==id)return fail('The host starts the fight once everyone is ready.');
  const r=await db.prepare("UPDATE rooms SET phase='countdown',start_at=?,updated=? WHERE id=? AND phase='lobby' AND (SELECT count(*) FROM room_members WHERE room=?)>=2 AND NOT EXISTS(SELECT 1 FROM room_members WHERE room=? AND ready!=1)").bind(now+5000,now,room.id,room.id,room.id).run();
  if(!r.meta.changes)return fail('Wait until every player is ready.');
 }
 if(b.action==='sync'){
  if(room.host===id)await db.prepare("UPDATE rooms SET updated=? WHERE id=? AND phase IN ('lobby','countdown')").bind(now,room.id).run();
  if(b.input&&JSON.stringify(b.input).length<1200)await db.prepare('UPDATE room_members SET input=?,updated=? WHERE key=?').bind(JSON.stringify(b.input),now,member.key).run();
  else await db.prepare('UPDATE room_members SET updated=? WHERE key=?').bind(now,member.key).run();
  if(room.host===id&&room.phase==='battle'&&b.state&&Array.isArray(b.state.units)&&JSON.stringify(b.state).length<200000){
   const winner=b.state.winner;
   const validWinner=winner==='draw'||teams.some(t=>t.id===winner);
   await db.prepare("UPDATE rooms SET state=?,phase=?,updated=? WHERE id=? AND phase='battle'").bind(JSON.stringify(b.state),validWinner?'ended':'battle',now,room.id).run();
  }
 }
 if(b.action==='claim'){
  if(room.phase!=='ended')return fail('The fight is still on.');
  const state=JSON.parse(room.state),won=state.winner===teams[member.slot].id,reward=won?5000:0;
  const statements=[];
  if(won)statements.push(db.prepare("UPDATE players SET data=json_set(data,'$.coins',json_extract(data,'$.coins')+5000,'$.wins',json_extract(data,'$.wins')+1) WHERE id=? AND EXISTS(SELECT 1 FROM room_members WHERE key=? AND claimed=0)").bind(id,member.key));
  statements.push(db.prepare('UPDATE room_members SET claimed=1 WHERE key=? AND claimed=0').bind(member.key));await db.batch(statements);
  const fresh=await db.prepare('SELECT data FROM players WHERE id=?').bind(id).first();return Response.json({profile:JSON.parse(fresh.data),reward});
 }
 await db.prepare("UPDATE rooms SET phase='battle' WHERE id=? AND phase='countdown' AND start_at<=?").bind(room.id,now).run();
 room=await db.prepare('SELECT * FROM rooms WHERE id=?').bind(room.id).first();
 const roster=await db.prepare('SELECT * FROM room_members WHERE room=? ORDER BY slot').bind(room.id).all();
 const players=roster.results.map(m=>({slot:m.slot,profile:JSON.parse(m.profile),ready:m.ready===1,left:m.ready===-1,connected:now-m.updated<15000}));
 const host=roster.results.find(m=>m.slot===0);if(['battle','countdown'].includes(room.phase)&&host&&now-host.updated>20000)return fail('The host lost their link. Go back to camp to play again.');
 const inputs=room.host===id?roster.results.map(m=>({slot:m.slot,input:now-m.updated<3000&&m.ready!==-1?JSON.parse(m.input):{x:0,z:0,yaw:0,shoot:false},left:m.ready===-1})):[];
 member=roster.results.find(m=>m.player===id);
 return Response.json({room:room.id,role:room.host===id?'host':'guest',roomMode:true,profile:p,battleProfile:JSON.parse(member.profile),roomInfo:{phase:room.phase,arena:room.arena,ownSlot:member.slot,players,startAt:room.start_at,serverNow:now},state:JSON.parse(room.state),inputs});
}
