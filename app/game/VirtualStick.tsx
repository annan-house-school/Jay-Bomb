'use client';
import {useEffect,useRef,useState} from 'react';
import type {PointerEvent,KeyboardEvent} from 'react';
import {stickAxes} from './controls.mjs';
export function VirtualStick({label,horizontal=false,onChange}:{label:string;horizontal?:boolean;onChange:(x:number,y:number)=>void}){
 const pointer=useRef<number|null>(null),callback=useRef(onChange);callback.current=onChange;
 const [value,setValue]=useState({x:0,y:0});
 function emit(x:number,y:number){setValue({x,y});callback.current(x,y);}
 function reset(){pointer.current=null;emit(0,0);}
 useEffect(()=>{const stop=()=>{pointer.current=null;setValue({x:0,y:0});callback.current(0,0);};window.addEventListener('blur',stop);return()=>{window.removeEventListener('blur',stop);callback.current(0,0);};},[]);
 function update(e:PointerEvent<HTMLDivElement>){const r=e.currentTarget.getBoundingClientRect();const v=stickAxes(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,r.width*.36,horizontal);emit(v.x,v.y);}
 function key(e:KeyboardEvent<HTMLDivElement>){if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();emit(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0,horizontal?0:e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0);}
 return <div className="stick-wrap"><div className={'virtual-stick '+(horizontal?'turn-stick':'move-stick')} role="slider" tabIndex={0} aria-label={label+' joystick'} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.round(value.x*100)} aria-valuetext={value.x||value.y?'Moving':'At rest'} onKeyDown={key} onKeyUp={e=>{if(e.key.startsWith('Arrow')){e.stopPropagation();reset();}}} onBlur={()=>{if(pointer.current===null)reset();}}
 onPointerDown={e=>{if(pointer.current!==null)return;e.preventDefault();e.stopPropagation();pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);update(e);}}
 onPointerMove={e=>{if(e.pointerId===pointer.current)update(e);}}
 onPointerUp={e=>{if(e.pointerId===pointer.current)reset();}} onPointerCancel={e=>{if(e.pointerId===pointer.current)reset();}} onLostPointerCapture={e=>{if(e.pointerId===pointer.current)reset();}}>
 <span className="stick-track"/><span className="stick-thumb" style={{transform:`translate(${value.x*34}px,${value.y*34}px)`}}/>
 </div><b>{label}</b></div>;
}
