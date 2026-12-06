// Pure season logic. No Firebase access and no production writes.
export const LEGACY_2026_RULES = Object.freeze({
  id: 'exact-top-five-v1',
  pointsByPosition: Object.freeze([10, 7, 5, 3, 1]),
  tieBreaker: null
});

export function validateTopFive(picks, allowedDriverIds) {
  if (!Array.isArray(picks) || picks.length !== 5 ||
      picks.some(id => typeof id !== 'string' || !id.trim()) ||
      new Set(picks).size !== 5) return false;
  return !allowedDriverIds || picks.every(id => allowedDriverIds.has(id));
}

export function scorePrediction(picks, classification, rules = LEGACY_2026_RULES) {
  if (!validateTopFive(picks) || !validateTopFive(classification)) return 0;
  if (!Array.isArray(rules.pointsByPosition) || rules.pointsByPosition.length !== 5 ||
      rules.pointsByPosition.some(value => !Number.isInteger(value) || value < 0)) {
    throw new TypeError('Invalid season scoring rules');
  }
  return classification.reduce((total, id, position) =>
    total + (picks[position] === id ? rules.pointsByPosition[position] : 0), 0);
}

export function calculateStandings({players, events, predictions, results, rules = LEGACY_2026_RULES}) {
  const totals = new Map(players.map(playerId => [playerId, 0]));
  for (const event of events) {
    if (event.status === 'canceled') continue;
    const result = results[event.id];
    if (!result || !['provisional', 'final', 'amended'].includes(result.status)) continue;
    for (const playerId of players) {
      const picks = predictions[event.id]?.[playerId];
      totals.set(playerId, totals.get(playerId) + scorePrediction(picks, result.topFive, rules));
    }
  }
  return [...totals].map(([playerId, points]) => ({playerId, points}))
    .sort((a, b) => b.points - a.points || a.playerId.localeCompare(b.playerId));
}

// A tie is explicitly unresolved until a season has an approved tie breaker.
export function analyzeChampionship({standings, events, results, rules = LEGACY_2026_RULES}) {
  const remaining = events.filter(event => event.status !== 'canceled' &&
    !['final', 'amended', 'canceled'].includes(results[event.id]?.status)).length;
  const perEvent = rules.pointsByPosition.reduce((sum, points) => sum + points, 0);
  const leaderPoints = Math.max(0, ...standings.map(row => row.points));
  const rows = standings.map(row => {
    const maximum = row.points + remaining * perEvent;
    const highestOtherPoints = Math.max(-Infinity, ...standings.filter(other => other.playerId !== row.playerId).map(other => other.points));
    return {
      ...row, maximum, remaining,
      canWinOutright: maximum > highestOtherPoints,
      tieAtCurrentLeaderBound: maximum === leaderPoints,
      eliminatedFromOutrightWin: maximum <= highestOtherPoints
    };
  });
  const clinchedOutright = rows.length > 0 && rows.filter(row => row.points === leaderPoints).length === 1 &&
    rows.every(row => row.points === leaderPoints || row.maximum < leaderPoints);
  return {remaining, perEvent, clinchedOutright, rows};
}

// Provider absence is never evidence of cancellation. Return reviewable changes only.
export function compareCalendars(currentEvents, incomingEvents) {
  const current = new Map(currentEvents.map(event => [event.id, event]));
  const incoming = new Map(incomingEvents.map(event => [event.id, event]));
  const changes = [];
  for (const event of incomingEvents) {
    const previous = current.get(event.id);
    if (!previous) { changes.push({type: 'added', eventId: event.id, next: event}); continue; }
    for (const field of ['name', 'circuitId', 'raceStartUtc', 'qualifyingStartUtc', 'sprintStartUtc', 'round']) {
      if (previous[field] !== event[field]) {
        changes.push({type: 'changed', eventId: event.id, field, previous: previous[field] ?? null, next: event[field] ?? null});
      }
    }
  }
  for (const event of currentEvents) {
    if (!incoming.has(event.id)) changes.push({type: 'missing-from-provider', eventId: event.id});
  }
  return changes;
}
