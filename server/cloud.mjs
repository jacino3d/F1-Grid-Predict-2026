import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
export function validateCloudEnvironment(env=process.env){
  if(env.FIRESTORE_EMULATOR_HOST||env.FIREBASE_AUTH_EMULATOR_HOST)throw new Error('Cloud worker cannot use emulator settings');
  if(env.F1_ENV!=='staging'||!/^f1-grid-predict-staging-[a-z0-9-]+$/.test(env.F1_PROJECT_ID??''))throw new Error('Explicit isolated staging project required; production execution is disabled');
  return env.F1_PROJECT_ID;
}
export function cloudFirestore(){const projectId=validateCloudEnvironment();return getFirestore(initializeApp({projectId,credential:applicationDefault()}));}
