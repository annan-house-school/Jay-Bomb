// Open Relay's published static-auth service. Site-owned servers take priority.
// https://www.metered.ca/tools/openrelay/
const stun=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}];
let cached,refreshAt=0;
export async function voiceServers(config){
 if(Array.isArray(config)&&config.length)return config;
 if(cached&&Date.now()<refreshAt)return cached;
 const username=String(Math.floor(Date.now()/1000)+86400)+':army-party';
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode('openrelayprojectsecret'),{name:'HMAC',hash:'SHA-1'},false,['sign']);
 const signature=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(username)));
 const credential=btoa(String.fromCharCode(...signature));
 cached=[...stun,{urls:['turn:staticauth.openrelay.metered.ca:443?transport=udp','turn:staticauth.openrelay.metered.ca:443?transport=tcp','turns:staticauth.openrelay.metered.ca:443?transport=tcp'],username,credential}];refreshAt=Date.now()+3600000;return cached;
}
