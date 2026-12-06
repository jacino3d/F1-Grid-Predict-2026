import {initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';
export {loginApproved,savePrediction} from './firebase-dev.mjs';
export async function connectClient(){
  if(__F1_EMULATOR__){const {connectDevelopmentFirebase}=await import('./firebase-dev.mjs');return connectDevelopmentFirebase();}
  const config=globalThis.__F1_STAGING__;
  if(!config||!/^f1-grid-predict-staging-[a-z0-9-]+$/.test(config.projectId)||config.authDomain!==`${config.projectId}.firebaseapp.com`)throw new Error('Explicit staging settings required');
  const app=initializeApp(config);return {auth:getAuth(app),db:getFirestore(app)};
}
