// Menghitung ulang riwayat lama yang masih memakai faktor berstatus DEMO. Jalankan `yarn seed` lebih dulu.
//   yarn db:recalculate            hanya menampilkan perubahan, database tidak disentuh
//   yarn db:recalculate --apply    menyimpan perubahan (cadangkan database terlebih dahulu)
const db = require('../src/config/db');
const { recalculateLegacy } = require('../src/services/calculation.service');

const apply = process.argv.includes('--apply');

recalculateLegacy({ apply })
  .then(({ found, changed, skipped }) => {
    console.log(`Catatan lama ditemukan: ${found}`);
    for (const c of changed) console.log(`  ${c.id}: ${c.oldKg} -> ${c.newKg} kg CO2e`);
    for (const s of skipped) console.log(`  DILEWATI ${s.id}: ${s.reason}`);
    console.log(apply ? `Tersimpan: ${changed.length}` : `Belum ada yang disimpan. Tambahkan --apply untuk menyimpan ${changed.length} perubahan.`);
  })
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => db.pool.end());
