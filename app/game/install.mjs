export function installedApp(win){return !!(win.matchMedia?.('(display-mode: standalone)').matches||win.navigator?.standalone);}
export function installSteps(nav){
 const ua=nav.userAgent||'',ios=/iPhone|iPad|iPod/.test(ua)||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1);
 if(ios)return ['Open this game in Safari.','Tap Share.','Tap Add to Home Screen, then Add.'];
 if(/Android/.test(ua))return ['Open this game in Chrome.','Tap the three-dot menu.','Tap Install app or Add to Home screen.'];
 if(/Safari/.test(ua)&&!/Chrome|Chromium|Edg/.test(ua))return ['Open the File menu in Safari.','Pick Add to Dock.','Pick Add.'];
 return ['Open this game in Chrome or Edge.','Open the browser’s three-dot menu.','Pick Install Army Builders or Apps, then Install this site as an app.'];
}
