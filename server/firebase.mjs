import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
// Fail before initializing any SDK if either emulator is absent.
if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' || process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099') throw new Error('Both localhost emulators are required');
export const app = initializeApp({projectId:'demo-f1-grid-predict'});
export const db = getFirestore(app);
export const auth = getAuth(app);
export async function requireAdmin(token) {
  const claims = await auth.verifyIdToken(token);
  const membership = (await db.doc(`approvedUsers/${claims.uid}`).get()).data();
  if (!membership || membership.revoked || membership.role !== 'admin') throw new Error('permission-denied');
  return claims.uid;
}
