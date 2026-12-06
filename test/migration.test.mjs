import test from 'node:test';
import assert from 'node:assert/strict';
import {planLegacyArchive} from '../src/migration.mjs';

const snapshot = {
  predictions: [{id: '1_John', data: {raceId: 1, player: 'John', picks: ['a', 'b', 'c', 'd', 'e'], updatedAt: 1}}],
  results: [{id: '1', data: {raceId: 1, result: ['a', 'b', 'c', 'd', 'e'], updatedAt: 2}}]
};

test('archive plan preserves source documents and stable legacy event references', () => {
  const before = structuredClone(snapshot);
  const plan = planLegacyArchive(snapshot);
  assert.deepEqual(snapshot, before);
  assert.deepEqual(plan.deletes, []);
  assert.equal(plan.writes.length, 2);
  assert.equal(plan.writes[0].path, 'seasons/2026/legacyPredictions/1_John');
  assert.equal(plan.writes[0].data.legacyEventId, '2026-legacy-1');
  assert.deepEqual(plan.writes[0].data.legacyDocument, snapshot.predictions[0].data);
});

test('archive plan is idempotent and rejects conflicting targets', () => {
  const first = planLegacyArchive(snapshot);
  const existing = Object.fromEntries(first.writes.map(write => [write.path, write.data]));
  assert.equal(planLegacyArchive(snapshot, existing).writes.length, 0);
  existing[first.writes[0].path] = {legacyEventId: '2026-legacy-1', legacyDocument: {picks: []}};
  assert.throws(() => planLegacyArchive(snapshot, existing), /Migration conflict/);
});

test('archive plan rejects incomplete exports and duplicate IDs', () => {
  assert.throws(() => planLegacyArchive({predictions: []}), /complete/);
  assert.throws(() => planLegacyArchive({predictions: [snapshot.predictions[0], snapshot.predictions[0]], results: []}), /Duplicate/);
});
