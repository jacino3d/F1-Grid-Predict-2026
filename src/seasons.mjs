import {LEGACY_2026_RULES, calculateStandings} from './domain.mjs';
export function createSeason(id, status = 'upcoming') {
  if (!/^\d{4}$/.test(id) || !['upcoming','active','completed','archived'].includes(status)) throw new Error('Invalid season');
  return {id, status, rules: {...LEGACY_2026_RULES, pointsByPosition: [...LEGACY_2026_RULES.pointsByPosition], tieBreaker: 'shared'}, events: [], results: {}, predictions: {}, players: ['John','Renan','Ronaldo']};
}
export function summarizeSeason(season) {
  const standings = calculateStandings(season);
  return {standings, champions: standings.filter(row => row.points === standings[0]?.points).map(row => row.playerId)};
}
export function transitionSeason(season, next, {closureApproved = false, classificationsVerified = false} = {}) {
  const allowed = {upcoming: ['active'], active: ['completed'], completed: ['archived'], archived: []};
  if (!allowed[season.status]?.includes(next)) throw new Error('Invalid season transition');
  if (next !== 'active' && (!closureApproved || !classificationsVerified)) throw new Error('Closure requires approval and verification');
  return {...structuredClone(season), status: next};
}
