import {execute} from './operations.mjs';
import {recordSecondaryVerification} from './secondary.mjs';
export async function processRequests(db,{dryRun=true,providerSync}={}) {
  const seasons=await db.collection('seasons').get();const report=[];
  for(const season of seasons.docs){
    if(season.id==='2026'||season.data().status!=='active')continue;
    const pending=await season.ref.collection('adminRequests').where('status','==','pending').get();
    for(const request of pending.docs){
      const data=request.data();
      if(dryRun){report.push({id:request.id,status:'dry-run'});continue;}
      try{
        const actor=(await db.doc(`approvedUsers/${data.requestedBy}`).get()).data();
        if(!actor||actor.revoked||actor.role!=='admin'||!season.data().players.includes(data.requestedBy))throw new Error('permission-denied');
        const command={...data.command,seasonId:season.id};
        let result;
        if(command.action==='verify-source')result=await recordSecondaryVerification(db,data.requestedBy,season.id,command);
        else if(command.action==='provider-sync'){
          if(!providerSync)throw new Error('Provider executor not configured');
          // Fetch commands are read-only unless deployment approval separately enables sync writes.
          result=await providerSync(db,data.requestedBy,season.id,{dryRun:true});
        }else if(['review','lock','sync'].includes(command.action)){
          result=await execute(db,data.requestedBy,command,{requestId:request.id});
        }else throw new Error('Unsupported queued command');
        await request.ref.update({status:'completed',result,completedAt:new Date()});report.push({id:request.id,status:'completed'});
      }catch(error){await request.ref.update({status:'failed',error:error.message,completedAt:new Date()});report.push({id:request.id,status:'failed',error:error.message});}
    }
  }
  return report;
}
