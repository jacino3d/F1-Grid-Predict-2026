import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {planLegacyArchive} from '../src/migration.mjs';
const [mode,input,output]=process.argv.slice(2);
if(!['verify','plan'].includes(mode)||!input) throw new Error('Usage: node scripts/backup.mjs verify|plan export.json [plan.json]');
const bytes=await readFile(input);const snapshot=JSON.parse(bytes);
const plan=planLegacyArchive(snapshot);
const report={sha256:createHash('sha256').update(bytes).digest('hex'),counts:plan.sourceCounts,productionVerified:false};
if(mode==='plan') {if(!output)throw new Error('Output file required');await writeFile(output,JSON.stringify({report,plan},null,2),{flag:'wx'});}
console.log(JSON.stringify(report,null,2));
