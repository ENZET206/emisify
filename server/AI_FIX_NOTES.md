# Emisify Backend – Perbaikan AI OpenAI

## File yang diubah
- `src/config/env.js`
  - Memuat `.env` dari direktori backend secara konsisten, tidak bergantung pada current working directory.
  - Menghapus whitespace di awal/akhir `AI_API_KEY`, `AI_MODEL`, dan `AI_BASE_URL`.
- `src/services/ai/ai.service.js`
  - Tidak lagi mengirim jawaban Demo secara diam-diam ketika provider live gagal.
  - Jika OpenAI gagal, SSE mengirim event `error` dengan kode `provider_failed` atau `stream_interrupted`.
  - Demo tetap digunakan jika provider live memang tidak dikonfigurasi.
- `src/services/ai/providers/live.providers.js`
  - Penanganan SSE diperkuat untuk LF/CRLF dan event terakhir.
  - Respons HTTP gagal dari OpenAI dibaca untuk menghasilkan diagnostik yang lebih jelas di log server.

## Cara memasang
1. Cadangkan folder backend yang sedang digunakan.
2. Ekstrak ZIP ini ke folder backend Emisify (jangan menimpa `.env` milik server).
3. Pastikan `.env` berada di folder `server`, sejajar dengan `package.json`.
4. Atur konfigurasi berikut dengan API Key BARU yang valid:

   ```env
   AI_PROVIDER=openai
   AI_MODEL=gpt-4o-mini
   AI_BASE_URL=https://api.openai.com/v1
   AI_API_KEY=ISI_DENGAN_API_KEY_BARU
   ```

5. Jangan mengirim atau mengunggah `.env`, API Key, maupun `node_modules`.
6. Jalankan dari folder backend:

   ```bash
   npm install
   npm start
   ```

7. Periksa `GET /api/ai/status` setelah server hidup. Dengan konfigurasi live yang terbaca, hasil status seharusnya menunjukkan `mode: "live"` dan `provider: "openai"`.
8. Login ke Emisify, lalu kirim pertanyaan melalui fitur Tanya AI. Jika provider gagal, backend sekarang mengirim error dan tidak menyamarkannya sebagai jawaban Demo.

## Batas verifikasi
Pengujian lokal yang dijalankan pada paket ini: 63 lulus, 0 gagal. Suite integrasi PostgreSQL dilewati karena membutuhkan database uji khusus. Koneksi OpenAI live belum dapat dibuktikan tanpa API Key baru yang valid dan pengujian pada lingkungan server Emisify.
