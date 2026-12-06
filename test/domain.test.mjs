import test from 'node:test';
import assert from 'node:assert/strict';
import {LEGACY_2026_RULES, validateTopFive, scorePrediction, calculateStandings, analyzeChampionship, compareCalendars} from '../src/domain.mjs';

const drivers = ['a', 'b', 'c', 'd', 'e'];

test('2026 rules preserve exact-position scoring and maximum 26', () => {
  assert.equal(scorePrediction(drivers, drivers), 26);
  assert.equal(scorePrediction(['b', 'a', 'c', 'e', 'd'], drivers), 5);
  assert.deepEqual(LEGACY_2026_RULES.pointsByPosition, [10, 7, 5, 3, 1]);
});

test('duplicate or missing drivers are rejected', () => {
  assert.equal(validateTopFive(['a', 'a', 'c', 'd', 'e']), false);
  assert.equal(validateTopFive(['a', 'b']), false);
  assert.equal(validateTopFive(drivers, new Set(['a', 'b', 'c', 'd'])), false);
  assert.equal(scorePrediction(['a', 'a', 'c', 'd', 'e'], drivers), 0);
});

test('canceled races do not award points and a revised result recalculates once', () => {
  const input = {
    players: ['john'], events: [{id: 'race-1', status: 'scheduled'}, {id: 'race-2', status: 'canceled'}],
    predictions: {'race-1': {john: drivers}, 'race-2': {john: drivers}},
    results: {'race-1': {status: 'provisional', topFive: drivers}, 'race-2': {status: 'final', topFive: drivers}}
  };
  assert.equal(calculateStandings(input)[0].points, 26);
  input.results['race-1'] = {status: 'amended', topFive: ['b', 'a', 'c', 'd', 'e']};
  assert.equal(calculateStandings(input)[0].points, 9);
});

test('championship distinguishes an outright clinch from a possible tie', () => {
  const events = [{id: 'one', status: 'scheduled'}];
  const results = {};
  let state = analyzeChampionship({standings: [{playerId: 'john', points: 50}, {playerId: 'renan', points: 24}], events, results});
  assert.equal(state.clinchedOutright, false);
  assert.equal(state.rows[1].tieAtCurrentLeaderBound, true);
  state = analyzeChampionship({standings: [{playerId: 'john', points: 51}, {playerId: 'renan', points: 24}], events, results});
  assert.equal(state.clinchedOutright, true);
  assert.equal(state.rows[1].eliminatedFromOutrightWin, true);
  const tiedFinal = analyzeChampionship({standings: [{playerId: 'john', points: 50}, {playerId: 'renan', points: 50}], events: [], results: {}});
  assert.equal(tiedFinal.clinchedOutright, false);
  assert.equal(tiedFinal.rows[0].canWinOutright, false);
  assert.equal(analyzeChampionship({standings: [{playerId: 'john', points: 1}], events, results: {one: {status: 'canceled'}}}).remaining, 0);
});

test('calendar disappearance is flagged for review, never canceled', () => {
  const current = [{id: 'stable-a', round: 1, raceStartUtc: '2027-03-10T10:00:00Z'}, {id: 'stable-b', round: 2}];
  const incoming = [{id: 'stable-a', round: 2, raceStartUtc: '2027-03-11T10:00:00Z'}];
  const changes = compareCalendars(current, incoming);
  assert.ok(changes.some(change => change.field === 'raceStartUtc'));
  assert.ok(changes.some(change => change.field === 'round'));
  assert.ok(changes.some(change => change.type === 'missing-from-provider' && change.eventId === 'stable-b'));
  assert.ok(!changes.some(change => change.type === 'canceled'));
});
