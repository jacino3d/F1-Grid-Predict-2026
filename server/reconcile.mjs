import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {decode} from './backup.mjs';
import {scorePrediction} from '../src/domain.mjs';
export function verifyManifest(backup){
  const hash=createHash('sha256').update(JSON.stringify(backup.records)).digest('hex');
  if(hash!==backup.sha256)throw new Error('Backup integrity mismatch');
  if(new Set(backup.records.map(r=>r.path)).size!==backup.records.length)throw new Error('Duplicate document paths');
  for(const [path,count] of Object.entries(backup.counts))if(backup.records.filter(r=>r.path.slice(0,r.path.lastIndexOf('/'))===path).length!==count)throw new Error('Inventory count mismatch');
}
export function reconcile2026(before,after,reference){
  verifyManifest(before);verifyManifest(after);
  if(reference.scoringVersion!=='exact-top-five-v1'||!Array.isArray(reference.players)||!Array.isArray(reference.calendarRaceIds)||!Array.isArray(reference.canceledRaceIds))throw new Error('Owner-verified reference, calendar and scoring version required');
  const afterByPath=new Map(after.records.map(r=>[r.path,r.data]));
  for(const record of before.records)if(!isDeepStrictEqual(record.data,afterByPath.get(record.path)))throw new Error(`Original document differs: ${record.path}`);
  const legacy=before.records.filter(r=>/^(predictions|results)\/[^/]+$/.test(r.path));
  const data=legacy.map(r=>({path:r.path,data:decode(r.data,{doc:path=>({referencePath:path})})}));
  const results=new Map();const totals=Object.fromEntries(reference.players.map(p=>[p,0]));
  for(const {path,data:d} of data){
    const rid=String(d.raceId);if(!reference.calendarRaceIds.map(String).includes(rid))throw new Error(`Unverified race ID: ${rid}`);
    if(path.startsWith('results/'))results.set(rid,d.result);
  }
  for(const {path,data:d} of data){if(!path.startsWith('predictions/'))continue;
    if(!reference.players.includes(d.player))throw new Error(`Unverified player: ${d.player}`);
    if(!reference.canceledRaceIds.map(String).includes(String(d.raceId)))totals[d.player]+=scorePrediction(d.picks,results.get(String(d.raceId)));
  }
  if(!isDeepStrictEqual(totals,reference.totals))throw new Error('Historical standings do not match owner-verified totals');
  return {preservedDocuments:before.records.length,predictions:data.filter(r=>r.path.startsWith('predictions/')).length,results:results.size,totals,extraDocuments:after.records.length-before.records.length};
}
