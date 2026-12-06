import {withLease} from '../server/lease.mjs';
import {cloudFirestore} from '../server/cloud.mjs';
import {processRequests} from '../server/queue.mjs';
import {synchronizeProvider} from '../server/provider-sync.mjs';
const db=cloudFirestore();
const deadline=setTimeout(()=>{console.error('Cloud synchronization exceeded its 20-minute safety window');process.exit(1);},20*60*1000);
deadline.unref();
const write=process.argv.includes('--write');
if(write&&process.env.F1_STAGING_WRITES_APPROVED!=='true')throw new Error('Staging write approval required');
const run=async()=>{console.log(JSON.stringify(await processRequests(db,{dryRun:!write,providerSync:synchronizeProvider})));
for(const season of (await db.collection('seasons').where('status','==','active').get()).docs){
  if(season.id==='2026'||season.data().synthetic)continue;
  try{console.log(season.id,await synchronizeProvider(db,'staging-sync-service',season.id,{dryRun:!write,serviceActor:true}));}
  catch(error){console.error(season.id,error.message);process.exitCode=1;}
}
if(process.exitCode)throw new Error('One or more providers failed; previous competition data preserved');
};
if(write)await withLease(db,'staging',run);else await run();
await db.terminate();
clearTimeout(deadline);
