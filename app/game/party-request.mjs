// Bound each request so a lost network cannot freeze voice heartbeats or signaling.
export async function partyRequest(room,player,action,data={},fetcher=globalThis.fetch,timeout=8000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{const res=await fetcher('/api/game',{method:'POST',headers:{'Content-Type':'application/json','x-player':player},body:JSON.stringify({action,room,...data}),keepalive:action==='partyLeave',signal:controller.signal});if(!res.ok)throw Error('Voice link lost. Trying again…');const r=await res.json();if(r.error)throw Error(r.error);return r;}
 catch(e){if(e.name==='AbortError')throw Error('Voice link lost. Trying again…');throw e;}
 finally{clearTimeout(timer);}
}
