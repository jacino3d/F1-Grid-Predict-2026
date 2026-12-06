import test from 'node:test';
import assert from 'node:assert/strict';
import {createSeason,transitionSeason,summarizeSeason} from '../src/seasons.mjs';
import {memoryStore,synchronize,createHttpClient} from '../src/sync.mjs';
test('new seasons start empty and archival requires approval',()=>{
  const season=createSeason('2027'); assert.equal(summarizeSeason(season).standings[0].points,0);
  const active=transitionSeason(season,'active'); assert.throws(()=>transitionSeason(active,'completed'),/approval/);
  assert.equal(active.rules.tieBreaker,'shared'); assert.equal(summarizeSeason(active).champions.length,3);
});
const batch={seasonId:'2027',events:[{id:'event-a',externalId:'stable-a',status:'scheduled',raceStartUtc:'2027-01-01T12:00:00Z'}],drivers:[{id:'a'}],results:{}};
test('sync dry run, concurrent reruns, missing races and identity conflicts',async()=>{
  const store=memoryStore();await synchronize(store,batch);assert.deepEqual(store.data,{});
  await Promise.all([synchronize(store,batch,{dryRun:false}),synchronize(store,batch,{dryRun:false})]);
  assert.equal(store.data['2027'].logs.length,1);
  await synchronize(store,{...batch,events:[]},{dryRun:false});assert.equal(store.data['2027'].events.length,1);
  await assert.rejects(synchronize(store,{...batch,events:[{...batch.events[0],externalId:'changed'}]},{dryRun:false}),/conflict/);
  assert.equal(store.data['2027'].events[0].externalId,'stable-a');
  await assert.rejects(synchronize(store,{...batch,events:[{...batch.events[0],id:'different-id'}]},{dryRun:false}),/already assigned/);
  const archived=memoryStore({'2027':{status:'archived',events:[],drivers:[],results:{},logs:[]}});
  await assert.rejects(synchronize(archived,batch,{dryRun:false}),/read-only/);
});
test('HTTP retries and cache report health without erasing state',async()=>{
  let calls=0;const client=createHttpClient({pause:async()=>{},fetchImpl:async()=>{calls++;if(calls<2)throw new Error('outage');return {ok:true,json:async()=>({value:1})};}});
  await client.getJson('https://example.test');await client.getJson('https://example.test');assert.equal(calls,2);assert.equal(client.health().status,'ok');
});
