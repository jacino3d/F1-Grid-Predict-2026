import {Timestamp,GeoPoint,DocumentReference,FieldValue,Firestore} from 'firebase-admin/firestore';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const VectorValue = FieldValue.vector([]).constructor;
export function encode(value) {
  if(typeof value==='bigint')return {$type:'int64',value:String(value)};
  if(Object.is(value,-0))return {$type:'number',value:'-0'};
  if(value instanceof VectorValue)return {$type:'vector',items:value.toArray()};
  if(value instanceof Timestamp)return {$type:'timestamp',seconds:value.seconds,nanoseconds:value.nanoseconds};
  if(value instanceof GeoPoint)return {$type:'geopoint',latitude:value.latitude,longitude:value.longitude};
  if(value instanceof DocumentReference)return {$type:'reference',path:value.path,projectId:value.firestore.projectId,databaseId:value.firestore.databaseId??'(default)'};
  if(Buffer.isBuffer(value)||value instanceof Uint8Array)return {$type:'bytes',base64:Buffer.from(value).toString('base64')};
  if(typeof value==='number'&&!Number.isFinite(value))return {$type:'number',value:String(value)};
  if(Array.isArray(value))return {$type:'array',items:value.map(encode)};
  if(value&&typeof value==='object')return {$type:'map',entries:Object.entries(value).map(([k,v])=>[k,encode(v)])};
  return value;
}
export function decode(value,db) {
  if(!value||typeof value!=='object')return value;
  switch(value.$type){
    case 'int64':return BigInt(value.value);
    case 'vector':return FieldValue.vector(value.items);
    case 'timestamp':return new Timestamp(value.seconds,value.nanoseconds);
    case 'geopoint':return new GeoPoint(value.latitude,value.longitude);
    case 'reference':return !value.projectId||value.projectId===db.projectId&&value.databaseId===(db.databaseId??'(default)')?db.doc(value.path):new Firestore({projectId:value.projectId,databaseId:value.databaseId??'(default)'}).doc(value.path);
    case 'bytes':return Buffer.from(value.base64,'base64');
    case 'number':return Number(value.value);
    case 'array':return value.items.map(v=>decode(v,db));
    case 'map':return Object.fromEntries(value.entries.map(([k,v])=>[k,decode(v,db)]));
    default:throw new Error('Unsupported backup value');
  }
}
const digest=records=>createHash('sha256').update(JSON.stringify(records)).digest('hex');
export async function inventory(db) {
  const paths=[];async function walk(parent){for(const col of await parent.listCollections()){paths.push(col.path);for(const ref of await col.listDocuments())await walk(ref);}}
  await walk(db);return paths.sort();
}
export async function snapshot(db,{authorizedReadOnlyProject=null}={}) {
  const local=process.env.FIRESTORE_EMULATOR_HOST==='127.0.0.1:8080'&&db.projectId==='demo-f1-grid-predict';
  const approvedExport=!process.env.FIRESTORE_EMULATOR_HOST&&!process.env.FIREBASE_AUTH_EMULATOR_HOST&&authorizedReadOnlyProject===db.projectId&&process.env.F1_READONLY_EXPORT_APPROVED===db.projectId;
  if(!local&&!approvedExport)throw new Error('Backup requires local demo or explicit read-only export authorization');
  // A separate reader preserves Firestore int64 values without changing application math.
  const reader=new Firestore({projectId:db.projectId,useBigInt:true});
  // The emulator must be quiescent. Transaction reads share one snapshot;
  // collection metadata is checked again to detect inventory changes.
  const collections=await inventory(db);
  const records=await reader.runTransaction(async tx=>{
    const rows=[];for(const path of collections){const docs=await tx.get(reader.collection(path));for(const d of docs.docs)rows.push({path:d.ref.path,data:encode(d.data())});}
    return rows.sort((a,b)=>a.path.localeCompare(b.path));
  },{readOnly:true});
  await reader.terminate();
  if(!isDeepStrictEqual(collections,await inventory(db)))throw new Error('Inventory changed during backup; stop writers and retry');
  return {version:2,projectId:db.projectId,collections,counts:Object.fromEntries(collections.map(path=>[path,records.filter(d=>d.path.slice(0,d.path.lastIndexOf('/'))===path).length])),sha256:digest(records),records};
}
export async function restore(db,backup,{expectedSourceProject='demo-f1-grid-predict'}={}) {
  if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080'||db.projectId!=='demo-f1-grid-predict')throw new Error('Restore is restricted to the isolated local demo database');
  if(![1,2].includes(backup.version)||backup.projectId!==expectedSourceProject||digest(backup.records)!==backup.sha256)throw new Error('Backup integrity failure');
  if((await snapshot(db)).records.length)throw new Error('Restore requires empty isolated database');
  for(const record of backup.records){if(!/^([^/]+\/[^/]+)(\/[^/]+\/[^/]+)*$/.test(record.path))throw new Error('Invalid path');decode(record.data,db);}
  for(let i=0;i<backup.records.length;i+=400){const batch=db.batch();for(const r of backup.records.slice(i,i+400))batch.create(db.doc(r.path),decode(r.data,db));await batch.commit();}
  const check=await snapshot(db);if(check.sha256!==backup.sha256||!isDeepStrictEqual(check.counts,backup.counts))throw new Error('Restore reconciliation failed');
  return check;
}
