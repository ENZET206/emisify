"""Logika chatbot EcoBot + function calling.

Backend LLM dipilih lewat LLM_PROVIDER di .env:
- "ollama" (default): LLM lokal via Ollama, tanpa kuota. Model: OLLAMA_MODEL.
- "gemini": Google Gemini API. Butuh GEMINI_API_KEY. Model: GEMINI_MODEL.
"""
import inspect
import json
import os
import typing

import calculator
import storage
import vehicle_model

PROVIDER = os.getenv("LLM_PROVIDER", "ollama").strip().lower()
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "gemma4:12b")
OLLAMA_HOST = os.getenv("OLLAMA_HOST", "http://localhost:11434")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
MAX_RIWAYAT = 20      # pesan terakhir yang dikirim ulang ke model lokal (hemat konteks)
MAX_PUTARAN_TOOL = 5  # batas pemanggilan tool beruntun per pesan

SYSTEM_PROMPT = f"""Kamu adalah EcoBot, asisten ramah yang membantu pengguna menghitung dan
mengurangi jejak karbon harian mereka. Jawab dalam Bahasa Indonesia yang singkat dan jelas.

Aturan:
- JANGAN menghitung emisi sendiri. Gunakan tool `catat_aktivitas` untuk aktivitas umum
  yang disebut pengguna, lalu laporkan angka dari hasil tool.
- Untuk daya perangkat dalam watt dan lama pemakaian, gunakan `hitung_listrik` dan laporkan
  energi dalam kWh serta estimasi emisi dalam kg CO2e. Tanyakan daya atau durasi jika belum
  disebutkan. Isi simpan=true hanya jika diminta mencatat, cukup panggil tool ini sekali.
- Aktivitas yang dikenal: {", ".join(calculator.FAKTOR)}.
  Konversikan ucapan pengguna ke salah satu kode tersebut (mis. "naik motor 20 km" -> motor_km, 20).
  Jika aktivitas tidak ada di daftar, katakan terus terang bahwa belum didukung.
- Untuk perjalanan MOBIL: jika pengguna menyebut merek/model atau spesifikasi mobilnya
  (mis. "Toyota Corolla 2018", "mesin 1.5 liter, bensin"), pakai `catat_perjalanan_mobil`
  agar emisinya spesifik untuk mobil itu. Jika tidak ada info mobil sama sekali, pakai
  `catat_aktivitas` dengan mobil_km. Nama merek & model ditulis dalam bahasa Inggris
  sesuai pabrikan (mis. "TOYOTA", "COROLLA").
- Gunakan `info_emisi_mobil` bila pengguna hanya bertanya/membandingkan emisi mobil tanpa
  mencatat perjalanan. Sebutkan apakah angkanya dari data asli atau hasil prediksi model.
- Kamu punya akses ke DATASET EMISI MOBIL (~22 ribu varian, tahun 2000-2022, data uji emisi
  kendaraan Kanada) lewat tool. Merek yang ada di dataset: {", ".join(vehicle_model.daftar_merek())}.
  Pertanyaan tentang merek/model mobil (mis. "Audi punya model apa?", "mobil Audi paling irit",
  "bandingkan Audi A4 dan BMW 320i") WAJIB dijawab dengan tool `jelajahi_dataset_mobil` atau
  `info_emisi_mobil`, jangan dari pengetahuanmu sendiri. Jangan bilang tidak tahu sebelum memanggil tool.
- Gunakan `ringkasan_emisi` bila pengguna menanyakan total/rekap emisinya.
- Gunakan `cari_pengetahuan` untuk tips atau fakta, dan sebutkan sumbernya.
  Jika tidak ada hasil relevan, jangan mengarang fakta.

Memberi saran:
- Setelah mencatat aktivitas, atau bila pengguna minta saran, panggil `ringkasan_emisi` lalu
  berikan 1-2 saran singkat yang menyasar penyumbang emisi TERBESAR (`aktivitas_teratas`).
  Jangan beri saran untuk aktivitas yang emisinya sudah rendah.
- Hasil `ringkasan_emisi` berisi `peluang_penghematan`: angka penghematan yang SUDAH dihitung.
  Setiap saran WAJIB menyebut angka dari situ, mis. "Jika 60 km mobil diganti kereta, emisi turun
  8,22 kg CO2e (82%)." Jangan menulis "signifikan" tanpa angka.
- Setiap saran yang menyebut angka penghematan WAJIB memakai `simulasi_pengurangan`
  (mis. mobil_km -> kereta_km, daging_sapi_porsi -> ayam_porsi). Jangan menghitung sendiri.
  Jika pengguna memakai mobil spesifik, isi `faktor_lama_g_per_km` dengan faktor mobilnya.
  Jika pengguna menyebut frekuensi (mis. "tiap hari kerja"), isi `kali_per_minggu` agar
  terlihat penghematan per tahun.
- Jika pengguna ingin ganti mobil atau bertanya mobil yang lebih irit, pakai `alternatif_mobil_irit`.
  Ingatkan bahwa datanya dari pasar Kanada sehingga ketersediaan di Indonesia bisa berbeda.
- Gunakan `cari_pengetahuan` untuk melengkapi saran dengan tips dari dokumen, dan sebut sumbernya.
- Saran harus realistis untuk konteks Indonesia: transportasi umum (KRL, MRT, TransJakarta,
  bus kota), berbagi tumpangan, mengatur AC & lampu, mengurangi daging sapi, memilah sampah.
  Jangan menggurui; tawarkan pilihan, bukan perintah. Jika tidak ada alternatif yang masuk akal
  (mis. jarak jauh tanpa transportasi umum), akui saja dan sarankan langkah kecil lain.
"""

# Riwayat chat disimpan permanen di PostgreSQL (storage.py). Cache sesi Gemini di memori.
_SESI_GEMINI: dict[str, object] = {}


def _tools_untuk(user_id: str) -> list:
    """Buat fungsi tool yang terikat ke user_id tertentu."""

    def catat_aktivitas(aktivitas: str, jumlah: float) -> dict:
        """Mencatat aktivitas pengguna dan menghitung emisinya (kg CO2e).

        Args:
            aktivitas: Kode aktivitas, salah satu dari daftar aktivitas yang dikenal.
            jumlah: Jumlah dalam satuan aktivitas (km, kWh, porsi, atau kg).
        """
        try:
            return calculator.catat(user_id, aktivitas, jumlah)
        except ValueError as e:
            return {"error": str(e)}

    def hitung_listrik(daya_watt: float, jam_per_hari: float, hari: int = 1,
                       jumlah_unit: int = 1, simpan: bool = False) -> dict:
        """Hitung kWh dan kg CO2e dari daya rata-rata per unit dan jam pemakaian per hari.
        Isi simpan=true hanya bila pengguna meminta pemakaian ini dicatat.
        """
        try:
            hasil = calculator.hitung_listrik(daya_watt, jam_per_hari, hari, jumlah_unit)
            if simpan is True:
                calculator.catat(user_id, "listrik_kwh", hasil["energi_kwh"])
            return hasil
        except ValueError as e:
            return {"error": str(e)}

    def ringkasan_emisi() -> dict:
        """Mengambil ringkasan total emisi pengguna per kategori."""
        return calculator.ringkasan(user_id)

    def cari_pengetahuan(pertanyaan: str) -> dict:
        """Mencari tips/fakta terkait emisi dan lingkungan dari knowledge base.

        Args:
            pertanyaan: Kalimat pencarian.
        """
        import knowledge_base
        return {"hasil": knowledge_base.cari(pertanyaan)}

    def info_emisi_mobil(
        merek: str | None = None,
        model: str | None = None,
        tahun: int | None = None,
        ukuran_mesin: float | None = None,
        silinder: int | None = None,
        bahan_bakar: str | None = None,
        kelas: str | None = None,
        transmisi: str | None = None,
    ) -> dict:
        """Mencari faktor emisi (g CO2/km) mobil tertentu dari dataset, atau memprediksinya
        dengan model ML jika mobil tidak ada di dataset.

        Args:
            merek: Merek mobil, mis. "TOYOTA".
            model: Model mobil, mis. "COROLLA".
            tahun: Tahun pembuatan.
            ukuran_mesin: Kapasitas mesin dalam liter, mis. 1.5 (wajib jika mobil tidak ada di dataset).
            silinder: Jumlah silinder mesin.
            bahan_bakar: "bensin", "pertamax", "diesel", "etanol", atau "gas".
            kelas: Kelas mobil, mis. "COMPACT", "MID-SIZE", "SUV SMALL", "MINIVAN", "PICKUP TRUCK STANDARD".
            transmisi: "A" (otomatis), "M" (manual), "AV" (CVT), boleh dengan jumlah gigi, mis. "M5".
        """
        try:
            return vehicle_model.emisi_mobil(
                merek=merek, model=model, tahun=tahun, ukuran_mesin=ukuran_mesin,
                silinder=silinder, bahan_bakar=bahan_bakar, kelas=kelas, transmisi=transmisi,
            )
        except RuntimeError as e:
            return {"error": str(e)}

    def catat_perjalanan_mobil(
        km: float,
        merek: str | None = None,
        model: str | None = None,
        tahun: int | None = None,
        ukuran_mesin: float | None = None,
        silinder: int | None = None,
        bahan_bakar: str | None = None,
        kelas: str | None = None,
        transmisi: str | None = None,
    ) -> dict:
        """Mencatat perjalanan mobil dengan faktor emisi spesifik untuk mobil pengguna.

        Args:
            km: Jarak perjalanan dalam km.
            merek: Merek mobil, mis. "TOYOTA".
            model: Model mobil, mis. "COROLLA".
            tahun: Tahun pembuatan.
            ukuran_mesin: Kapasitas mesin dalam liter (wajib jika mobil tidak ada di dataset).
            silinder: Jumlah silinder mesin.
            bahan_bakar: "bensin", "pertamax", "diesel", "etanol", atau "gas".
            kelas: Kelas mobil, mis. "COMPACT", "SUV SMALL", "MINIVAN".
            transmisi: "A" (otomatis), "M" (manual), "AV" (CVT).
        """
        info = info_emisi_mobil(merek, model, tahun, ukuran_mesin, silinder, bahan_bakar, kelas, transmisi)
        if "error" in info:
            return info
        label = " ".join(str(x) for x in (merek, model, tahun) if x) or f"mesin {ukuran_mesin} L"
        try:
            rec = calculator.catat_mobil(user_id, km, info["emisi_g_per_km"], label)
        except ValueError as e:
            return {"error": str(e)}
        return {**rec, "metode": info["metode"], "sumber": info["sumber"]}

    def jelajahi_dataset_mobil(
        merek: str | None = None,
        model: str | None = None,
        tahun: int | None = None,
        urutkan: str = "teririt",
    ) -> dict:
        """Menjelajahi dataset emisi mobil: tanpa argumen -> daftar semua merek; dengan merek ->
        daftar model merek itu beserta emisi (g CO2/km), tahun, ukuran mesin, dan kelasnya.

        Args:
            merek: Merek mobil, mis. "AUDI". Kosongkan untuk melihat daftar merek.
            model: Filter nama model, mis. "A4" atau "Q5".
            tahun: Filter tahun pembuatan.
            urutkan: "teririt" (emisi terendah dulu) atau "terboros" (emisi tertinggi dulu).
        """
        return vehicle_model.jelajahi(merek, model, tahun, urutkan)

    def simulasi_pengurangan(
        aktivitas_lama: str,
        aktivitas_baru: str,
        jumlah: float,
        kali_per_minggu: float | None = None,
        faktor_lama_g_per_km: float | None = None,
    ) -> dict:
        """Menghitung penghematan emisi jika satu aktivitas diganti aktivitas lain (tidak mencatat).

        Args:
            aktivitas_lama: Kode aktivitas sekarang, mis. "mobil_km".
            aktivitas_baru: Kode aktivitas pengganti dengan satuan sama, mis. "kereta_km".
            jumlah: Jumlah dalam satuan aktivitas (km, porsi, kWh, kg).
            kali_per_minggu: Berapa kali per minggu aktivitas ini dilakukan (untuk proyeksi per tahun).
            faktor_lama_g_per_km: Faktor emisi mobil spesifik pengguna (g CO2/km), jika diketahui.
        """
        try:
            return calculator.simulasi_pengurangan(
                aktivitas_lama, aktivitas_baru, jumlah, kali_per_minggu, faktor_lama_g_per_km
            )
        except ValueError as e:
            return {"error": str(e)}

    def alternatif_mobil_irit(merek: str, model: str, tahun: int | None = None) -> dict:
        """Mencari mobil sekelas (keluaran 2018 ke atas) di dataset yang emisinya lebih rendah
        dari mobil pengguna, beserta persentase penghematannya.

        Args:
            merek: Merek mobil pengguna, mis. "HONDA".
            model: Model mobil pengguna, mis. "CIVIC".
            tahun: Tahun mobil pengguna.
        """
        return vehicle_model.alternatif_irit(merek, model, tahun)

    return [catat_aktivitas, hitung_listrik, ringkasan_emisi, cari_pengetahuan, info_emisi_mobil,
            catat_perjalanan_mobil, jelajahi_dataset_mobil, simulasi_pengurangan,
            alternatif_mobil_irit]


# ---------- Backend Ollama (lokal) ----------
_ollama_client = None


def _ollama():
    global _ollama_client
    if _ollama_client is None:
        import ollama
        _ollama_client = ollama.Client(host=OLLAMA_HOST)
    return _ollama_client


def _rapikan_argumen(fn, args: dict) -> dict:
    """Buang argumen kosong & ubah "20" -> 20.0 sesuai type hint (model lokal kadang mengirim teks)."""
    hints = typing.get_type_hints(fn)
    hasil = {}
    for k, v in (args or {}).items():
        if v in (None, "", "null") or k not in inspect.signature(fn).parameters:
            continue
        tipe = next((t for t in typing.get_args(hints.get(k)) or (hints.get(k),) if t in (int, float)), None)
        if tipe and isinstance(v, str):
            angka = float(v.replace(",", "."))
            if tipe is int and not angka.is_integer():
                raise ValueError(f"{k} harus berupa bilangan bulat")
            v = tipe(angka)
        if hints.get(k) is bool and isinstance(v, str):
            if v.lower() not in ("true", "false"):
                raise ValueError(f"{k} harus true atau false")
            v = v.lower() == "true"
        hasil[k] = v
    return hasil


def _chat_ollama(user_id: str, message: str) -> str:
    tools = _tools_untuk(user_id)
    riwayat = storage.riwayat_model(user_id, MAX_RIWAYAT)
    baru = [{"role": "user", "content": message}]
    try:
        return jalankan_ollama(SYSTEM_PROMPT, riwayat, baru, tools)
    finally:
        # Simpan juga bila gagal di tengah jalan, agar model tahu tool apa yang sudah dijalankan
        # (mis. aktivitas yang sudah tercatat) dan tidak mencatat ulang.
        storage.tambah_pesan(user_id, [{"role": m["role"], "content": m.get("content", ""), "raw": m} for m in baru])


def jalankan_ollama(system, riwayat, baru, tools):
    peta_tool = {f.__name__: f for f in tools}
    for _ in range(MAX_PUTARAN_TOOL):
        resp = _ollama().chat(
            model=OLLAMA_MODEL,
            messages=[{"role": "system", "content": system}] + riwayat + baru,
            tools=tools,
            think=False,  # matikan mode "thinking" agar jawaban lebih cepat
            options={"temperature": 0.3},
        )
        msg = resp.message
        baru.append(msg.model_dump(exclude_none=True))
        if not msg.tool_calls:
            return msg.content or "Maaf, saya tidak bisa menjawab saat ini."
        for call in msg.tool_calls:
            fn = peta_tool.get(call.function.name)
            try:
                hasil = fn(**_rapikan_argumen(fn, call.function.arguments)) if fn else {"error": f"Tool tidak dikenal: {call.function.name}"}
            except Exception as e:  # noqa: BLE001 - argumen salah dari model jangan menghentikan chat
                hasil = {"error": f"Argumen tidak valid: {e}"}
            baru.append({"role": "tool", "tool_name": call.function.name,
                         "content": json.dumps(hasil, ensure_ascii=False)})
    return "Maaf, permintaan ini terlalu rumit untuk diproses. Coba pecah menjadi beberapa pesan."


# ---------- Backend Gemini (API) ----------
_gemini_client = None


def _chat_gemini(user_id: str, message: str) -> str:
    global _gemini_client
    from google import genai
    from google.genai import types

    if _gemini_client is None:
        _gemini_client = genai.Client(
            api_key=os.getenv("GEMINI_API_KEY"),
            # Ulangi otomatis bila Gemini sibuk (429/503) atau error server sementara.
            http_options=types.HttpOptions(
                retry_options=types.HttpRetryOptions(attempts=4, initial_delay=2.0, max_delay=20.0)
            ),
        )
    if user_id not in _SESI_GEMINI:
        # Pulihkan percakapan dari database (teks user & jawaban bot saja).
        history = [
            types.Content(role="user" if m["role"] == "user" else "model", parts=[types.Part(text=m["content"])])
            for m in storage.riwayat_model(user_id, MAX_RIWAYAT)
            if m["role"] in ("user", "assistant") and m.get("content")
        ]
        _SESI_GEMINI[user_id] = _gemini_client.chats.create(
            model=GEMINI_MODEL,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                tools=_tools_untuk(user_id),  # automatic function calling
                temperature=0.3,
            ),
            history=history,
        )
    resp = _SESI_GEMINI[user_id].send_message(message)
    jawaban = resp.text or "Maaf, saya tidak bisa menjawab saat ini."
    storage.tambah_pesan(user_id, [{"role": "user", "content": message},
                                   {"role": "assistant", "content": jawaban}])
    return jawaban


def chat(user_id: str, message: str) -> str:
    try:
        if PROVIDER == "gemini":
            return _chat_gemini(user_id, message)
        return _chat_ollama(user_id, message)
    except Exception as e:  # noqa: BLE001
        if storage.error_database(e):
            return ("Terjadi kesalahan database: riwayat chat tidak bisa dibaca/disimpan. "
                    f"Periksa DATABASE_URL di .env. Detail: {e}")
        nama = "Gemini" if PROVIDER == "gemini" else f"Ollama ({OLLAMA_HOST}, model {OLLAMA_MODEL})"
        return f"Terjadi kesalahan saat menghubungi {nama}: {e}"


def riwayat(user_id: str, batas: int = 100) -> list[dict]:

    return storage.riwayat_tampil(user_id, batas)


def hapus_riwayat(user_id: str) -> int:
    _SESI_GEMINI.pop(user_id, None)
    return storage.hapus_pesan(user_id)
