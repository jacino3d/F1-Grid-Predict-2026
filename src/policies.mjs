export const PROPOSED_2027_POLICIES = Object.freeze({
  version:'2027-proposed-v1',productionApproved:false,
  substitutionBeforeDeadline:'allow-edit',substitutionAfterDeadline:'preserve-no-transfer',
  postponementBeforeDeadline:'move-deadline',postponementAfterReveal:'keep-locked',
  canceledRace:'zero',shortenedRace:'verified-classification',revisedResult:'recalculate',
  equalPoints:'shared',providerOutage:'preserve'
});
export function eventChange(old,incoming,now,policies=PROPOSED_2027_POLICIES) {
  if(policies.version!=='2027-proposed-v1')throw new Error('Unsupported policy version');
  if(!['allow-edit','preserve'].includes(policies.substitutionBeforeDeadline)||!['move-deadline','keep-deadline'].includes(policies.postponementBeforeDeadline))throw new Error('Unsupported pre-deadline policy');
  for(const key of ['substitutionAfterDeadline','postponementAfterReveal','canceledRace','shortenedRace','revisedResult','equalPoints','providerOutage'])if(policies[key]!==PROPOSED_2027_POLICIES[key])throw new Error('Unsupported competition policy; owner/version review required');
  const locked=!!old&&(old.locked||old.deadlineUtc.toMillis()<=now);
  const preserveRoster=!!old&&(locked||policies.substitutionBeforeDeadline==='preserve');
  const preserveDeadline=!!old&&(locked||policies.postponementBeforeDeadline==='keep-deadline');
  return {locked,deadlineMillis:preserveDeadline?old.deadlineUtc.toMillis():Date.parse(incoming.raceStartUtc),
    driverIds:preserveRoster?old.driverIds:incoming.drivers.map(d=>d.id),drivers:preserveRoster?old.drivers:incoming.drivers};
}
export function reviewEvidence(input,now=new Date().toISOString()) {
  if(!input||input.confirmed!==true||typeof input.documentId!=='string'||!input.documentId.trim())throw new Error('Document confirmation and reference required');
  const url=new URL(input.url);
  if(url.protocol!=='https:'||url.username||url.password)throw new Error('HTTPS evidence URL required');
  if(!Number.isFinite(Date.parse(input.publishedAt)))throw new Error('Evidence publication timestamp required');
  return {url:url.href,documentId:input.documentId.trim(),publishedAt:new Date(input.publishedAt).toISOString(),reviewedAt:now,status:'admin-reviewed',confidence:'human-confirmed',note:String(input.note??'')};
}
