import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseJolpicaCalendar} from '../src/providers/jolpica.mjs';
import {providerBatch} from '../server/provider-sync.mjs';
const captured=JSON.parse(readFileSync(new URL('../review/jolpica-live-calendar.json',import.meta.url),'utf8'));
test('actual captured Jolpica HTTP response parses without inventing missing fields',()=>{
  assert.equal(captured.status,200);const calendar=parseJolpicaCalendar(captured.body);
  assert.ok(calendar.length>0);assert.ok(calendar.every(r=>r.season===2026));
  assert.ok(calendar.every(r=>r.raceStartUtc===null||r.raceStartUtc.endsWith('Z')));
});
test('provider pipeline flags unavailable event rosters rather than granting inferred eligibility',async()=>{
  // Recorded real calendar narrowed to one event; roster response is an explicitly synthetic empty fixture.
  const body=structuredClone(captured.body);body.MRData.RaceTable.Races=body.MRData.RaceTable.Races.slice(0,1);
  const batch=await providerBatch(2026,async url=>url.includes('drivers.json')?{MRData:{DriverTable:{Drivers:[]}}}:body);
  assert.equal(batch.events.length,1);assert.equal(batch.events[0].drivers.length,0);assert.equal(batch.unresolved.length,1);assert.equal(batch.results.length,0);
});
