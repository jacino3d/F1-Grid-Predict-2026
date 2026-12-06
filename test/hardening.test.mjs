import test from 'node:test';
import assert from 'node:assert/strict';
import {PROPOSED_2027_POLICIES,eventChange,reviewEvidence} from '../src/policies.mjs';
import {verifyOpenF1,parseOpenF1Drivers} from '../src/providers/openf1.mjs';
import {validateCloudEnvironment} from '../server/cloud.mjs';
const now=Date.parse('2099-01-01T12:00:00Z'),drivers=['a','b','c','d','e'].map(id=>({id}));
const old={deadlineUtc:{toMillis:()=>now+60000},locked:false,driverIds:drivers.map(d=>d.id),drivers};
const incoming={raceStartUtc:'2099-01-02T12:00:00Z',drivers:[...drivers.slice(0,4),{id:'replacement'}]};
test('proposed policy snapshot requires production approval and preserves revealed picks',()=>{
  assert.equal(PROPOSED_2027_POLICIES.productionApproved,false);
  assert.equal(eventChange(old,incoming,now).driverIds[4],'replacement');
  assert.equal(eventChange(old,incoming,now).deadlineMillis,Date.parse(incoming.raceStartUtc));
  const configured=eventChange(old,incoming,now,{...PROPOSED_2027_POLICIES,substitutionBeforeDeadline:'preserve',postponementBeforeDeadline:'keep-deadline'});
  assert.deepEqual(configured.driverIds,old.driverIds);assert.equal(configured.deadlineMillis,old.deadlineUtc.toMillis());
  for(const lockedOld of [{...old,locked:true},{...old,deadlineUtc:{toMillis:()=>now-1}}]){
    const change=eventChange(lockedOld,incoming,now);assert.deepEqual(change.driverIds,old.driverIds);assert.equal(change.deadlineMillis,lockedOld.deadlineUtc.toMillis());assert.equal(change.locked,true);
  }
});
test('review evidence requires an explicit document, confirmation and publication time',()=>{
  assert.throws(()=>reviewEvidence({url:'https://example.test'}));
  assert.throws(()=>reviewEvidence({url:'http://example.test',documentId:'test',confirmed:true,publishedAt:'2099-01-01'}));
  assert.equal(reviewEvidence({url:'https://example.test/document',documentId:'test',confirmed:true,publishedAt:'2099-01-01'}).status,'admin-reviewed');
});
test('secondary structured classifications corroborate or conflict without finality',async()=>{
  const rows=drivers.map((d,i)=>({session_key:1,driver_number:i+1,full_name:d.id,team_colour:'123456'}));
  const results=drivers.map((d,i)=>({session_key:1,driver_number:i+1,position:i+1,dsq:false}));
  const fetch=async url=>url.includes('/drivers')?rows:results;
  const input={sessionKey:1,driverMap:{1:'a',2:'b',3:'c',4:'d',5:'e'},expectedTopFive:['a','b','c','d','e']};
  assert.equal((await verifyOpenF1(fetch,input)).status,'corroborated');
  assert.equal((await verifyOpenF1(fetch,{...input,expectedTopFive:['b','a','c','d','e']})).status,'conflict');
  assert.equal((await verifyOpenF1(fetch,{...input,driverMap:{}})).status,'needs-mapping');
  assert.throws(()=>parseOpenF1Drivers([...rows,rows[0]],1),/Ambiguous/);
});
test('cloud worker rejects production, missing project and emulator mixing',()=>{
  for(const env of [{},{F1_ENV:'production',F1_PROJECT_ID:'f1-grid-predict-2026'},{F1_ENV:'staging',F1_PROJECT_ID:'f1-grid-predict-staging-safe',FIRESTORE_EMULATOR_HOST:'localhost:8080'}])assert.throws(()=>validateCloudEnvironment(env));
  assert.equal(validateCloudEnvironment({F1_ENV:'staging',F1_PROJECT_ID:'f1-grid-predict-staging-safe'}),'f1-grid-predict-staging-safe');
});
