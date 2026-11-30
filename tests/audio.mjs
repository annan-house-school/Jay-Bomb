import assert from 'node:assert/strict';
import {GameAudio} from '../app/game/audio.mjs';
let starts=0,stops=0;
const param=()=>({value:0,setValueAtTime(v){this.value=v;},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),start(){starts++;},stop(){stops++;}});
class Context{
 constructor(){this.currentTime=0;this.state='running';this.sampleRate=8000;this.destination={};}
 createDynamicsCompressor(){return node();}createGain(){return node();}createOscillator(){return node();}
 createBufferSource(){return node();}createBiquadFilter(){return node();}
 createBuffer(channels,size){return {getChannelData(){return new Float32Array(size);}};}
 async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
}
globalThis.window={AudioContext:Context};
const audio=new GameAudio();
assert.equal(audio.context,null,'no sound starts before a tap');audio.unlock();assert(starts>0,'music schedules bass, melody and drums');
assert.equal(audio.musicBus.gain.value,.35*.22);assert.equal(audio.fxBus.gain.value,.6*.36);
audio.configure(false,true);assert.equal(audio.musicBus.gain.value,0);let before=starts;audio.effect('build');assert(starts>before,'effects still work with music off');
audio.configure(true,false);assert.equal(audio.fxBus.gain.value,0);before=starts;audio.effect('shot');assert.equal(starts,before,'effects off is independent of music');
audio.configure(false,true);for(const kind of ['shot','blast','hit','build','reload','start','win','lose','coin']){audio.context.currentTime+=1;before=starts;audio.effect(kind);assert(starts>before,kind+' has a sound');}
audio.context.currentTime+=1;audio.effect('shot');before=starts;audio.effect('shot');assert.equal(starts,before,'rapid bot shots are limited');
audio.setHidden(true);before=starts;audio.schedule();audio.effect('win');assert.equal(starts,before);assert.equal(audio.context.state,'suspended');
audio.setHidden(false);assert.equal(audio.context.state,'running');
const context=audio.context;audio.destroy();assert.equal(context.state,'closed');assert.equal(audio.nodes.size,0);assert(stops>0);
console.log('Passed gesture start, music scheduling, separate mutes, volume buses, 8 game sounds, shot limit, hidden-tab pause and cleanup.');
