// Changing an audio output never stops or replaces a microphone track.
export class VoiceOutput {
 constructor({nav=globalThis.navigator,makeAudio=()=>document.createElement('audio')}={}){this.nav=nav;this.makeAudio=makeAudio;this.deviceId='';this.label='Phone sound';this.revision=0;}
 async route(audio){if(!this.deviceId)return;if(typeof audio.setSinkId!=='function')throw Error('This browser cannot switch speakers.');await audio.setSinkId(this.deviceId);}
 async choose(sounds){
  const started=this.revision,probe=this.makeAudio();
  try{
   if(typeof probe.setSinkId!=='function')return {manual:true};
   let device;
   if(typeof this.nav?.mediaDevices?.selectAudioOutput==='function')device=await this.nav.mediaDevices.selectAudioOutput();
   else if(this.nav?.mediaDevices?.enumerateDevices){const devices=await this.nav.mediaDevices.enumerateDevices();device=devices.find(d=>d.kind==='audiooutput'&&!['default','communications'].includes(d.deviceId)&&/\b(loudspeaker|speakers?|haut.parleur)\b/i.test(d.label)&&!/earpiece|headphone|headset/i.test(d.label));}
   if(started!==this.revision)return {cancelled:true};
   if(!device?.deviceId)return {manual:true};
   return await this.set(device.deviceId,device.label||'Chosen speaker',sounds,probe);
  }finally{probe.remove?.();}
 }
 async set(id,label,sounds,probe){const revision=++this.revision,previous=this.deviceId,targets=[...new Set([...(probe?[probe]:[]),...sounds])];
  const results=await Promise.allSettled(targets.map(async audio=>{if(typeof audio.setSinkId!=='function')throw Error('This browser cannot switch speakers.');await audio.setSinkId(id);}));
  if(revision!==this.revision)return {cancelled:true};
  if(results.some(r=>r.status==='rejected')){await Promise.allSettled(targets.map(audio=>audio.setSinkId?.(previous)));throw Error('The speaker did not change. Use your phone’s sound menu.');}
  this.deviceId=id;this.label=label;return {manual:false,label};
 }
 async reset(sounds){return this.set('','Phone sound',sounds);}
 cancel(){this.revision++;}
}
