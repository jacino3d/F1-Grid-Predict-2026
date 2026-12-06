import {isDeepStrictEqual} from 'node:util';

function eventId(raceId) {
  if (!Number.isSafeInteger(raceId) || raceId <= 0) throw new TypeError('Invalid legacy race ID');
  return `2026-legacy-${raceId}`;
}

// A dry-run planner only. The caller must supply a complete, verified export.
// It never connects to Firestore and never deletes or overwrites documents.
export function planLegacyArchive(snapshot, existingTargets = {}) {
  if (!Array.isArray(snapshot?.predictions) || !Array.isArray(snapshot?.results)) {
    throw new TypeError('A complete exported predictions/results snapshot is required');
  }
  const writes = [];
  const seen = new Set();
  for (const [kind, targetCollection] of [
    ['predictions', 'legacyPredictions'],
    ['results', 'legacyResults']
  ]) {
    for (const document of snapshot[kind]) {
      const {id, data} = document ?? {};
      if (typeof id !== 'string' || !id || id.includes('/') || !data || typeof data !== 'object' || Array.isArray(data)) {
        throw new TypeError(`Invalid ${kind} document`);
      }
      const stableEventId = eventId(data.raceId);
      const path = `seasons/2026/${targetCollection}/${id}`;
      if (seen.has(path)) throw new Error(`Duplicate source document: ${path}`);
      seen.add(path);
      const targetData = {legacyEventId: stableEventId, legacyDocument: structuredClone(data)};
      if (Object.hasOwn(existingTargets, path)) {
        if (!isDeepStrictEqual(existingTargets[path], targetData)) throw new Error(`Migration conflict: ${path}`);
        continue;
      }
      writes.push({path, data: targetData});
    }
  }
  return {
    sourceCounts: {predictions: snapshot.predictions.length, results: snapshot.results.length},
    writes,
    deletes: []
  };
}
