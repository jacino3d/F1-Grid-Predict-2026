import {connectApplicationFirebase,loginApproved,savePrediction} from '../src/firebase-dev.mjs';
import {onAuthStateChanged,signInWithCustomToken,signOut} from 'firebase/auth';
import {collection,doc,getDoc,getDocs,onSnapshot,query,where} from 'firebase/firestore';
import {scorePrediction,calculateStandings} from '../src/domain.mjs';
const {auth,db}=connectApplicationFirebase();
const staging=!!globalThis.__F1_STAGING__;
const content=document.querySelector('#content'),message=document.querySelector('#message'),selector=document.querySelector('#season');
let notice='';const drafts={};let loading=true;let user,membership,seasons=[],season,events=[],results={},mine={},all={},health={},view='inicio',eventId,unsubs=[];
const labels={active:'Ativa',upcoming:'Em breve',completed:'Concluída',archived:'Arquivada',scheduled:'Agendada',postponed:'Adiada',canceled:'Cancelada',provisional:'Provisório',final:'Final verificado',amended:'Retificado',synthetic:'Dados sintéticos','jolpica-live':'Jolpica · provisório',ok:'Operacional',error:'Falha'};
const label=v=>labels[v]??v;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const error=e=>{message.textContent=e.code==='permission-denied'?'Permissão negada. Verifique sua conta e o prazo.':`Falha de conexão ou operação: ${e.message}. Nenhum dado de demonstração foi carregado.`;};
const locked=e=>e.locked||e.status!=='scheduled'||e.deadlineUtc.toMillis()<=Date.now()||season?.status!=='active';
const event=()=>events.find(e=>e.id===eventId)??events[0];
async function admin(command){if(staging)throw new Error('API administrativa de staging ainda não configurada');const r=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify({seasonId:season.id,...command})});const data=await r.json();if(!r.ok)throw new Error(data.error);return data;}
async function refresh(){
  if(!season)return;
  try {
    const s=await getDoc(doc(db,'seasons',season.id));season={id:s.id,...s.data()};
    events=(await getDocs(collection(db,'seasons',season.id,'events'))).docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.deadlineUtc.toMillis()-b.deadlineUtc.toMillis());
    results=Object.fromEntries((await getDocs(collection(db,'seasons',season.id,'results'))).docs.map(d=>[d.id,d.data()]));
    health=(await getDoc(doc(db,'seasons',season.id,'syncLogs','health'))).data()??{};
    mine={};all={};
    for(const e of events){const own=await getDoc(doc(db,'seasons',season.id,'events',e.id,'predictions',user.uid));if(own.exists())mine[e.id]=own.data().picks;
      // Only query revealed events. Rules independently enforce privacy at request.time.
      if(locked(e) && (e.locked||e.deadlineUtc.toMillis()<=Date.now()))all[e.id]=Object.fromEntries((await getDocs(collection(db,'seasons',season.id,'events',e.id,'predictions'))).docs.map(d=>[d.id,d.data().picks]));
    }
    loading=false;message.textContent=notice;render();
  }catch(e){error(e);}
}
async function load(){loading=true;content.textContent='Carregando temporada…';try{const selected=season?.id;seasons=(await getDocs(query(collection(db,'seasons'),where('players','array-contains',user.uid)))).docs.map(d=>({id:d.id,...d.data()}));selector.innerHTML=seasons.map(s=>`<option value="${s.id}" ${s.id===selected?'selected':''}>${esc(s.id)} · ${esc(label(s.status))}</option>`).join('');season=seasons.find(s=>s.id===selector.value);if(!season){content.textContent='Nenhuma temporada cadastrada.';return;}
unsubs.forEach(fn=>fn());await refresh();unsubs=['results','events'].map(name=>{let initial=true;return onSnapshot(collection(db,'seasons',season.id,name),(snapshot)=>{if(snapshot.metadata.fromCache)return;if(initial){initial=false;return;}refresh();},error);});}catch(e){error(e);}}
function render(){
  if(!user)return;
  if(loading){content.textContent='Carregando temporada…';return;}
  const e=event();const totals=calculateStandings({players:season.players,events,predictions:all,results,rules:season.rules});
  const standings=()=>totals.map((r,i)=>`<div class="row"><span class="rank">${i+1}</span><b>${esc(season.playerNames?.[r.playerId]??r.playerId)}</b><span class="points">${r.points}<small>PTS</small></span></div>`).join('');
  const raceSelect=`<label>Corrida<select id="event">${events.map(x=>`<option value="${x.id}" ${e?.id===x.id?'selected':''}>${esc(x.name)} · ${esc(label(x.status))}</option>`).join('')}</select></label>`;
  if(view==='admin')content.innerHTML=membership.role!=='admin'?'<p>Permissão administrativa necessária.</p>':`<article class="card"><h2>Sincronização persistente</h2><p>Estado: ${esc(label(health.status??'Sem sincronização'))}</p><p>Último sucesso: ${health.lastSuccess?.toDate().toLocaleString('pt-BR')??'Nenhum'}</p><p>Fonte: ${esc(label(health.source??'—'))}</p><button class="action" id="sync">Sincronizar dados sintéticos</button><button class="action" id="lock" ${!e?'disabled':''}>Bloquear evento de teste</button><button class="action" id="import" ${!e?'disabled':''}>Importar resultado de teste</button><button class="action" id="revise" ${!e?'disabled':''}>Revisar resultado de teste</button><p>As operações são autenticadas e auditadas no emulador.</p><label>Nova temporada sintética<input id="new-season" value="2100" inputmode="numeric"></label><button class="action" id="create-season">Criar temporada de teste</button><button class="action" id="transition">Avançar estado da temporada sintética</button><button class="action" id="provider">Consultar Jolpica sem gravar</button><pre id="audit"></pre></article>`;
  else if(view==='classificacao'||view==='historico')content.innerHTML=`<article class="card"><h2>${view==='historico'?'Histórico da temporada':'Classificação'}</h2><p>${esc(label(season.status))} · pontuação por posição exata · empates compartilhados</p>${standings()}${events.map(x=>`<p>${esc(x.name)} · ${esc(label(x.status))} · ${esc(label(results[x.id]?.status??'Aguardando resultado'))}</p>`).join('')}</article>`;
  else if(!e)content.innerHTML='<article class="card">Calendário vazio. Aguardando sincronização.</article>';
  else if(view==='palpites')content.innerHTML=`<div class="grid"><form class="card" id="picks">${raceSelect}<h2>Monte seu top 5</h2><p>${locked(e)?'Palpites encerrados / somente leitura':'Somente você pode ver seu palpite antes do bloqueio.'}</p>${[10,7,5,3,1].map((points,i)=>`<div class="pick"><label for="pick${i}">P${i+1}<small>${points} PTS</small></label><select required id="pick${i}" ${locked(e)?'disabled':''}><option value="">Escolha um piloto</option>${e.drivers.map(d=>`<option value="${esc(d.id)}" ${(drafts[season.id+e.id+user.uid]??mine[e.id])?.[i]===d.id?'selected':''}>${esc(d.name)} · ${esc(d.team)}</option>`).join('')}</select></div>`).join('')}<button class="action" ${locked(e)?'disabled':''}>Salvar palpite</button></form><aside class="card"><h3>Palpites revelados</h3>${all[e.id]?Object.entries(all[e.id]).map(([uid,picks])=>`<p>${esc(season.playerNames?.[uid]??uid)}: ${picks.map(esc).join(' · ')}</p>`).join(''):'Disponíveis após o bloqueio.'}${e.substitutionReview?'<p>Substituição detectada. Palpites preservados; regra de substituição pendente.</p>':''}</aside></div>`;
  else if(view==='resultados')content.innerHTML=`<article class="card">${raceSelect}<h2>Resultados e pontuação</h2><p>${esc(label(results[e.id]?.status??'Aguardando resultado'))} · ${esc(label(results[e.id]?.source??'Sem fonte'))}</p>${results[e.id]?Object.entries(all[e.id]??{}).map(([uid,picks])=>`<h3>${esc(season.playerNames?.[uid]??uid)} · ${scorePrediction(picks,results[e.id].topFive,season.rules)} pontos</h3>${picks.map((pick,i)=>`<div class="row">P${i+1} · ${esc(pick)} <span class="points">+${pick===results[e.id].topFive[i]?season.rules.pointsByPosition[i]:0}</span></div>`).join('')}`).join(''):''}</article>`;
  else content.innerHTML=`<div class="grid"><article class="card hero"><span class="tag">${esc(label(e.source))} · ${esc(label(e.status))}</span><h2>${esc(e.name)}</h2><p>${esc(e.track)}</p><p>${new Date(e.raceStartUtc).toLocaleString('pt-BR')} · horário local</p><div class="timer" id="timer"></div><p>${mine[e.id]?'Palpite salvo no Firestore':'Seu palpite está pendente'}</p><button class="action" id="predict">${locked(e)?'Consultar palpites':'Preparar meu top 5'}</button></article><article class="card"><h2>Classificação</h2>${standings()}</article></div>`;
  document.querySelector('#event')?.addEventListener('change',x=>{eventId=x.target.value;render();});
  document.querySelector('#predict')?.addEventListener('click',()=>{view='palpites';render();});
  document.querySelector('#picks')?.addEventListener('change',x=>{drafts[season.id+e.id+user.uid]=[...x.currentTarget.querySelectorAll('.pick select')].map(s=>s.value);});
  document.querySelector('#picks')?.addEventListener('submit',async x=>{x.preventDefault();try{const picks=[...x.target.querySelectorAll('.pick select')].map(s=>s.value);await savePrediction(db,season.id,e.id,user.uid,picks);notice='Palpite salvo no Firestore.';await refresh();message.textContent=notice;}catch(err){error(err);}});
  const bind=(button,fn)=>document.querySelector(button)?.addEventListener('click',async()=>{try{await fn();await refresh();message.textContent='Operação concluída e auditada.';}catch(err){error(err);}});
  bind('#sync',()=>admin({action:'sync',source:'synthetic',events:events.length?events.map(({providerId,name,track,status,raceStartUtc,drivers})=>({providerId,name,track,status,raceStartUtc,drivers})):[{providerId:'synthetic-first',name:'GP sintético de desenvolvimento',track:'Circuito de testes',status:'scheduled',raceStartUtc:new Date(Date.now()+86400000).toISOString(),drivers:['a','b','c','d','e','f'].map(id=>({id,name:'Piloto teste '+id,team:'Equipe de testes'}))}]}));
  bind('#create-season',async()=>{await admin({action:'create',seasonId:document.querySelector('#new-season').value,players:season.players});await load();});
  bind('#transition',()=>admin({action:'transition',status:({upcoming:'active',active:'completed',completed:'archived'})[season.status],approved:true}));
  bind('#provider',async()=>{const report=await admin({action:'provider-sync',dryRun:true});message.textContent=JSON.stringify(report);});
  bind('#lock',()=>admin({action:'lock',eventId:e.id}));
  bind('#import',()=>admin({action:'sync',source:'synthetic',results:[{eventId:e.id,topFive:e.driverIds.slice(0,5)}]}));
  bind('#revise',()=>admin({action:'sync',source:'synthetic',results:[{eventId:e.id,topFive:[e.driverIds[1],e.driverIds[0],...e.driverIds.slice(2,5)]}]}));
  if(view==='admin'&&membership.role==='admin')getDocs(collection(db,'seasons',season.id,'audit')).then(s=>{const el=document.querySelector('#audit');if(el)el.textContent=`${s.size} registros de auditoria persistidos`;}).catch(error);
  tick();
}
function tick(){const t=document.querySelector('#timer'),e=event();if(t&&e){const s=Math.max(0,Math.floor((e.deadlineUtc.toMillis()-Date.now())/1000));t.textContent=locked(e)?'PALPITES ENCERRADOS':`${Math.floor(s/3600)}h ${Math.floor(s/60)%60}m ${s%60}s`;}}
onAuthStateChanged(auth,async value=>{user=value;unsubs.forEach(fn=>fn());if(!user){content.innerHTML='<article class="card"><h2>Entre no grid</h2><p>Contas sintéticas autenticadas pelo emulador. Nenhuma conta real está vinculada.</p>'+['john','renan','ronaldo'].map(n=>`<button class="action" data-login="dev-${n}">Entrar como ${n}</button>`).join('')+'<button class="action" id="google">Entrar com Google</button><p><a href="/dev/index.html?demo=1">Abrir demonstração sem persistência</a></p></article>';if(staging){document.querySelectorAll('[data-login]').forEach(b=>b.remove());content.querySelector('p').textContent='Entre com sua conta Google aprovada para staging.';content.querySelector('a')?.remove();}document.querySelectorAll('[data-login]').forEach(b=>b.onclick=async()=>{try{const r=await fetch('/api/emulator-login',{method:'POST',body:JSON.stringify({uid:b.dataset.login})});await signInWithCustomToken(auth,(await r.json()).token);}catch(e){error(e);}});document.querySelector('#google').onclick=()=>loginApproved({auth,db}).catch(error);return;}
try{membership=(await getDoc(doc(db,'approvedUsers',user.uid))).data();if(!membership||membership.revoked){await signOut(auth);throw new Error('Conta não autorizada');}document.querySelector('.identity').innerHTML=`<strong>${esc(membership.displayName)}</strong><button id="logout">Sair</button>`;document.querySelector('#logout').onclick=()=>signOut(auth);await load();}catch(e){error(e);}});
selector.onchange=()=>{if(season?.id===selector.value)return;notice='';season=seasons.find(s=>s.id===selector.value);load();};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{view=b.dataset.view;document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('active',x===b));render();});
window.addEventListener('offline',()=>{message.textContent='Sem conexão. Novos palpites exigem confirmação do servidor.';});
window.addEventListener('online',refresh);setInterval(tick,1000);
