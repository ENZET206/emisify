# EcoBot Chatbot

## Integrasi website Emisify

Jalankan Express dengan `AI_PROVIDER=ecobot` di `server/.env`. Siapkan dependensi Python dari folder ini dengan `venv/Scripts/python.exe -m pip install -r requirement.txt` (Windows) atau `venv/bin/python -m pip install -r requirement.txt` (Linux). Express mencari interpreter di venv tersebut. Isi `ECOBOT_PYTHON` dengan path absolut jika memakai interpreter lain. Pilih model lewat `eco-chatbot/.env` dan jalankan Ollama atau isi kredensial Gemini sesuai provider.

Website menggunakan sesi login dan endpoint streaming Express yang sudah ada. Express menjalankan worker Python per percakapan dan mengirim riwayat sesuai akun serta rekomendasi. Worker meminta Express menghitung pratinjau atau menyimpan aktivitas memakai faktor aktif di PostgreSQL Emisify. Gunakan konfigurasi database dan langkah db:init serta seed dari README utama. Riwayat memakai tabel AiMessage dan aktivitas tersimpan di Calculation. Mode website tidak membutuhkan server FastAPI, DATABASE_URL kedua, atau migrasi tabel. Data aplikasi standalone yang sudah ada tetap terpisah.

Untuk menjalankan tes integrasi website, isi `INTEGRATION_DATABASE_URL` dengan database uji Emisify yang sudah diinisialisasi dan di-seed, aktifkan `TEST_ECOBOT=1`, lalu jalankan `npm test` di folder server. Tes memakai worker Python sebenarnya dan respons model lokal yang disimulasikan.

## Jalankan API standalone
```bash
python -m venv venv && source venv/bin/activate
pip install -r requirement.txt
cp .env.example .env        # pilih LLM_PROVIDER & isi DATABASE_URL
ollama pull gemma4:12b      # jika memakai Ollama
python ingest.py            # isi knowledge base dari docs/ (.txt, .md, .pdf, .docx; subfolder ikut)
python train_model.py       # latih model emisi mobil dari data/vehicle.csv -> models/
uvicorn main:app --reload
```

Setiap IP mendapat kuota 300 permintaan per menit, termasuk maksimal 12 pesan ke
`POST /chat`. Atur kuota lewat `ECOBOT_API_PER_MINUTE` dan `ECOBOT_CHAT_PER_MINUTE`
di `.env`, lalu mulai ulang API. Saat kuota habis, API mengembalikan HTTP 429 dengan
header `Retry-After` berisi waktu tunggu dalam detik. Pemeriksaan `GET /health` dan
permintaan `OPTIONS` bebas kuota.

Kuota disimpan di memori masing-masing worker Uvicorn dan direset saat proses dimulai
ulang. Di belakang reverse proxy, atur `--forwarded-allow-ips` ke alamat proxy tepercaya
agar Uvicorn meneruskan IP klien yang benar ke aplikasi.

## Tes
```bash
pytest
curl -X POST localhost:8000/chat -H "Content-Type: application/json" \
  -d '{"user_id":"u1","message":"Saya naik motor 20 km hari ini, berapa emisinya?"}'
```

## Database (Supabase)
Riwayat chat & catatan emisi disimpan di PostgreSQL milik Supabase; tabel `pesan` & `aktivitas`
dibuat otomatis (dengan RLS aktif) saat server pertama jalan.
1. Buat proyek di supabase.com.
2. Klik **Connect** > **Transaction pooler**, salin connection string, ganti `[YOUR-PASSWORD]`.
3. Isi di `.env`: `DATABASE_URL=postgresql://postgres.xxxx:password@aws-0-xx.pooler.supabase.com:6543/postgres`

PostgreSQL biasa (lokal/VPS) juga tetap bisa dipakai, cukup ganti `DATABASE_URL`.
API riwayat: `GET /history/{user_id}`, `DELETE /history/{user_id}` (catatan emisi tidak ikut terhapus).

## API untuk website
Server ini hanya menyediakan API; tampilan chat dibuat di website Anda. Dokumentasi interaktif: `/docs`.

| Method | Endpoint | Body / hasil |
|---|---|---|
| POST | `/chat` | `{"user_id": "...", "message": "..."}` → `{"reply": "..."}` (teks Markdown) |
| GET | `/history/{user_id}?limit=100` | `{"messages": [{"role": "user"\|"assistant", "content", "waktu"}]}` |
| DELETE | `/history/{user_id}` | hapus riwayat chat → `{"deleted": n}` (catatan emisi tetap) |
| GET | `/health` | `{"status": "ok"}` |

```js
const res = await fetch("https://ALAMAT-SERVER/chat", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ user_id: idPengguna, message: teks }),
});
const { reply } = await res.json();
```
- `user_id`: pakai ID pengguna yang login di website Anda agar riwayat & catatan emisinya konsisten.
- Jawaban bisa lama (model lokal ±1–2 menit): tampilkan indikator "sedang mengetik" & jangan pasang timeout pendek.
- Jawaban berformat Markdown (`**tebal**`, daftar): render dengan library Markdown yang meng-escape HTML.
- Batasi domain yang boleh memanggil API lewat `ALLOWED_ORIGINS=https://websiteanda.com` di `.env`.

## Backend LLM
- **Ollama (default)**: jalan di komputer sendiri, tanpa kuota & gratis. Model harus mendukung
  tool calling (cek `ollama show <model>` -> Capabilities: tools). Atur `OLLAMA_MODEL` di `.env`.
- **Gemini**: set `LLM_PROVIDER=gemini` dan `GEMINI_API_KEY`. Tier gratis dibatasi kuota harian.

## Emisi mobil spesifik
`data/vehicle.csv` berisi emisi (g CO2/km) ~22 ribu varian mobil tahun 2000–2022.
Saat pengguna menyebut mobilnya, `vehicle_model.py` mencari merek/model di dataset;
jika tidak ada, model ML (`train_model.py`) memprediksi dari ukuran mesin, silinder,
bahan bakar, kelas, transmisi, dan tahun.

## Yang harus diganti
- Faktor emisi di `calculator.py` (pakai data resmi KLHK/PLN/IPCC).
- Dokumen di `docs/` (pakai sumber terpercaya).
