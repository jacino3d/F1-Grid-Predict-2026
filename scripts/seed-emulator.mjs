import {auth,db} from '../server/firebase.mjs';
import {execute} from '../server/operations.mjs';
for(const name of ['john','renan','ronaldo']) {
  const uid=`dev-${name}`;
  try{await auth.createUser({uid,displayName:name[0].toUpperCase()+name.slice(1),email:`${name}@example.test`});}catch(e){if(e.code!=='auth/uid-already-exists'&&e.code!=='auth/email-already-exists')throw e;}
  await db.doc(`approvedUsers/${uid}`).set({displayName:name[0].toUpperCase()+name.slice(1),role:name==='john'?'admin':'player',synthetic:true,revoked:false});
}
if(!(await db.doc('seasons/2099').get()).exists) {
  await execute(db,'dev-john',{action:'create',seasonId:'2099',players:['dev-john','dev-renan','dev-ronaldo']});
  await execute(db,'dev-john',{action:'transition',seasonId:'2099',status:'active'});
  await execute(db,'dev-john',{action:'sync',seasonId:'2099',source:'synthetic',events:[{providerId:'fixture-one',name:'GP de integração (teste)',track:'Circuito sintético',status:'scheduled',raceStartUtc:new Date(Date.now()+86400000).toISOString(),drivers:['Aurora','Bruno','Caio','Diego','Eduardo','Felipe'].map((name,i)=>({id:`test-${i}`,name:`${name} Teste`,team:`Equipe ${i%3+1}`,color:['#db5659','#699bdd','#59b99b'][i%3]}))}]});
}
console.log('Synthetic emulator identities and season 2099 ready. No real user mapping.');
if(process.argv[1]?.endsWith('seed-emulator.mjs'))process.exit(0);
