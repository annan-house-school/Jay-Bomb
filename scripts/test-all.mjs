import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
for(const file of readdirSync('tests').filter(f=>f.endsWith('.mjs'))){
 const r=spawnSync(process.execPath,['--experimental-strip-types',`tests/${file}`],{stdio:'inherit'});
 if(r.status!==0)process.exit(r.status??1);
}
