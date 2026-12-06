import {validateTopFive} from './domain.mjs';

// Produces a reviewable decision, never a database write.
export function planResultUpdate(existing, incoming) {
  if (!incoming || incoming.status !== 'provisional' || !validateTopFive(incoming.topFive)) {
    throw new TypeError('Invalid provider result');
  }
  if (existing?.adminOverride) return {action: 'skip-admin-override'};
  if (existing && JSON.stringify(existing.topFive) === JSON.stringify(incoming.topFive)) {
    return {action: 'unchanged'};
  }
  if (existing && ['final', 'amended'].includes(existing.status)) {
    return {action: 'review-revision', previous: existing.topFive, incoming: incoming.topFive};
  }
  return {action: existing ? 'revise-provisional' : 'create-provisional',
    next: {...incoming, revision: (existing?.revision ?? 0) + 1}};
}
