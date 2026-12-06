import test from 'node:test';
import assert from 'node:assert/strict';
import {parseJolpicaCalendar, parseJolpicaResult, createJolpicaProvider} from '../src/providers/jolpica.mjs';
import {planResultUpdate} from '../src/result-sync.mjs';

// Synthetic shape fixtures. These are not F1 calendar or classification data.
const calendarPayload = {MRData: {RaceTable: {Races: [{
  season: '2099', round: '1', raceName: 'Fixture Grand Prix', date: '2099-03-14',
  Circuit: {circuitId: 'test_circuit'}, Qualifying: {date: '2099-03-13'}
}]}}};
const resultPayload = {MRData: {RaceTable: {Races: [{
  season: '2099', round: '1', Results: [1, 2, 3, 4, 5].map(position => ({position: String(position), Driver: {driverId: `driver-${position}`}}))
}]}}};

test('calendar adapter keeps unverified session times absent', () => {
  const [race] = parseJolpicaCalendar(calendarPayload);
  assert.equal(race.providerRef, '2099/1');
  assert.equal(race.raceStartUtc, null);
  assert.equal(race.qualifyingStartUtc, null);
  assert.equal(race.circuitId, 'test_circuit');
});

test('calendar adapter normalizes a provided UTC time', () => {
  const payload = structuredClone(calendarPayload);
  payload.MRData.RaceTable.Races[0].time = '15:00:00Z';
  assert.equal(parseJolpicaCalendar(payload)[0].raceStartUtc, '2099-03-14T15:00:00.000Z');
});

test('results are provisional and malformed classifications are rejected', () => {
  const result = parseJolpicaResult(resultPayload);
  assert.equal(result.status, 'provisional');
  assert.deepEqual(result.topFive, ['driver-1', 'driver-2', 'driver-3', 'driver-4', 'driver-5']);
  const malformed = structuredClone(resultPayload);
  malformed.MRData.RaceTable.Races[0].Results[4].Driver.driverId = 'driver-1';
  assert.throws(() => parseJolpicaResult(malformed), /duplicate/);
});

test('provider requests are injectable and an outage has no side effect', async () => {
  const requested = [];
  const provider = createJolpicaProvider(async url => { requested.push(url); return calendarPayload; });
  assert.equal((await provider.calendar(2099)).length, 1);
  assert.equal(requested[0], 'https://api.jolpi.ca/ergast/f1/2099.json?limit=100');
  const unavailable = createJolpicaProvider(async () => { throw new Error('API unavailable'); });
  await assert.rejects(unavailable.calendar(2099), /API unavailable/);
});

test('result planner avoids duplicate awards and protects overrides', () => {
  const incoming = parseJolpicaResult(resultPayload);
  const first = planResultUpdate(null, incoming);
  assert.equal(first.action, 'create-provisional');
  assert.equal(first.next.revision, 1);
  assert.equal(planResultUpdate(first.next, incoming).action, 'unchanged');
  assert.equal(planResultUpdate({...first.next, adminOverride: true}, incoming).action, 'skip-admin-override');
  const revised = {...incoming, topFive: ['driver-2', 'driver-1', 'driver-3', 'driver-4', 'driver-5']};
  assert.equal(planResultUpdate(first.next, revised).action, 'revise-provisional');
  assert.equal(planResultUpdate({...first.next, status: 'final'}, revised).action, 'review-revision');
});
