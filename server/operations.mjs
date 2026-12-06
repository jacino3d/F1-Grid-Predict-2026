import {Timestamp} from 'firebase-admin/firestore';
import {isDeepStrictEqual} from 'node:util';
import {randomUUID} from 'node:crypto';
import {calculateStandings, validateTopFive} from '../src/domain.mjs';
import {PROPOSED_2027_POLICIES,eventChange,reviewEvidence} from '../src/policies.mjs';
const id = value => {if(typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(value))throw new Error('Invalid ID');return value;};
export async function execute(db, actor, command, {serviceActor=false,requestId=null}={}) {
  const sid=id(command.seasonId); const seasonRef=db.doc(`seasons/${sid}`);
  if(sid==='2026')throw new Error('2026 writes are disabled pending migration approval');
  return db.runTransaction(async tx => {
    if(!serviceActor){const member=(await tx.get(db.doc('approvedUsers/'+id(actor)))).data();if(!member||member.revoked||member.role!=='admin')throw new Error('permission-denied');}
    if(serviceActor&&command.action!=='sync')throw new Error('Service may only synchronize');
    const receipt=requestId?db.doc(`commandReceipts/${sid}-${id(requestId)}`):null;
    if(receipt&&(await tx.get(receipt)).exists)return {action:command.action,alreadyExecuted:true};
    const seasonSnap=await tx.get(seasonRef); const season=seasonSnap.data();
    const auditRef=seasonRef.collection('audit').doc();
    const now=Timestamp.now(); const changes=[]; const writes=[];
    if(command.action==='create') {
      if(season)throw new Error('Season exists');
      if(!Array.isArray(command.players)||!command.players.length||command.players.some(p=>typeof p!=='string'))throw new Error('Player membership required');
      const memberships=await tx.getAll(...command.players.map(uid=>db.doc(`approvedUsers/${id(uid)}`)));
      if(memberships.some(d=>!d.exists||d.data().revoked))throw new Error('Season players must be approved');
      const playerNames=Object.fromEntries(memberships.map(d=>[d.id,d.data().displayName??d.id]));
      writes.push([seasonRef,{status:'upcoming',synthetic:command.synthetic!==false,name:`Temporada de desenvolvimento ${sid}`,players:command.players,playerNames,...(sid!=='2026'?{policies:{...PROPOSED_2027_POLICIES}}:{}),rules:{id:'exact-top-five-v1',pointsByPosition:[10,7,5,3,1],tieBreaker:'shared'}}]);
    } else {
      if(!season)throw new Error('Unknown season');
      if(!serviceActor&&!season.players.includes(actor))throw new Error('permission-denied');
      if(season.status==='archived')throw new Error('Archived season is immutable');
      if(command.action==='transition') {
        const allowed={upcoming:'active',active:'completed',completed:'archived'};
        if(allowed[season.status]!==command.status)throw new Error('Invalid transition');
        if(command.status!=='active' && (!season.synthetic || !command.approved))throw new Error('Closure requires verified approval');
        writes.push([seasonRef,{...season,status:command.status}]);
      } else if(['sync','override','lock','review'].includes(command.action)) {
        if(season.status!=='active')throw new Error('Season is not active');
        const eventSnaps=await tx.get(seasonRef.collection('events'));
        const resultSnaps=await tx.get(seasonRef.collection('results'));
        const events=new Map(eventSnaps.docs.map(d=>[d.id,d.data()]));
        const results=Object.fromEntries(resultSnaps.docs.map(d=>[d.id,d.data()]));
        const predictions={};
        for(const event of eventSnaps.docs) {
          const picks=await tx.get(event.ref.collection('predictions'));
          predictions[event.id]=Object.fromEntries(picks.docs.map(d=>[d.id,d.data().picks]));
        }
        let evidence;
        if(command.action==='review'){
          if(sid==='2026')throw new Error('2026 review/migration is not enabled');
          if(!command.reason?.trim())throw new Error('Review reason required');
          evidence=reviewEvidence(command.evidence,now.toDate().toISOString());
          const old=events.get(id(command.eventId));if(!old)throw new Error('Unknown event');
          if(command.kind==='classification'){
            if(!['provisional','final','amended'].includes(command.resultStatus))throw new Error('Invalid classification state');
            if(command.resultStatus!=='provisional'&&!['fia.com','www.fia.com','api.fia.com'].includes(new URL(evidence.url).hostname))throw new Error('FIA evidence required for final status');
            command={...command,results:[{eventId:command.eventId,topFive:command.topFive}],source:'fia-reviewed'};
          }else if(['roster','calendar'].includes(command.kind)){
            command={...command,events:[{...old,...(command.kind==='roster'?{drivers:command.drivers}:command.calendar),providerId:old.providerId}],source:'admin-reviewed'};
          }else throw new Error('Invalid review type');
        }
        const pendingEvents=command.events ?? [];
        if(pendingEvents.length>40)throw new Error('Oversized calendar');
        const seen=new Set();
        for(const rawIncoming of pendingEvents) {
          const incoming={...rawIncoming};
          const providerId=id(incoming.providerId);if(seen.has(providerId))throw new Error('Duplicate external ID');seen.add(providerId);
          const existing=[...events].find(([,e])=>e.providerId===providerId);
          const eid=existing?.[0] ?? `event-${randomUUID()}`;const old=existing?.[1];
          if(old?.adminOverride&&command.action!=='review')continue;
          if(old&&Array.isArray(incoming.drivers)&&incoming.drivers.length===0)incoming.drivers=old.drivers;
          if(!['scheduled','canceled','postponed'].includes(incoming.status)||!incoming.name||!Array.isArray(incoming.drivers)||(incoming.drivers.length>0&&incoming.drivers.length<5))throw new Error('Invalid event');
          if(incoming.drivers.some(d=>typeof d.name!=='string'||!d.name.trim()||typeof d.team!=='string'))throw new Error('Driver names and teams required');
          const driverIds=incoming.drivers.map(d=>id(d.id));if(new Set(driverIds).size!==driverIds.length)throw new Error('Duplicate drivers');
          const millis=Date.parse(incoming.raceStartUtc);if(!Number.isFinite(millis)||!incoming.raceStartUtc.endsWith('Z'))throw new Error('Invalid UTC');
          const state=eventChange(old,incoming,now.toMillis(),season.policies??PROPOSED_2027_POLICIES);
          if(command.action==='review'&&command.kind==='roster'&&old?.driverIds.length===0&&Object.keys(predictions[eid]??{}).length===0){state.driverIds=driverIds;state.drivers=incoming.drivers;}
          const event={providerId,name:incoming.name,track:incoming.track ?? '',source:command.source ?? 'synthetic',status:incoming.status,raceStartUtc:incoming.raceStartUtc,deadlineUtc:Timestamp.fromMillis(state.deadlineMillis),locked:state.locked,driverIds:state.driverIds,drivers:state.drivers,rosterConfirmed:old?.locked?(old.rosterConfirmed??season.synthetic===true):season.synthetic===true?driverIds.length>=5:!!old?.rosterConfirmed&&isDeepStrictEqual(old.driverIds,driverIds),...(old?.evidence?{evidence:old.evidence}:{})};
          event.classificationDrivers=[...new Map([...(old?.classificationDrivers??old?.drivers??[]),...incoming.drivers].map(d=>[d.id,d])).values()];
          event.classificationDriverIds=event.classificationDrivers.map(d=>d.id);
          if(command.action==='review'){event.evidence=evidence;event.rosterConfirmed=command.kind==='roster'?true:event.rosterConfirmed;event.adminOverride=command.kind==='calendar'||!!old?.adminOverride;}
          if(!event.rosterConfirmed)event.rosterStatus='needs-review';
          if(old && !isDeepStrictEqual(old.driverIds,driverIds))event.substitutionReview={previous:old.driverIds,incoming:driverIds,policy:'Preservar palpites; decisão pendente',detectedAt:old.substitutionReview?.detectedAt ?? now};
          if(!isDeepStrictEqual(old,event)){events.set(eid,event);writes.push([seasonRef.collection('events').doc(eid),event]);changes.push({type:'calendar',eventId:eid,before:old??null,after:event});}
        }
        if(command.action==='lock') {
          const eid=id(command.eventId),event=events.get(eid);if(!event)throw new Error('Unknown event');
          const next={...event,locked:true};events.set(eid,next);writes.push([seasonRef.collection('events').doc(eid),next]);changes.push({type:'lock',eventId:eid});
        }
        for(const item of command.results ?? []) {
          const eid=item.eventId ?? [...events].find(([,e])=>e.providerId===item.providerId)?.[0];
          const event=events.get(eid);if(!event)throw new Error('Unknown result event');
          if(!event.locked && event.deadlineUtc.toMillis()>now.toMillis())throw new Error('Cannot publish before lock');
          if(!validateTopFive(item.topFive,new Set(event.classificationDriverIds??event.driverIds)))throw new Error('Invalid classification');
          const previous=results[eid];if(previous?.adminOverride && !['override','review'].includes(command.action))continue;
          if(previous && previous.source!==(command.source??'synthetic') && !['override','review'].includes(command.action))throw new Error('Result source conflict requires administrative review');
          if(command.action==='override' && !command.reason?.trim())throw new Error('Override reason required');
          if(previous && isDeepStrictEqual(previous.topFive,item.topFive) && !['override','review'].includes(command.action))continue;
          if(previous && ['final','amended'].includes(previous.status) && !['override','review'].includes(command.action))throw new Error('Official result revision requires review');
          const next={topFive:item.topFive,status:command.action==='review'?command.resultStatus:'provisional',...(evidence?{evidence}:{}),source:command.source ?? 'synthetic',revision:(previous?.revision??0)+1,adminOverride:['override','review'].includes(command.action),updatedAt:now};
          results[eid]=next;writes.push([seasonRef.collection('results').doc(eid),next]);changes.push({type:'result',eventId:eid,before:previous??null,after:next});
        }
        const totals=calculateStandings({players:season.players,events:[...events].map(([id,e])=>({id,...e})),predictions,results,rules:season.rules});
        if(changes.length)writes.push([seasonRef.collection('standings').doc('current'),{rows:totals,updatedAt:now}]);
        writes.push([seasonRef.collection('syncLogs').doc('health'),{status:'ok',lastSuccess:now,source:command.source??'synthetic'}]);
      } else throw new Error('Unknown command');
    }
    // Immutable audit: create only. Client rules deny updates/deletes to all audit records.
    const meaningful=changes.length || ['create','transition','override','lock','review'].includes(command.action);
    if(meaningful)tx.create(auditRef,{actor,action:command.action,reason:command.reason??'',at:now,changes});
    for(const [ref,data] of writes)tx.set(ref,data);
    if(receipt)tx.create(receipt,{actor,seasonId:sid,action:command.action,completedAt:now});
    return {changes:changes.length,action:command.action};
  });
}
