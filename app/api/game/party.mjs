import {voiceServers} from './voice-servers.mjs';
const fail=error=>Response.json({error});
const sessionOK=s=>typeof s==='string'&&/^[-a-zA-Z0-9]{20,80}$/.test(s);
export async function partyAction(db,id,b,iceServers){
 const now=Date.now(),room=String(b.room||'').trim().toUpperCase();
 const r=await db.prepare('SELECT * FROM rooms WHERE id=?').bind(room).first();
 const me=await db.prepare('SELECT * FROM room_members WHERE room=? AND player=?').bind(room,id).first();
 if(!r||r.phase==='closed'||!me||me.ready===-1)return fail('You left this room. Join a room to talk.');
 const key=room+':'+me.slot;
 let self=await db.prepare('SELECT * FROM party_members WHERE key=? AND player=?').bind(key,id).first();
 if(b.action==='partyInvite'){
  if(!Number.isInteger(b.target)||b.target===me.slot)return fail('Pick a friend in your room.');
  const friend=await db.prepare('SELECT * FROM room_members WHERE room=? AND slot=? AND ready!=-1').bind(room,b.target).first();
  if(!friend)return fail('Your friend has left the room.');
  await db.prepare("INSERT INTO party_members (key,room,player,slot,status,invited_by,updated) VALUES (?,?,?,?, 'invited',?,?) ON CONFLICT(key) DO UPDATE SET player=excluded.player,status='invited',session='',muted=0,invited_by=excluded.invited_by,updated=excluded.updated WHERE party_members.player!=excluded.player OR party_members.status!='joined' OR party_members.updated<?").bind(room+':'+b.target,room,friend.player,b.target,me.slot,now,now-120000).run();
 }
 if(b.action==='partyJoin'){
  if(!sessionOK(b.session))return fail('Please join the party again.');
  await db.prepare("INSERT INTO party_members (key,room,player,slot,status,session,muted,updated) VALUES (?,?,?,?,'joined',?,0,?) ON CONFLICT(key) DO UPDATE SET player=excluded.player,status='joined',session=excluded.session,muted=0,updated=excluded.updated").bind(key,room,id,me.slot,b.session,now).run();
  await db.prepare('DELETE FROM party_signals WHERE room=? AND (sender=? OR target=?)').bind(room,me.slot,me.slot).run();
 }else if(b.action==='partyLeave'){
  if(self&&self.session===b.session)await db.prepare("UPDATE party_members SET status='left',session='',muted=1,updated=? WHERE key=? AND player=? AND session=?").bind(now,key,id,b.session).run();
 }else if(b.action==='partyDecline'){
  await db.prepare("UPDATE party_members SET status='left',session='',updated=? WHERE key=? AND player=? AND status='invited'").bind(now,key,id).run();
 }else if(b.action==='partySync'||b.action==='partySignal'){
  if(self?.status==='joined'&&self.session===b.session){
   await db.prepare('UPDATE party_members SET updated=?,muted=? WHERE key=? AND player=? AND session=?').bind(now,typeof b.muted==='boolean'?(b.muted?1:0):self.muted,key,id,b.session).run();
  }else if(b.session)return fail('Your voice chat ended. Tap Join Party to talk again.');
  if(b.action==='partySignal'){
   const target=await db.prepare("SELECT p.* FROM party_members p JOIN room_members m ON m.room=p.room AND m.slot=p.slot AND m.player=p.player WHERE p.room=? AND p.slot=? AND p.status='joined' AND p.updated>? AND m.ready!=-1").bind(room,b.target,now-120000).first();
   if(!self||self.status!=='joined'||self.session!==b.session||!target||target.slot===me.slot||target.session!==b.targetSession)return fail('Your friend is not in voice chat now.');
   const v=b.signal,valid=v&&(v.revision===undefined||(Number.isSafeInteger(v.revision)&&v.revision>=0&&v.revision<=1000000000))&&(!v.link||(typeof v.link==='string'&&v.link.length<=80))&&((v.type==='reconnect')||(['offer','answer'].includes(v.type)&&typeof v.sdp==='string'&&v.sdp.length<=24000)||(v.type==='candidate'&&v.candidate&&typeof v.candidate.candidate==='string'&&v.candidate.candidate.length<=2000));
   if(!valid)return fail('Voice link could not be made. Try joining again.');
   const count=await db.prepare('SELECT count(*) AS n FROM party_signals WHERE room=? AND sender=? AND created>?').bind(room,me.slot,now-10000).first();
   if(count.n>=120)return fail('Voice is busy. Try again in a moment.');
   await db.prepare('INSERT INTO party_signals (room,sender,target,sender_session,target_session,payload,created) VALUES (?,?,?,?,?,?,?)').bind(room,me.slot,target.slot,b.session,target.session,JSON.stringify(v),now).run();
  }
 }
 const rows=await db.prepare('SELECT m.slot,p.status,p.session,p.muted,p.invited_by,p.updated FROM room_members m LEFT JOIN party_members p ON p.room=m.room AND p.slot=m.slot AND p.player=m.player WHERE m.room=? AND m.ready!=-1 ORDER BY m.slot').bind(room).all();
 const members=rows.results.map(p=>({slot:p.slot,status:p.status==='joined'?(now-p.updated>=120000?'left':now-p.updated>=20000?'reconnecting':'joined'):p.status||'none',session:p.status==='joined'&&now-p.updated<120000?p.session:'',muted:!!p.muted,invitedBy:p.invited_by}));
 const signals=b.session?await db.prepare('SELECT id,sender,sender_session,payload FROM party_signals WHERE room=? AND target=? AND target_session=? AND id>? AND created>? ORDER BY id LIMIT 100').bind(room,me.slot,b.session,Number.isSafeInteger(b.after)?b.after:0,now-60000).all():{results:[]};
 // Connection messages expire; no voice recording is sent to this database.
 await db.prepare('DELETE FROM party_signals WHERE id IN (SELECT id FROM party_signals WHERE created<? LIMIT 200)').bind(now-60000).run();
 return Response.json({ownSlot:me.slot,members,signals:signals.results.map(s=>({id:s.id,sender:s.sender,session:s.sender_session,signal:JSON.parse(s.payload)})),iceServers:await voiceServers(iceServers)});
}
