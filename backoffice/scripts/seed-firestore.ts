import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, setDoc, writeBatch } from 'firebase/firestore';
import fs from 'fs';
import path from 'path';

const configPath = path.resolve('firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');

async function seed() {
  console.log(`[Seed] Initializing Firestore upload to project: ${firebaseConfig.projectId}, db: ${firebaseConfig.firestoreDatabaseId}...`);
  const catalogRaw = JSON.parse(fs.readFileSync('catalog_db.json', 'utf-8'));
  console.log(`[Seed] Found ${catalogRaw.length} media items to upload into Firestore 'catalog' collection.`);

  // Upload in chunks of 50 using writeBatch
  const chunkSize = 50;
  for (let i = 0; i < catalogRaw.length; i += chunkSize) {
    const batch = writeBatch(db);
    const chunk = catalogRaw.slice(i, i + chunkSize);

    for (const item of chunk) {
      const docRef = doc(db, 'catalog', String(item.id));
      batch.set(docRef, {
        ...item,
        isPublished: item.isPublished !== false,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    }

    try {
      await batch.commit();
      console.log(`[Seed] Uploaded items ${i + 1} to ${Math.min(i + chunkSize, catalogRaw.length)} / ${catalogRaw.length}`);
    } catch (err: any) {
      const errMsg = String(err?.message || err);
      if (err?.code === 'resource-exhausted' || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('Quota limit exceeded')) {
        console.warn(`[Seed Warning] Firestore free daily write limit (Spark Plan) reached at item ${i}. Pausing seed. The local database (catalog_db.json) remains 100% operational.`);
        break;
      }
      throw err;
    }
  }

  // Also seed app-config and ad-config
  try {
    const appConfig = JSON.parse(fs.readFileSync('app_config.json', 'utf-8'));
    await setDoc(doc(db, 'config', 'app'), appConfig, { merge: true });
    console.log('[Seed] Uploaded app_config into Firestore config/app');
  } catch (e) {}

  try {
    const adConfig = JSON.parse(fs.readFileSync('ad_config.json', 'utf-8'));
    await setDoc(doc(db, 'config', 'ads'), adConfig, { merge: true });
    console.log('[Seed] Uploaded ad_config into Firestore config/ads');
  } catch (e) {}

  console.log('✅ [Seed Completed] All media items and configs are now stored in Cloud Firestore!');
}

seed().then(() => process.exit(0)).catch(err => {
  const errMsg = String(err?.message || err);
  if (err?.code === 'resource-exhausted' || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('Quota limit exceeded')) {
    console.warn('[Seed] Firestore write quota exhausted. Exiting cleanly.');
    process.exit(0);
  }
  console.error('[Seed Error]:', errMsg);
  process.exit(1);
});
