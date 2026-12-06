import {readFileSync} from 'node:fs';
import {initializeTestEnvironment, assertSucceeds, assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,collection,deleteDoc,Timestamp,serverTimestamp} from 'firebase/firestore';
import assert from 'node:assert/strict';
import {scorePrediction} from '../src/domain.mjs';
if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080') throw new Error('Local emulator required');
const env = await initializeTestEnvironment({projectId:'demo-f1-grid-predict',firestore:{host:'127.0.0.1',port:8080,rules:readFileSync('firestore.rules','utf8')}});
try {
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    for(const uid of ['john-test','renan-test']) await setDoc(doc(db,'approvedUsers',uid),{playerId:uid,role:uid==='john-test'?'admin':'player'});
    await setDoc(doc(db,'seasons','2027'),{status:'active',players:['john-test','renan-test']});
    await setDoc(doc(db,'seasons','2027','roster','eligible'),{driverIds:['a','b','c','d','e','f']});
    for(const [id,deadline,locked] of [['open',Date.now()+3600000,false],['past',Date.now()-3600000,false],['locked',Date.now()+3600000,true]])
      await setDoc(doc(db,'seasons','2027','events',id),{status:'scheduled',deadlineUtc:Timestamp.fromMillis(deadline),locked,rosterConfirmed:true,driverIds:['a','b','c','d','e','f']});
    for(const id of ['open','past','locked']) await setDoc(doc(db,'seasons','2027','events',id,'predictions','renan-test'),{picks:['a','b','c','d','e'],updatedAt:Timestamp.now()});
    await setDoc(doc(db,'seasons','2026'),{status:'archived',players:['john-test','renan-test']});
    await setDoc(doc(db,'seasons','2026','events','old'),{status:'scheduled',deadlineUtc:Timestamp.fromMillis(Date.now()+3600000),locked:false});
    await setDoc(doc(db,'seasons','2026','roster','eligible'),{driverIds:['a','b','c','d','e']});
  });
  const john=env.authenticatedContext('john-test').firestore();
  const outsider=env.authenticatedContext('outsider').firestore();
  const anonymous=env.unauthenticatedContext().firestore();
  const path=(db,id='open',uid='john-test',season='2027')=>doc(db,'seasons',season,'events',id,'predictions',uid);
  const valid=()=>({picks:['a','b','c','d','e'],updatedAt:serverTimestamp()});
  await assertSucceeds(setDoc(path(john),valid()));
  await assertFails(setDoc(path(outsider),valid()));
  await assertFails(setDoc(path(anonymous),valid()));
  await assertFails(setDoc(path(john,'open','renan-test'),valid()));
  await assertFails(setDoc(path(john),{...valid(),picks:['a','a','b','c','d']}));
  await assertFails(setDoc(path(john),{...valid(),picks:['a','b','c','d','unknown']}));
  await assertFails(setDoc(path(john),{...valid(),updatedAt:Timestamp.fromMillis(0)}));
  await assertFails(setDoc(path(john,'past'),valid()));
  await assertFails(setDoc(path(john,'locked'),valid()));
  await assertFails(setDoc(path(john,'old','john-test','2026'),valid()));
  await assertFails(getDoc(path(john,'open','renan-test')));
  await assertSucceeds(getDoc(path(john,'past','renan-test')));
  await assertSucceeds(getDoc(path(john,'locked','renan-test')));
  await assertFails(setDoc(doc(john,'approvedUsers','john-test'),{role:'admin'}));
  await assertFails(setDoc(doc(john,'seasons','2027','results','open'),{status:'final'}));
  console.log('15 emulator authorization assertions passed');
  await env.withSecurityRulesDisabled(async context=>{
    const db=context.firestore();
    const source={predictions:[{id:'1_John',data:{raceId:1,player:'John',picks:['a','b','c','d','e'],updatedAt:1}}],results:[{id:'1',data:{raceId:1,result:['a','b','c','d','e'],updatedAt:2}}]};
    for(const [name,records] of Object.entries(source))for(const record of records)await setDoc(doc(db,name,record.id),record.data);
    const exported={};for(const name of Object.keys(source))exported[name]=(await getDocs(collection(db,name))).docs.map(d=>({id:d.id,data:d.data()}));
    assert.deepEqual(exported,source);
    for(const [name,records] of Object.entries(source))for(const record of records)await deleteDoc(doc(db,name,record.id));
    for(const [name,records] of Object.entries(exported))for(const record of records)await setDoc(doc(db,name,record.id),record.data);
    for(const [name,records] of Object.entries(source))assert.deepEqual((await getDocs(collection(db,name))).docs.map(d=>({id:d.id,data:d.data()})),records);
    assert.equal(scorePrediction(exported.predictions[0].data.picks,exported.results[0].data.result),26);
    console.log('Emulator fixture backup/restore drill: exact documents, counts and score reconciled');
  });
} finally {await env.cleanup();}
