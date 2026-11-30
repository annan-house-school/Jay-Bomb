export function stickAxes(dx,dy,radius=40,horizontal=false){
 let x=dx/radius,y=horizontal?0:dy/radius;
 const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}
 return {x:Math.abs(x)<.08?0:x,y:Math.abs(y)<.08?0:y};
}
export function turnYaw(yaw,axis,dt){return yaw-Math.max(-1,Math.min(1,axis))*2.7*dt;}
export function controlMode(choice='auto',touchPoints=0,coarse=false){
 if(choice==='touch'||choice==='keys')return choice;
 return touchPoints>0||coarse?'touch':'keys';
}
export function keyboardKey(event){
 return ({KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d'})[event.code]||String(event.key||'').toLowerCase();
}
export function typingTarget(target){return !!(target?.closest?.('input,select,textarea,[contenteditable="true"],[role="textbox"],dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(target?.tagName));}
