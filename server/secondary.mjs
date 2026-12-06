import {verifyOpenF1} from '../src/providers/openf1.mjs';
import {createHttpClient} from '../src/sync.mjs';
export async function recordSecondaryVerification(db,actor,seasonId,input,{getJson=createHttpClient({pause:ms=>new Promise(r=>setTimeout(r,Math.max(2100,ms)))}).getJson}={}){
  if(!/^[a-zA-Z0-9_-]+$/.test(input.eventId??'')||seasonId==='2026')throw new Error('Invalid verification target');
  // Free historical endpoint only; never attempt to bypass the paid live window.
  if(!Number.isFinite(Date.parse(input.sessionEndUtc))||Date.now()<Date.parse(input.sessionEndUtc)+30*60000)throw new Error('Historical session evidence required; live tier is not enabled');
  const ref=db.doc(`seasons/${seasonId}`),eventRef=ref.collection('events').doc(input.eventId);
  const event=(await eventRef.get()).data();if(!event)throw new Error('Unknown event');
  if(Object.values(input.driverMap??{}).some(id=>!event.driverIds.includes(id)))throw new Error('Unresolved driver mapping');
  const existing=(await ref.collection('results').doc(input.eventId).get()).data();
  const report=await verifyOpenF1(getJson,{...input,expectedTopFive:existing?.topFive??[]});
  await db.runTransaction(async tx=>{
    const member=(await tx.get(db.doc(`approvedUsers/${actor}`))).data();const season=(await tx.get(ref)).data();
    if(!member||member.revoked||member.role!=='admin'||!season.players.includes(actor)||season.status!=='active')throw new Error('permission-denied');
    tx.create(ref.collection('audit').doc(),{actor,action:'secondary-verification',at:new Date(),eventId:input.eventId,report});
    tx.set(ref.collection('syncLogs').doc(`verification-${input.eventId}`),report);
  });
  return report;
}
