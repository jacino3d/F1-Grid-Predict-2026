// Independent structured cross-check. Never grants FIA final status or automatic eligibility.
export function parseOpenF1Drivers(rows,sessionKey) {
  if(!Array.isArray(rows))throw new Error('Invalid OpenF1 driver response');
  const seen=new Set();
  return rows.map(row=>{
    if(row.session_key!==sessionKey||!Number.isInteger(row.driver_number)||!row.full_name||seen.has(row.driver_number))throw new Error('Ambiguous OpenF1 identity');
    seen.add(row.driver_number);
    return {externalId:`openf1-${sessionKey}-${row.driver_number}`,number:row.driver_number,name:row.full_name,team:row.team_name??'',color:/^[0-9a-f]{6}$/i.test(row.team_colour??'')?`#${row.team_colour}`:'#8792a2'};
  });
}
export async function verifyOpenF1(getJson,{sessionKey,driverMap,expectedTopFive,now=new Date().toISOString()}) {
  if(!Number.isSafeInteger(sessionKey)||sessionKey<=0)throw new Error('An explicit verified session mapping is required');
  const base='https://api.openf1.org/v1';
  const drivers=parseOpenF1Drivers(await getJson(`${base}/drivers?session_key=${sessionKey}`),sessionKey);
  const rows=await getJson(`${base}/session_result?session_key=${sessionKey}`);
  if(!Array.isArray(rows))throw new Error('Invalid OpenF1 classification');
  const top=rows.filter(r=>r.position>=1&&r.position<=5).sort((a,b)=>a.position-b.position);
  const mapped=top.map(r=>driverMap?.[r.driver_number]);
  const complete=top.length===5&&top.every((r,i)=>r.session_key===sessionKey&&r.position===i+1&&!r.dsq)&&mapped.every(Boolean)&&new Set(mapped).size===5;
  return {provider:'openf1',sessionKey,sourceUrl:`${base}/session_result?session_key=${sessionKey}`,fetchedAt:now,
    status:!complete?'needs-mapping':JSON.stringify(mapped)===JSON.stringify(expectedTopFive)?'corroborated':'conflict',
    confidence:'secondary-unofficial',drivers,topFive:complete?mapped:null};
}
