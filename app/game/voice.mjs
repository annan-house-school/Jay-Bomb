import {VoiceOutput} from './speaker.mjs';
// Audio stays between party members. Signaling carries no voice recordings.
export class PartyCall {
 constructor({send=async(_value)=>{},onChange=(_value)=>{},onError=(_message)=>{},onMicLost=()=>{},media=null,Peer=null,audio=null,now=()=>Date.now()}={}){
  this.send=send;this.onChange=onChange;this.onError=onError;this.onMicLost=onMicLost;this.now=now;
  this.media=media||((constraints)=>navigator.mediaDevices.getUserMedia(constraints));
  this.Peer=Peer||globalThis.RTCPeerConnection;this.makeAudio=audio||(()=>{const element=document.createElement('audio');element.hidden=true;document.body.appendChild(element);return element;});this.output=new VoiceOutput({makeAudio:this.makeAudio});
  this.peers=new Map();this.stream=null;this.session='';this.muted=false;this.volume=1;this.generation=0;this.outgoing=Promise.resolve();this.sequence=0;
 }
 async capture(){const generation=++this.generation;const stream=await this.media({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});if(generation!==this.generation){stream.getTracks().forEach(t=>t.stop());throw Error('Voice chat closed.');}this.stream=stream;for(const t of stream.getAudioTracks())t.onended=()=>this.onMicLost();return stream;}
 begin(slot,session,iceServers){this.slot=slot;this.session=session;this.configure(iceServers);}
 configure(servers){if(JSON.stringify(this.iceServers)===JSON.stringify(servers))return;this.iceServers=servers;for(const p of this.peers.values()){try{p.pc.setConfiguration?.({iceServers:servers});}catch{}}}
 health(p){const ice=p.pc.iceConnectionState;return ['failed','disconnected','closed'].includes(ice)?ice:p.pc.connectionState||'connecting';}
 emit(){this.onChange([...this.peers].map(([slot,p])=>({slot,state:this.health(p),reconnecting:p.reconnecting,blocked:p.blocked})));}
 transmit(slot,p,signal){const session=this.session;p.outgoing=p.outgoing.catch(()=>{}).then(()=>{if(this.session!==session||this.peers.get(slot)!==p)return;return this.send({session,target:slot,targetSession:p.session,signal:{...signal,link:p.link,revision:p.revision}});}).catch(e=>{if(this.peers.get(slot)===p)this.onError('Voice link lost. Trying again…');});return p.outgoing;}
 add(slot,session,link='',revision=0){
  const pc=new this.Peer({iceServers:this.iceServers}),sound=this.makeAudio();sound.autoplay=true;sound.setAttribute?.('playsinline','');sound.volume=this.volume;
  const p={pc,sound,session,link,revision,pending:[],candidates:[],sent:false,blocked:false,started:this.now(),retryAt:this.now(),badSince:null,reconnecting:false,offering:false,outgoing:Promise.resolve()};this.peers.set(slot,p);
  for(const track of this.stream.getAudioTracks())pc.addTrack(track,this.stream);
  pc.onicecandidate=e=>{if(!e.candidate||this.peers.get(slot)!==p)return;const v=e.candidate.toJSON();if(p.sent)this.transmit(slot,p,{type:'candidate',candidate:v});else p.candidates.push(v);};
  pc.ontrack=e=>{sound.srcObject=e.streams[0]||new MediaStream([e.track]);this.play(p);};
  const changed=()=>{if(this.peers.get(slot)!==p)return;const state=this.health(p);if(state==='connected'){p.badSince=null;p.reconnecting=false;this.onError('');}else if(state==='disconnected'||state==='failed'){p.badSince??=this.now();p.reconnecting=true;}this.emit();};
  pc.onconnectionstatechange=changed;pc.oniceconnectionstatechange=changed;this.emit();return p;
 }
 async description(slot,p,value){await p.pc.setLocalDescription(value);if(this.peers.get(slot)!==p)return;await this.transmit(slot,p,{type:p.pc.localDescription.type,sdp:p.pc.localDescription.sdp});p.sent=true;for(const candidate of p.candidates.splice(0))this.transmit(slot,p,{type:'candidate',candidate});}
 async offer(slot,p){if(p.offering)return;p.offering=true;try{await this.description(slot,p,await p.pc.createOffer());}catch{if(this.peers.get(slot)===p){p.reconnecting=true;this.onError('Voice link lost. Trying again…');}}finally{p.offering=false;}}
 async play(p){try{await this.output.route(p.sound);}catch{this.onError('Your sound output changed. Tap Speaker / sound to pick it again.');}try{await p.sound.play();p.blocked=false;}catch{p.blocked=true;}this.emit();}
 hear(){for(const p of this.peers.values())if(p.sound.srcObject)this.play(p);}
 async recover(force=false,onlySlot=null){if(!this.stream||!this.session)return;const now=this.now();for(const [slot,p] of [...this.peers]){
   if(onlySlot!==null&&slot!==onlySlot)continue;const state=this.health(p);if(state==='connected'&&!force){p.badSince=null;p.reconnecting=false;continue;}
   if(state==='failed'||state==='disconnected')p.badSince??=now;
   const due=state==='failed'||state==='closed'||(state==='disconnected'&&now-p.badSince>=6000)||(['new','connecting'].includes(state)&&now-p.started>=20000);
   if(!force&&(!due||now-p.retryAt<15000))continue;
   p.retryAt=now;p.reconnecting=true;
   if(this.slot<slot){const session=p.session;this.drop(slot);const next=this.add(slot,session,crypto.randomUUID(),++this.sequence);next.reconnecting=true;await this.offer(slot,next);}
   else await this.transmit(slot,p,{type:'reconnect'});
  }this.emit();
 }
 async reconcile(members){if(!this.stream||!this.session)return;const live=members.filter(m=>m.slot!==this.slot&&['joined','reconnecting'].includes(m.status)&&m.session);
  for(const [slot,p] of [...this.peers])if(!live.some(m=>m.slot===slot&&m.session===p.session))this.drop(slot);
  for(const m of live){if(this.peers.has(m.slot)||m.status==='reconnecting')continue;const p=this.add(m.slot,m.session,this.slot<m.slot?crypto.randomUUID():'',this.slot<m.slot?++this.sequence:0);if(this.slot<m.slot)await this.offer(m.slot,p);}
  await this.recover();
 }
 async signal({sender,session,signal:s}){let p=this.peers.get(sender);if(!p||p.session!==session)return;
  try{
   if(s.type==='reconnect'){if(sender>this.slot&&(s.link===p.link||!s.link)&&this.now()-p.started>=8000){p.retryAt=0;p.reconnecting=true;await this.recover(true,sender);}return;}
   if(s.type==='offer'&&sender>this.slot)return;
   if(s.type==='offer'&&s.revision!==undefined&&s.revision<p.revision)return;
   if(s.type==='offer'&&s.link&&s.link!==p.link){this.drop(sender);p=this.add(sender,session,s.link,s.revision||0);p.reconnecting=true;}
   if(s.link&&s.link!==p.link)return;
   if(s.type==='candidate'){if(p.pc.remoteDescription)await p.pc.addIceCandidate(s.candidate);else p.pending.push(s.candidate);return;}
   if(s.type==='answer'&&p.pc.signalingState!=='have-local-offer')return;
   await p.pc.setRemoteDescription({type:s.type,sdp:s.sdp});for(const c of p.pending)await p.pc.addIceCandidate(c);p.pending=[];
   if(s.type==='offer')await this.description(sender,p,await p.pc.createAnswer());
  }catch{if(this.peers.get(sender)===p){p.reconnecting=true;this.onError('Voice link lost. Trying again…');}}
 }
 async chooseSpeaker(){const result=await this.output.choose([...this.peers.values()].map(p=>p.sound));this.hear();return result;}
 async phoneSound(){const result=await this.output.reset([...this.peers.values()].map(p=>p.sound));this.hear();return result;}
 mute(value){this.muted=value;for(const t of this.stream?.getAudioTracks()||[])t.enabled=!value;}
 loudness(value){this.volume=Math.max(0,Math.min(1,value));for(const p of this.peers.values())p.sound.volume=this.volume;}
 drop(slot){const p=this.peers.get(slot);if(!p)return;p.pc.onicecandidate=null;p.pc.ontrack=null;p.pc.onconnectionstatechange=null;p.pc.oniceconnectionstatechange=null;p.pc.close();p.sound.pause();p.sound.srcObject=null;p.sound.remove?.();this.peers.delete(slot);this.emit();}
 close(){this.output.cancel();this.generation++;this.session='';for(const slot of [...this.peers.keys()])this.drop(slot);for(const t of this.stream?.getTracks()||[]){t.onended=null;t.stop();}this.stream=null;}
}
