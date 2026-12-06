import {createHttpClient} from '../src/sync.mjs';
import {parseJolpicaCalendar,parseJolpicaResult} from '../src/providers/jolpica.mjs';
import {execute} from './operations.mjs';
export async function providerBatch(year,getJson) {
  if(!/^\d{4}$/.test(String(year)))throw new Error('Invalid provider season');
  const raw=await getJson(`https://api.jolpi.ca/ergast/f1/${year}.json?limit=100`);
  const calendar=parseJolpicaCalendar(raw);const events=[],results=[],unresolved=[];
  const seen=new Set();
  for(const race of calendar) {
    // Circuit+season survives renumbering/date changes. Repeated circuits require explicit mapping.
    const providerId=`jolpica-${year}-${race.circuitId}`;
    if(seen.has(providerId))throw new Error('Ambiguous repeated circuit; explicit event mapping required');seen.add(providerId);
    if(!race.raceStartUtc){unresolved.push({providerId,reason:'Session time not published'});continue;}
    const round=race.round;
    const roster=await getJson(`https://api.jolpi.ca/ergast/f1/${year}/${round}/drivers.json?limit=100`);
    const drivers=roster?.MRData?.DriverTable?.Drivers;
    if(!Array.isArray(drivers))throw new Error('Invalid provider roster');
    if(drivers.length<5){unresolved.push({providerId,reason:'Event-specific roster not available; admin confirmation required'});events.push({providerId,name:race.name,track:race.circuitId,status:'scheduled',raceStartUtc:race.raceStartUtc,drivers:[]});continue;}
    events.push({providerId,name:race.name,track:race.circuitId,status:'scheduled',raceStartUtc:race.raceStartUtc,drivers:drivers.map(d=>({id:d.driverId,name:`${d.givenName} ${d.familyName}`,team:'Equipe não informada pelo endpoint'}))});
    if(Date.parse(race.raceStartUtc)<Date.now()) {
      const result=parseJolpicaResult(await getJson(`https://api.jolpi.ca/ergast/f1/${year}/${round}/results.json?limit=100`));
      if(result)results.push({providerId,topFive:result.topFive});
    }
  }
  return {events,results,unresolved,source:'jolpica-live'};
}
export async function synchronizeProvider(db,actor,seasonId,{dryRun=true,serviceActor=false,getJson=createHttpClient().getJson}={}) {
  const ref=db.doc(`seasons/${seasonId}`),season=(await ref.get()).data();
  if(!season||season.synthetic||season.status!=='active')throw new Error('Provider ingestion requires a separate active non-synthetic staging season');
  try {
    const batch=await providerBatch(seasonId,getJson);
    if(dryRun)return {dryRun:true,...batch};
    const outcome=await execute(db,actor,{action:'sync',seasonId,...batch},{serviceActor});
    await ref.collection('syncLogs').add({status:'ok',at:new Date(),unresolved:batch.unresolved,source:'jolpica-live'});
    return outcome;
  }catch(error){
    if(!dryRun){await ref.collection('syncLogs').doc('health').set({status:'error',message:error.message,at:new Date()},{merge:true});await ref.collection('syncLogs').add({status:'error',message:error.message,at:new Date()});}
    throw error;
  }
}
