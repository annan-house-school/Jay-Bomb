import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const base='http://127.0.0.1:5173';
const player=crypto.randomUUID(),friend=crypto.randomUUID();
let server;
async function boot(){
 server=spawn(process.execPath,['scripts/standalone.mjs','start'],{stdio:['ignore','pipe','pipe'],detached:true});
 let logs='';server.stdout.on('data',b=>logs+=b);server.stderr.on('data',b=>logs+=b);
 for(let i=0;i<120;i++){
  if(server.exitCode!==null)throw Error(logs);
  try{const r=await fetch(base);if(r.ok){assert.match(await r.text(),/JOSIAH ANNAN/);return;}}catch{}
  await new Promise(r=>setTimeout(r,500));
 }
 throw Error('Server did not start: '+logs);
}
async function stop(){if(!server)return;const p=server;server=null;if(p.exitCode!==null)return;try{process.kill(-p.pid,'SIGTERM');}catch(e){if(e.code!=='ESRCH')throw e;}await new Promise(r=>p.once('exit',r));}
async function api(body,id=player){const r=await fetch(base+'/api/game',{method:'POST',headers:{'content-type':'application/json','x-player':id},body:JSON.stringify(body)});assert.equal(r.status,200);const data=await r.json();assert.equal(data.error,undefined,JSON.stringify(data));return data;}
try{
 await boot();
 const p=await api({action:'profile'});assert.equal(p.profile.size,5);assert.equal(p.profile.coins,0);
 const match=await api({action:'create',mode:'solo'});assert.ok(match.room);
 await api({action:'sync',room:match.room,state:{winner:'blue',units:[]}});
 const claim=await api({action:'claim',room:match.room});assert.equal(claim.profile.coins,5000);
 const buy=await api({action:'buy',item:'weapon',index:1});assert.equal(buy.profile.coins,0);assert.equal(buy.profile.weapon,1);
 const room=await api({action:'create',mode:'room',arena:'snow'});assert.ok(room.room);
 const join=await api({action:'join',room:room.room},friend);assert.ok(join);
 await stop();await boot();
 const saved=await api({action:'profile'});assert.equal(saved.profile.weapon,1);assert.equal(saved.profile.wins,1);
 console.log('PASS: built home page, 5 starter troops, match, 5,000 coin win, gun purchase, friend room, and save after server restart.');
}finally{await stop();}
