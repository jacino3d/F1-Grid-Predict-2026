// Preparation only: no export is run by development/staging automation.
import {Firestore} from 'firebase-admin/firestore';
import {writeFile} from 'node:fs/promises';
import {snapshot} from '../server/backup.mjs';
const [projectId,file]=process.argv.slice(2);
if(!projectId||!file||process.env.F1_READONLY_EXPORT_APPROVED!==projectId||process.env.FIRESTORE_EMULATOR_HOST||process.env.FIREBASE_AUTH_EMULATOR_HOST)throw new Error('Explicit owner-approved read-only project/export path required; emulator mixing denied');
const db=new Firestore({projectId});
try{const backup=await snapshot(db,{authorizedReadOnlyProject:projectId});await writeFile(file,JSON.stringify(backup,null,2),{flag:'wx',mode:0o600});console.log(JSON.stringify({projectId,documents:backup.records.length,sha256:backup.sha256,counts:backup.counts}));}
finally{await db.terminate();}
