import {initializeApp,deleteApp} from 'firebase/app';
import {getFirestore,connectFirestoreEmulator,collection,getDocs,doc,setDoc} from 'firebase/firestore';
import {readFile,writeFile} from 'node:fs/promises';
// Legacy fixture backup drill only. These collections must contain JSON-native fields.
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8080')throw new Error('Local Firestore emulator required');
const [mode,file]=process.argv.slice(2);
if(!['export','restore'].includes(mode)||!file)throw new Error('Usage: emulator-backup.mjs export|restore file.json');
const app=initializeApp({projectId:'demo-f1-grid-predict',apiKey:'demo'});
const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8080);
try {
  if(mode==='export') {
    const snapshot={};for(const name of ['predictions','results','meta']) snapshot[name]=(await getDocs(collection(db,name))).docs.map(d=>({id:d.id,data:d.data()}));
    await writeFile(file,JSON.stringify(snapshot,null,2),{flag:'wx'});
  } else {
    const snapshot=JSON.parse(await readFile(file,'utf8'));
    for(const name of ['predictions','results','meta']) {
      if(!Array.isArray(snapshot[name]))throw new Error('Incomplete export');
      if(!(await getDocs(collection(db,name))).empty)throw new Error('Restore requires empty target collections');
    }
    for(const name of ['predictions','results','meta'])for(const record of snapshot[name]) {
      if(!record.id||record.id.includes('/'))throw new Error('Invalid document ID');
      await setDoc(doc(db,name,record.id),record.data);
    }
  }
} finally {await deleteApp(app);}
