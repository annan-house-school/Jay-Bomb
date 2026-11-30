import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {partyAction} from '../app/api/game/party.mjs';
import {PartyCall} from '../app/game/voice.mjs';
const sql=new DatabaseSync(':memory:');for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8').replaceAll('--> statement-breakpoint',''));
const db={prepare(q){return {bind(...a){return {async first(){return sql.prepare(q).get(...a)||null;},async all(){return {results:sql.prepare(q).all(...a)};},async run(){return {meta:{changes:Number(sql.prepare(q).run(...a).changes)}};}};}};}};
const users=Array.from({length:6},()=>crypto.randomUUID()),sessions=users.map(()=>crypto.randomUUID());
sql.prepare('INSERT INTO rooms(id,host,mode,updated) VALUES (?,?,?,?)').run('FRIENDS',users[0],'room',Date.now());
for(let slot=0;slot<5;slot++)sql.prepare('INSERT INTO room_members(key,room,player,slot,profile,updated) VALUES (?,?,?,?,?,?)').run('FRIENDS:'+slot,'FRIENDS',users[slot],slot,'{}',Date.now());
const api=async(slot,action,b={})=>(await partyAction(db,users[slot],{action,room:'FRIENDS',...b})).json();
assert((await api(5,'partySync')).error);assert.equal((await api(0,'partySync')).members.length,5);
let r=await api(0,'partyInvite',{target:1});assert.equal(r.members[1].status,'invited');assert.equal(r.members[1].invitedBy,0);assert.equal(r.members[1].session,'');
await api(1,'partyDecline');assert.equal((await api(1,'partySync')).members[1].status,'left');
for(let i=0;i<5;i++)await api(i,'partyJoin',{session:sessions[i]});
assert.equal((await api(0,'partySync',{session:sessions[0],muted:true})).members[0].muted,true);
await api(2,'partyInvite',{target:0});assert.equal((await api(0,'partySync')).members[0].status,'joined');
assert((await api(0,'partySignal',{session:'wrong',target:1,targetSession:sessions[1],signal:{type:'offer',sdp:'sdp'}})).error);
assert((await api(0,'partySignal',{session:sessions[0],target:1,targetSession:sessions[1],signal:{type:'video',sdp:'bad'}})).error);
r=await api(0,'partySignal',{session:sessions[0],target:1,targetSession:sessions[1],signal:{type:'offer',sdp:'test-audio-offer'}});assert(!r.error);
r=await api(1,'partySync',{session:sessions[1]});assert.equal(r.signals.length,1);assert.equal(r.signals[0].sender,0);
assert.equal((await api(2,'partySync',{session:sessions[2]})).signals.length,0);assert.equal((await api(1,'partySync',{session:sessions[1],after:r.signals[0].id})).signals.length,0);
await api(1,'partyLeave',{session:'stale-session'});assert.equal((await api(1,'partySync')).members[1].status,'joined');
await api(1,'partyLeave',{session:sessions[1]});assert.equal((await api(1,'partySync')).members[1].session,'');assert((await api(0,'partySignal',{session:sessions[0],target:1,targetSession:sessions[1],signal:{type:'offer',sdp:'x'}})).error);
const fresh=crypto.randomUUID();await api(1,'partyJoin',{session:fresh});assert.equal((await api(1,'partySync',{session:fresh})).signals.length,0);
sql.prepare('UPDATE party_members SET updated=? WHERE slot=4').run(Date.now()-30000);assert.equal((await api(0,'partySync')).members[4].status,'reconnecting');
await api(2,'partyInvite',{target:4});assert.equal((await api(0,'partySync')).members[4].status,'reconnecting');
sql.prepare('UPDATE party_members SET updated=? WHERE slot=4').run(Date.now()-130000);assert.equal((await api(0,'partySync')).members[4].status,'left');
sql.prepare('UPDATE room_members SET ready=-1 WHERE slot=3').run();assert((await api(3,'partySync')).error);assert.equal((await api(0,'partySync')).members.length,4);
sql.prepare("UPDATE rooms SET phase='battle'").run();assert(!((await api(2,'partySync',{session:sessions[2]})).error));sql.prepare("UPDATE rooms SET phase='ended'").run();assert(!((await api(2,'partySync',{session:sessions[2]})).error));sql.prepare("UPDATE rooms SET phase='closed'").run();assert((await api(2,'partySync')).error);
console.log('Passed five-member invites, opt-in joins, decline, mute, room-only signaling, invalid messages, message cursors, stale-session protection, leave, expiry, and voice through fight/results.');

// Exercise the complete offer/answer and audio path without taking a real microphone.
class Peer {constructor(config){this.config=config;this.connectionState='new';this.signalingState='stable';this.tracks=[];this.candidates=[];}addTrack(t){this.tracks.push(t);}async createOffer(){return {type:'offer',sdp:'audio-offer'};}async createAnswer(){return {type:'answer',sdp:'audio-answer'};}async setLocalDescription(d){this.localDescription=d;this.signalingState=d.type==='offer'?'have-local-offer':'stable';}async setRemoteDescription(d){this.remoteDescription=d;this.signalingState=d.type==='offer'?'have-remote-offer':'stable';}async addIceCandidate(c){this.candidates.push(c);}close(){this.connectionState='closed';}}
function client(slot){const track={enabled:true,stopped:false,stop(){this.stopped=true;}},stream={getAudioTracks:()=>[track],getTracks:()=>[track]},sounds=[];let captures=0;const messages=[];const call=new PartyCall({Peer,media:async constraints=>{captures++;assert.equal(constraints.video,false);return stream;},audio:()=>{const a={volume:1,played:0,async play(){this.played++;},pause(){this.paused=true;}};sounds.push(a);return a;},send:async m=>messages.push(m)});return {call,track,stream,sounds,messages,get captures(){return captures;}};}
const cs=Array.from({length:5},(_,slot)=>client(slot));assert(cs.every(c=>c.captures===0));
for(let i=0;i<5;i++){await cs[i].call.capture();cs[i].call.begin(i,sessions[i],[{urls:'stun:test'}]);}
const members=cs.map((c,slot)=>({slot,status:'joined',session:sessions[slot]}));for(const c of cs)await c.call.reconcile(members);assert(cs.every(c=>c.call.peers.size===4));
for(let pass=0;pass<3;pass++)for(let slot=0;slot<5;slot++){const messages=cs[slot].messages.splice(0);for(const m of messages)await cs[m.target].call.signal({sender:slot,session:m.session,signal:m.signal});}
for(const c of cs)for(const p of c.call.peers.values())assert(p.pc.remoteDescription);
const a=cs[0].call.peers.get(1);a.pc.ontrack({streams:[cs[1].stream]});await Promise.resolve();assert.equal(a.sound.srcObject,cs[1].stream);assert.equal(a.sound.played,1);
cs[0].call.mute(true);assert.equal(cs[0].track.enabled,false);cs[0].call.mute(false);assert.equal(cs[0].track.enabled,true);cs[0].call.loudness(.4);assert.equal(a.sound.volume,.4);
const buffered=client(0);await buffered.call.capture();buffered.call.begin(0,sessions[0],[]);const peer=buffered.call.add(1,sessions[1]);await buffered.call.signal({sender:1,session:sessions[1],signal:{type:'candidate',candidate:{candidate:'early'}}});assert.equal(peer.pending.length,1);
for(const c of cs)c.call.close();assert(cs.every(c=>c.track.stopped&&c.call.peers.size===0));assert.equal(a.sound.srcObject,null);
let resolve;const race=new PartyCall({Peer,media:()=>new Promise(r=>resolve=r)});const capturing=race.capture();race.close();const track={stop(){this.stopped=true;}};resolve({getTracks:()=>[track]});await assert.rejects(capturing);assert(track.stopped);
console.log('Passed audio-only explicit mic start, full five-way offers/answers, remote playback, mute/unmute, volume, early ICE buffering, peer cleanup, mic stop and late-permission cleanup.');

// Simulate network handoffs, one-sided failures, and short heartbeat gaps.
let clock=0;const reconnect=Array.from({length:5},(_,i)=>client(i));
for(let i=0;i<5;i++){reconnect[i].call.now=()=>clock;await reconnect[i].call.capture();reconnect[i].call.begin(i,sessions[i],[]);await reconnect[i].call.reconcile(members);}
async function deliver(){for(let pass=0;pass<5;pass++)for(let slot=0;slot<5;slot++)for(const m of reconnect[slot].messages.splice(0))await reconnect[m.target].call.signal({sender:slot,session:m.session,signal:m.signal});}
await deliver();for(const c of reconnect)for(const p of c.call.peers.values()){p.pc.connectionState='connected';p.pc.onconnectionstatechange();}
const original=reconnect[0].call.peers.get(1),unrelated=reconnect[0].call.peers.get(2);
reconnect[0].call.mute(true);reconnect[0].call.loudness(.25);
// A delayed presence poll must not close healthy voice or revoke an invitation.
await reconnect[0].call.reconcile(members.map(m=>m.slot===1?{...m,status:'reconnecting'}:m));assert.equal(reconnect[0].call.peers.get(1),original);assert.equal(original.pc.connectionState,'connected');
clock=21000;original.pc.connectionState='failed';original.pc.onconnectionstatechange();await reconnect[0].call.recover();await deliver();
const repaired=reconnect[0].call.peers.get(1),remote=reconnect[1].call.peers.get(0);assert.notEqual(repaired,original);assert.equal(original.pc.connectionState,'closed');assert.equal(repaired.link,remote.link);assert(repaired.pc.remoteDescription);assert(remote.pc.remoteDescription);assert.equal(repaired.sound.volume,.25);assert.equal(reconnect[0].track.enabled,false);assert.equal(reconnect[0].captures,1);assert.equal(reconnect[0].call.peers.get(2),unrelated);
// Late messages from before the handoff cannot replace the new connection.
await reconnect[1].call.signal({sender:0,session:sessions[0],signal:{type:'offer',sdp:'stale',link:original.link,revision:original.revision}});assert.equal(reconnect[1].call.peers.get(0),remote);
await reconnect[1].call.signal({sender:0,session:sessions[0],signal:{type:'candidate',candidate:{candidate:'stale'},link:original.link}});assert.equal(remote.pc.candidates.length,0);
// An answering device asks its caller to restart only their pair.
clock=45000;remote.pc.connectionState='failed';remote.pc.onconnectionstatechange();await reconnect[1].call.recover();await deliver();assert.notEqual(reconnect[0].call.peers.get(1),repaired);assert.equal(reconnect[0].call.peers.get(2),unrelated);
// Short disconnects get a grace period rather than tearing working calls down.
const brief=reconnect[0].call.peers.get(2);clock=50000;brief.pc.connectionState='disconnected';brief.pc.onconnectionstatechange();await reconnect[0].call.recover();assert.equal(reconnect[0].call.peers.get(2),brief);brief.pc.connectionState='connected';brief.pc.onconnectionstatechange();clock=60000;await reconnect[0].call.recover();assert.equal(reconnect[0].call.peers.get(2),brief);
for(const c of reconnect)c.call.close();
console.log('Passed automatic caller/answerer recovery, unchanged healthy peers, short disconnect grace, delayed roster heartbeats, stale signal isolation and retained mic/mute/volume across repairs.');

// Real request aborts free the poll loop; a later request can succeed.
const {partyRequest}=await import('../app/game/party-request.mjs');
await assert.rejects(partyRequest('room','player','partySync',{},(_url,options)=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(Error('aborted'),{name:'AbortError'})))),10),/Trying again/);
const recovered=await partyRequest('room','player','partySync',{},async()=>({ok:true,json:async()=>({members:[]})}));assert.deepEqual(recovered.members,[]);
const {voiceServers}=await import('../app/api/game/voice-servers.mjs');const ice=await voiceServers();const turn=ice.find(s=>Array.isArray(s.urls)&&s.urls.some(u=>u.startsWith('turn:')));assert(turn);assert(turn.urls.some(u=>u.startsWith('turns:')));assert(Number(turn.username.split(':')[0])>Date.now()/1000+3600);assert(turn.credential.length>20);const custom=[{urls:'turn:my-server.example:443',username:'own',credential:'own'}];assert.equal(await voiceServers(custom),custom);
console.log('Passed timeout recovery and authenticated UDP/TCP/TLS relay configuration for cross-network calls; live relay allocation still needs external network verification.');
