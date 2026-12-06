import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {encode} from '../server/backup.mjs';
import {reconcile2026} from '../server/reconcile.mjs';
const records=[{path:'predictions/1_John',data:encode({raceId:1n,player:'John',picks:['a','b','c','d','e']})},{path:'results/1',data:encode({raceId:1n,result:['a','b','c','d','e']})}];
const backup={records,counts:{predictions:1,results:1},sha256:createHash('sha256').update(JSON.stringify(records)).digest('hex')};
const reference={scoringVersion:'exact-top-five-v1',players:['John'],calendarRaceIds:[1],canceledRaceIds:[],totals:{John:26}};
test('legacy reconciliation requires intact original predictions/results and independent verified totals',()=>{
  assert.equal(reconcile2026(backup,structuredClone(backup),reference).totals.John,26);
  assert.throws(()=>reconcile2026(backup,backup,{...reference,totals:{John:0}}),/standings/);
  const corrupt=structuredClone(backup);corrupt.records[0].path='predictions/other';assert.throws(()=>reconcile2026(backup,corrupt,reference),/integrity/);
});
