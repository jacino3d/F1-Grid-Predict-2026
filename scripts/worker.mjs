import {db} from '../server/firebase.mjs';
import {synchronizeProvider} from '../server/provider-sync.mjs';
const dryRun=!process.argv.includes('--write');
async function run(){for(const season of (await db.collection('seasons').where('status','==','active').get()).docs){if(season.data().synthetic)continue;try{console.log(season.id,await synchronizeProvider(db,'local-emulator-worker',season.id,{dryRun,serviceActor:true}));}catch(e){console.error(season.id,e.message);}}}
await run();
if(process.argv.includes('--watch')){let running=false;setInterval(async()=>{if(running)return;running=true;try{await run();}finally{running=false;}},30*60*1000);}else process.exit(0);
