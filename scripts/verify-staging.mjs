import {readFile} from 'node:fs/promises';
const code=await readFile('staging-dist/app.js','utf8');
for(const marker of ['/api/emulator-login','/api/admin','dev-john','dev-renan','dev-ronaldo','demo-key','127.0.0.1:8080','Sincronizar dados sintéticos','firebase-admin','node:fs'])if(code.includes(marker))throw new Error(`Forbidden staging content: ${marker}`);
console.log('Staging artifact excludes emulator identities/routes and privileged server code');
