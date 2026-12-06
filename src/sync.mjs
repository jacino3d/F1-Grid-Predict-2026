import {planResultUpdate} from './result-sync.mjs';
// Store contract: transaction(callback) supplies get/set methods. Production adapters are deliberately absent.
export async function synchronize(store, batch, {dryRun = true, now = new Date().toISOString()} = {}) {
  if (!batch || !Array.isArray(batch.events) || !Array.isArray(batch.drivers) || !batch.seasonId) throw new Error('Invalid sync batch');
  const keys = new Set();
  for (const event of batch.events) {
    if (!event.id || !event.externalId || keys.has(event.id) || !['scheduled','postponed','canceled'].includes(event.status)) throw new Error('Invalid or duplicate event');
    keys.add(event.id);
    if (event.raceStartUtc && (!event.raceStartUtc.endsWith('Z') || Number.isNaN(Date.parse(event.raceStartUtc)))) throw new Error('Invalid UTC');
  }
  if (new Set(batch.drivers.map(d => d.id)).size !== batch.drivers.length || batch.drivers.some(d => !d.id)) throw new Error('Invalid driver roster');
  return store.transaction(async tx => {
    const previous = await tx.get(batch.seasonId) ?? {events: [], drivers: [], results: {}, logs: []};
    if (['completed', 'archived'].includes(previous.status)) throw new Error('Historical season is read-only');
    const next = structuredClone(previous);
    const changes = [];
    for (const event of batch.events) {
      const index = next.events.findIndex(old => old.id === event.id);
      const old = next.events[index];
      if (next.events.some(other => other.id !== event.id && other.externalId === event.externalId)) throw new Error('External identity already assigned');
      if (old?.externalId && old.externalId !== event.externalId) throw new Error('External identity conflict');
      if (old?.adminOverride) continue;
      if (JSON.stringify(old) !== JSON.stringify(event)) {
        changes.push({type: 'calendar', previous: old ?? null, next: event});
        if (index < 0) next.events.push(event); else next.events[index] = event;
      }
    }
    // Merge roster entries: absent drivers may still own historical predictions.
    for (const driver of batch.drivers) {
      const index = next.drivers.findIndex(d => d.id === driver.id);
      if (JSON.stringify(next.drivers[index]) !== JSON.stringify(driver)) {
        changes.push({type:'driver', next:driver});
        if (index < 0) next.drivers.push(driver); else next.drivers[index] = driver;
      }
    }
    for (const [eventId, result] of Object.entries(batch.results ?? {})) {
      if (!next.events.some(event => event.id === eventId)) throw new Error('Unknown result event');
      const decision = planResultUpdate(next.results[eventId], result);
      if (decision.next) { next.results[eventId] = decision.next; changes.push({type:'result', eventId, decision}); }
      if (decision.action === 'review-revision') changes.push({type:'review', eventId, decision});
    }
    if (!dryRun && changes.length) {
      next.logs.push({at:now, changes});
      await tx.set(batch.seasonId, next);
    }
    return {dryRun, changes, health: 'ok', checkedAt: now};
  });
}
export function memoryStore(initial = {}) {
  const data = structuredClone(initial);
  let queue = Promise.resolve();
  return {data, transaction(fn) {
    const task = queue.then(async () => {
      const pending = {};
      const result = await fn({get: async key => structuredClone(data[key]), set: async (key, value) => {pending[key] = structuredClone(value);}});
      Object.assign(data, pending); return result;
    });
    queue = task.catch(() => {}); return task;
  }};
}
export function createHttpClient({fetchImpl = fetch, pause = ms => new Promise(resolve => setTimeout(resolve, ms)), attempts = 3} = {}) {
  const cache = new Map();
  let health = {status:'unknown'};
  return {health: () => ({...health}), async getJson(url) {
    if (cache.has(url) && cache.get(url).expires > Date.now()) return structuredClone(cache.get(url).body);
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const response = await fetchImpl(url, {headers:{'User-Agent':'F1GridPredict/2.0'}, signal:AbortSignal.timeout(15000)});
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const body = await response.json();
        cache.set(url, {body, expires: Date.now()+60000}); health = {status:'ok', lastSuccess:new Date().toISOString()};
        await pause(400); return structuredClone(body);
      } catch (error) {
        health = {status:'error', message:error.message};
        if (attempt + 1 === attempts) throw error;
        await pause(1000 * 2 ** attempt);
      }
    }
  }};
}
