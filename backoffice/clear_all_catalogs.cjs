const fs = require('fs');
const path = require('path');
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, writeBatch } = require('firebase/firestore');

async function main() {
  console.log('[Wipe] Starting catalog wipe...');

  // 1. Clear local DB files
  const dbPath = path.resolve(__dirname, 'catalog_db.json');
  const backupPath = path.resolve(__dirname, 'catalog_db_backup.json');
  fs.writeFileSync(dbPath, '[]', 'utf8');
  fs.writeFileSync(backupPath, '[]', 'utf8');
  console.log('[Wipe] Cleared local catalog_db.json and catalog_db_backup.json');

  // 2. Connect to Firestore
  const config = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8'));
  const app = initializeApp(config);
  const db = getFirestore(app, config.firestoreDatabaseId || '(default)');
  console.log('[Wipe] Connected to Firestore project:', config.projectId, 'database:', config.firestoreDatabaseId);

  // 3. Clear 'catalog' collection in Firestore
  for (const colName of ['catalog', 'videos']) {
    try {
      const snap = await getDocs(collection(db, colName));
      console.log(`[Wipe] Found ${snap.docs.length} documents in collection '${colName}'`);
      if (snap.docs.length > 0) {
        let batch = writeBatch(db);
        let count = 0;
        for (const docSnap of snap.docs) {
          batch.delete(docSnap.ref);
          count++;
          if (count % 450 === 0) {
            await batch.commit();
            batch = writeBatch(db);
            console.log(`[Wipe] Committed batch delete of ${count} documents...`);
          }
        }
        await batch.commit();
        console.log(`[Wipe] Successfully deleted all ${count} documents from '${colName}'`);
      }
    } catch (e) {
      console.warn(`[Wipe] Warning clearing collection '${colName}':`, e.message);
    }
  }

  console.log('[Wipe] Catalog wipe complete!');
  process.exit(0);
}

main().catch(err => {
  console.error('[Wipe] Fatal error:', err);
  process.exit(1);
});
