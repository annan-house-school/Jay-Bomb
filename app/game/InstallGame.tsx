'use client';
import {useEffect,useRef,useState} from 'react';
import {Download,Shield,X} from 'lucide-react';
import {installedApp,installSteps} from './install.mjs';
export function InstallGame(){
 const prompt=useRef<any>(null),dialog=useRef<HTMLDialogElement>(null),button=useRef<HTMLButtonElement>(null),[ready,setReady]=useState(false),[installed,setInstalled]=useState(false),[help,setHelp]=useState(false),[steps,setSteps]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const mode=matchMedia('(display-mode: standalone)'),check=()=>setInstalled(installedApp(window)),available=(e:Event)=>{e.preventDefault();prompt.current=e;},done=()=>{prompt.current=null;setInstalled(true);setHelp(false);};
  check();setSteps(installSteps(navigator));setReady(true);window.addEventListener('beforeinstallprompt',available);window.addEventListener('appinstalled',done);mode.addEventListener('change',check);
  if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{});
  return()=>{window.removeEventListener('beforeinstallprompt',available);window.removeEventListener('appinstalled',done);mode.removeEventListener('change',check);};
 },[]);
 useEffect(()=>{if(help&&!dialog.current?.open)dialog.current?.showModal();else if(!help&&dialog.current?.open)dialog.current.close();},[help]);
 async function install(){if(busy)return;setError('');const event=prompt.current;if(!event){setHelp(true);return;}prompt.current=null;setBusy(true);try{await event.prompt();const choice=await event.userChoice;if(choice.outcome==='accepted')setInstalled(true);}catch{setError('Use the steps below to add the game.');setHelp(true);}finally{setBusy(false);}}
 if(!ready||installed)return null;
 return <><button className="install-game" ref={button} onClick={install} disabled={busy}><Download size={18}/>{busy?'Opening install…':'Install game'}</button><dialog className="install-dialog" ref={dialog} aria-labelledby="install-title" onCancel={()=>setHelp(false)} onClose={()=>{setHelp(false);button.current?.focus();}}><button className="install-close" aria-label="Close install help" onClick={()=>setHelp(false)}><X size={22}/></button><Shield size={38}/><h2 id="install-title">Install Army Builders</h2><p>Put the game on your home screen.</p>{error&&<p role="status">{error}</p>}<ol>{steps.map(step=><li key={step}>{step}</li>)}</ol><p className="install-note">The game needs internet to play.</p><button className="primary" onClick={()=>setHelp(false)}>Got it</button></dialog></>;
}
