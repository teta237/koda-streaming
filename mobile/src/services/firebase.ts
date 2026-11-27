import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';

export const firebaseConfig = {
  projectId: "macro-river-8mn89",
  appId: "1:694638337121:web:8cff97020a57cbb8e2de20",
  apiKey: "AIzaSyALEvkDnwB62cWDGKE2h9Y7CNJ4fPMeJ_I",
  authDomain: "macro-river-8mn89.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-remixcinstreampl-a7fa2796-0650-49a9-a9fb-fd14dbd25f53",
  storageBucket: "macro-river-8mn89.firebasestorage.app",
  messagingSenderId: "694638337121"
};

export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');
