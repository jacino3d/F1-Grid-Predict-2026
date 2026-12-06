import {initializeApp} from 'firebase/app';
import {getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup} from 'firebase/auth';
import {getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, serverTimestamp} from 'firebase/firestore';

export function connectDevelopmentFirebase(config = {projectId: 'demo-f1-grid-predict', apiKey: 'demo-key', authDomain: 'localhost'}) {
  if (config.projectId !== 'demo-f1-grid-predict') throw new Error('Development requires the demo project');
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true});
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  return {auth, db};
}
export async function loginApproved({auth, db}) {
  const {user} = await signInWithPopup(auth, new GoogleAuthProvider());
  const membership = await getDoc(doc(db, 'approvedUsers', user.uid));
  if (!membership.exists()) { await auth.signOut(); throw new Error('Conta não autorizada'); }
  return {user, membership: membership.data()};
}
export async function savePrediction(db, seasonId, eventId, uid, picks) {
  return setDoc(doc(db, 'seasons', seasonId, 'events', eventId, 'predictions', uid), {picks, updatedAt: serverTimestamp()});
}
