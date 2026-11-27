import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore with the provisioned database ID
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');

// Validate connection safely without spamming streams when quota is reached
async function testFirestoreConnection() {
  try {
    const quotaReached = localStorage.getItem('cinestream_firestore_quota_exceeded');
    if (quotaReached === new Date().toISOString().slice(0, 10)) {
      return;
    }
    await getDocFromServer(doc(db, 'catalog', 'connection_test'));
  } catch (error: any) {
    const msg = String(error?.message || error);
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota limit exceeded') || error?.code === 'resource-exhausted') {
      try {
        localStorage.setItem('cinestream_firestore_quota_exceeded', new Date().toISOString().slice(0, 10));
      } catch {}
    }
  }
}

testFirestoreConnection().catch(() => {});

export { app, firebaseConfig };
