import {spawn} from 'node:child_process';
import {mkdir,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,getDocs,collection,setDoc,serverTimestamp,deleteDoc} from 'firebase/firestore';
import {Timestamp,GeoPoint,FieldValue} from 'firebase-admin/firestore';
import {db,auth} from '../server/firebase.mjs';
import {execute} from '../server/operations.mjs';
import {snapshot,restore} from '../server/backup.mjs';
import {scorePrediction} from '../src/domain.mjs';
await import('../scripts/seed-emulator.mjs').catch(e=>{throw e;});
const sid='2098',players=['dev-john','dev-renan','dev-ronaldo'];
await execute(db,'dev-john',{action:'create',seasonId:sid,players});
await execute(db,'dev-john',{action:'transition',seasonId:sid,status:'active'});
const drivers=['a','b','c','d','e','f'].map(id=>({id,name:`Piloto ${id.toUpperCase()} Teste`,team:'Equipe de testes'}));
const incoming={providerId:'fixture-integration',name:'GP funcional sintético',status:'scheduled',raceStartUtc:new Date(Date.now()+3600000).toISOString(),drivers};
await execute(db,'dev-john',{action:'sync',seasonId:sid,source:'synthetic',events:[incoming]});
const eventDoc=(await db.collection(`seasons/${sid}/events`).get()).docs[0];const eid=eventDoc.id;
const env=await initializeTestEnvironment({projectId:'demo-f1-grid-predict',firestore:{host:'127.0.0.1',port:8080,rules:await readFile('firestore.rules','utf8')}});
const server=spawn(process.execPath,['scripts/preview.mjs'],{stdio:'inherit',env:process.env});
let browser;
try {
  for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:4173')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  browser=await chromium.launch({channel:'chrome',headless:true});
  const pages=[];
  for(const [index,name] of ['john','renan','ronaldo'].entries()){
    console.log('Browser player',name);const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();pages.push(page);
    await page.goto('http://127.0.0.1:4173');await page.getByRole('button',{name:`Entrar como ${name}`,exact:true}).click();
    await page.locator('#season option').first().waitFor({state:'attached'});await page.locator('#season').selectOption(sid);
    await page.getByRole('button',{name:'Meus palpites',exact:true}).click();await page.locator('#pick0').waitFor();
    for(let i=0;i<5;i++)await page.locator(`#pick${i}`).selectOption(drivers[(i+index)%6].id);
    await page.getByRole('button',{name:'Salvar palpite',exact:true}).click();try{await page.getByRole('status').filter({hasText:'Palpite salvo no Firestore.'}).waitFor();}catch(err){console.log(await page.locator('body').innerText());throw err;}
    await page.reload();await page.locator('#season option').first().waitFor({state:'attached'});await page.locator('#season').selectOption(sid);await page.getByRole('button',{name:'Meus palpites',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('#pick0')?.value!=='' );assert.equal(await page.locator('#pick0').inputValue(),drivers[index].id);
  }
  const john=env.authenticatedContext('dev-john').firestore(),outsider=env.authenticatedContext('outsider').firestore();
  async function apiToken(uid){const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:await auth.createCustomToken(uid),returnSecureToken:true})});return (await r.json()).idToken;}
  const httpCommand=async(token,command)=>fetch('http://127.0.0.1:4173/api/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({seasonId:sid,...command})});
  assert.equal((await httpCommand(await apiToken('dev-renan'),{action:'sync'})).status,403);
  assert.equal((await httpCommand('invalid',{action:'sync'})).status,403);
  assert.equal((await httpCommand(await apiToken('dev-john'),{action:'sync'})).status,200);
  await pages[0].getByRole('button',{name:'Administração',exact:true}).click();
  await pages[0].getByRole('button',{name:'Sincronizar dados sintéticos',exact:true}).click();
  await pages[0].getByRole('status').filter({hasText:'Operação concluída e auditada.'}).waitFor();
  const pred=(d,uid='dev-john')=>doc(d,'seasons',sid,'events',eid,'predictions',uid);
  await assertFails(getDoc(pred(john,'dev-renan')));
  await assertFails(getDocs(collection(john,'seasons',sid,'events',eid,'predictions')));
  await assertFails(getDocs(collection(outsider,'seasons')));
  await assertFails(getDocs(collection(john,'seasons'))); // Membership query constraints are mandatory.
  await db.doc('approvedUsers/other-approved').set({role:'player',revoked:false});
  await assertFails(getDoc(doc(env.authenticatedContext('other-approved').firestore(),'seasons',sid)));
  await assertFails(setDoc(pred(john,'dev-renan'),{picks:['a','b','c','d','e'],updatedAt:serverTimestamp()}));
  await assertFails(setDoc(pred(john),{picks:['a','a','c','d','e'],updatedAt:serverTimestamp()}));
  await assertFails(setDoc(pred(john),{picks:['a','b','c','d','bad'],updatedAt:serverTimestamp()}));
  await assertFails(setDoc(pred(john),{picks:['a','b','c','d','e'],updatedAt:serverTimestamp(),admin:true}));
  await assertFails(setDoc(doc(john,'seasons',sid,'events',eid),{locked:false}));
  await assertFails(setDoc(doc(john,'seasons',sid,'audit','malicious'),{actor:'dev-john'}));
  await assertFails(setDoc(doc(john,'seasons','different','events',eid,'predictions','dev-john'),{picks:['a','b','c','d','e'],updatedAt:serverTimestamp()}));
  await db.doc('approvedUsers/dev-renan').update({revoked:true});
  await assertFails(getDoc(pred(env.authenticatedContext('dev-renan').firestore(),'dev-renan')));
  await db.doc('approvedUsers/dev-renan').update({revoked:false});
  // Reach trusted emulator server deadline; moving browser time cannot reopen it.
  await eventDoc.ref.update({deadlineUtc:Timestamp.fromMillis(Date.now()-1000)});
  await pages[0].evaluate(()=>{globalThis.originalNow=Date.now;Date.now=()=>0;});
  await pages[0].getByRole('button',{name:'Meus palpites',exact:true}).click();
  await pages[0].getByRole('button',{name:'Salvar palpite',exact:true}).click();
  await pages[0].getByRole('status').filter({hasText:'Permissão negada'}).waitFor();
  await pages[0].evaluate(()=>{Date.now=globalThis.originalNow;});
  await assertFails(setDoc(pred(john),{picks:['a','b','c','d','e'],updatedAt:serverTimestamp()}));
  await assertSucceeds(getDocs(collection(john,'seasons',sid,'events',eid,'predictions')));
  await execute(db,'dev-john',{action:'sync',seasonId:sid,events:[{...incoming,raceStartUtc:new Date(Date.now()+7200000).toISOString()}]});
  assert.equal((await eventDoc.ref.get()).data().locked,true);
  const resultCommand={action:'sync',seasonId:sid,source:'synthetic',results:[{eventId:eid,topFive:['a','b','c','d','e']}]};
  await execute(db,'dev-john',resultCommand);
  assert.equal((await db.doc(`seasons/${sid}/standings/current`).get()).data().rows.find(r=>r.playerId==='dev-john').points,26);
  const count=(await db.collection(`seasons/${sid}/audit`).get()).size;
  await execute(db,'dev-john',resultCommand);assert.equal((await db.collection(`seasons/${sid}/audit`).get()).size,count);
  await execute(db,'dev-john',{...resultCommand,results:[{eventId:eid,topFive:['b','a','c','d','e']}]});
  assert.equal((await db.doc(`seasons/${sid}/standings/current`).get()).data().rows.find(r=>r.playerId==='dev-john').points,9);
  await execute(db,'dev-john',{...resultCommand,action:'override',reason:'Synthetic correction test'});
  await execute(db,'dev-john',{...resultCommand,results:[{eventId:eid,topFive:['b','a','c','d','e']}]});
  assert.equal((await db.doc(`seasons/${sid}/results/${eid}`).get()).data().topFive[0],'a');
  await execute(db,'dev-john',{action:'sync',seasonId:sid,events:[{...incoming,drivers:[...drivers.slice(0,5),{id:'g',name:'Substituto',team:'Teste'}]}]});
  const future={...incoming,providerId:'future-race',name:'GP futuro de teste'};
  await execute(db,'dev-john',{action:'sync',seasonId:sid,events:[future]});
  await execute(db,'dev-john',{action:'sync',seasonId:sid,events:[{...future,status:'postponed'}]});
  await execute(db,'dev-john',{action:'sync',seasonId:sid,events:[{...future,status:'canceled'}]});
  assert.equal((await db.collection(`seasons/${sid}/events`).where('providerId','==','future-race').get()).docs[0].data().status,'canceled');
  assert.deepEqual((await db.doc(`seasons/${sid}/events/${eid}/predictions/dev-john`).get()).data().picks,['a','b','c','d','e']);
  await assertFails(setDoc(pred(john),{picks:['a','b','c','d','e'],updatedAt:serverTimestamp()}));
  const page=pages[0];await page.getByRole('button',{name:'Visão geral',exact:true}).click();await page.reload();await page.locator('#season option').first().waitFor({state:'attached'});await page.locator('#season').selectOption(sid);
  await page.waitForSelector('#predict');await mkdir('review',{recursive:true});await page.screenshot({path:'review/m3-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});await page.screenshot({path:'review/m3-mobile.png',fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await execute(db,'dev-john',{action:'transition',seasonId:sid,status:'completed',approved:true});await execute(db,'dev-john',{action:'transition',seasonId:sid,status:'archived',approved:true});
  await assert.rejects(execute(db,'dev-john',resultCommand),/immutable/);await assertFails(setDoc(pred(john),{picks:['a','b','c','d','e'],updatedAt:serverTimestamp()}));
  // Typed backup drill in the emulator: archive is exported with all nested collections.
  await db.doc('typed/values').set({timestamp:new Timestamp(123,456789),geo:new GeoPoint(1,2),bytes:Buffer.from([0,1,255]),reference:db.doc('typed/target'),nan:NaN,infinity:Infinity,map:{$type:'literal'},array:[null,true,'á',1],int64:9223372036854775807n,vector:FieldValue.vector([1,2,3])});
  const backup=await snapshot(db);assert.ok(backup.records.length>0);
  for(const record of [...backup.records].reverse())await db.doc(record.path).delete();
  await restore(db,backup);
  assert.equal((await snapshot(db)).sha256,backup.sha256);
  assert.equal(scorePrediction((await db.doc(`seasons/${sid}/events/${eid}/predictions/dev-john`).get()).data().picks,(await db.doc(`seasons/${sid}/results/${eid}`).get()).data().topFive),26);
  console.log('PASS: three-player browser persistence, secrecy, deadlines, revised standings, idempotence, override, cancellation, substitution, archival, typed backup restore');
} finally {await browser?.close();server.kill();await env.cleanup();}
process.exit(0);
