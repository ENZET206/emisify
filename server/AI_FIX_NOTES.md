# Emisify Backend: Konfigurasi AI (Google Gemini)

Catatan lama tentang OpenAI dan mode demo sudah tidak berlaku. Mode demo sudah dihapus.

## Konfigurasi `server/.env`

```env
AI_PROVIDER=gemini
AI_MODEL=gemini-3.5-flash-lite
AI_API_KEY=ISI_KUNCI_ANDA
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
```

Jalankan `yarn check:ai` untuk memastikan kunci dan model bekerja.

## Perilaku

* `GET /api/ai/status`: `mode` bernilai `live` hanya jika provider baru saja menjawab pemeriksaan, selain itu `unavailable` disertai `reason`.
* `POST /api/ai/chat` (SSE): jika gagal, event `error` berisi `message`, `code`, dan `detail`. Tidak ada jawaban pengganti dan jawaban yang tidak utuh tidak disimpan.
* `POST /api/ai/recommendations` dengan body `{ "lang": "id" }`: rekomendasi dari Gemini berdasarkan perhitungan 30 hari terakhir.
* Data yang dikirim ke provider: ringkasan dan 5 aktivitas terbesar pengguna. Nama dan email akun tidak dikirim.
