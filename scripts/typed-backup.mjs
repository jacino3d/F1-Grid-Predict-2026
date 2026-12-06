import {db} from '../server/firebase.mjs';
import {snapshot,restore} from '../server/backup.mjs';
import {readFile,writeFile} from 'node:fs/promises';
const [action,file]=process.argv.slice(2);
if(!file||!['export','restore'].includes(action))throw new Error('Usage: typed-backup.mjs export|restore file.json (emulator only; stop writers first)');
if(action==='export')await writeFile(file,JSON.stringify(await snapshot(db),null,2),{flag:'wx'});
else await restore(db,JSON.parse(await readFile(file,'utf8')),{expectedSourceProject:process.argv[4]??'demo-f1-grid-predict'});
console.log('Backup operation and reconciliation completed');process.exit(0);
