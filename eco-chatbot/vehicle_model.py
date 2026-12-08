"""Model emisi mobil dari dataset data/vehicle.csv (g CO2/km).

Dua cara mendapatkan faktor emisi mobil tertentu:
1. Lookup: jika merek & model ada di dataset, pakai data aslinya.
2. Prediksi: jika tidak ada, model ML memprediksi dari spesifikasi (ukuran mesin, silinder, dst).
"""
import csv
import os
import re
import statistics

import joblib

DATA_PATH = os.getenv("VEHICLE_DATA", "data/vehicle.csv")
MODEL_PATH = os.getenv("VEHICLE_MODEL", "models/emisi_mobil.joblib")

# Kode bahan bakar di dataset.
BAHAN_BAKAR = {
    "X": "bensin reguler",
    "Z": "bensin premium",
    "D": "diesel",
    "E": "etanol (E85)",
    "N": "gas alam",
}
_ALIAS_BBM = {
    "bensin": "X", "pertalite": "X", "reguler": "X", "regular": "X", "gasoline": "X",
    "pertamax": "Z", "premium": "Z", "pertamax turbo": "Z",
    "diesel": "D", "solar": "D", "dexlite": "D", "pertamina dex": "D",
    "etanol": "E", "e85": "E", "ethanol": "E",
    "gas": "N", "cng": "N", "gas alam": "N",
}


def _norm_kelas(k: str) -> str:
    """'SUV: SMALL' / 'SUV - SMALL' -> 'SUV SMALL'."""
    return re.sub(r"\s*[:\-]\s*", " ", k.strip().upper())


def _transmisi(t: str) -> tuple[str, int]:
    """'AS6' -> ('AS', 6); 'AV' -> ('AV', 0)."""
    m = re.match(r"([A-Z]+)(\d*)", t.strip().upper())
    return (m.group(1), int(m.group(2) or 0)) if m else ("A", 0)


def kode_bbm(bbm: str | None) -> str | None:
    if not bbm:
        return None
    b = bbm.strip()
    if b.upper() in BAHAN_BAKAR:
        return b.upper()
    return _ALIAS_BBM.get(b.lower())


def fitur(
    ukuran_mesin: float,
    silinder: int | None = None,
    bahan_bakar: str | None = None,
    kelas: str | None = None,
    transmisi: str | None = None,
    tahun: int | None = None,
    merek: str | None = None,
) -> dict:
    """Ubah spesifikasi mobil jadi dict fitur. Kolom yang tidak diketahui diisi tebakan wajar."""
    jenis, gigi = _transmisi(transmisi) if transmisi else ("A", 6)
    f = {
        "tahun": float(tahun or 2015),
        "ukuran_mesin": float(ukuran_mesin),
        # Tebakan silinder dari kapasitas mesin bila tidak diketahui.
        "silinder": float(silinder or (3 if ukuran_mesin < 1.3 else 4 if ukuran_mesin < 2.6 else 6 if ukuran_mesin < 4.0 else 8)),
        "gigi": float(gigi),
        "bbm=" + (kode_bbm(bahan_bakar) or "X"): 1.0,
        "transmisi=" + jenis: 1.0,
    }
    if kelas:
        f["kelas=" + _norm_kelas(kelas)] = 1.0
    if merek:
        f["merek=" + merek.strip().upper()] = 1.0
    return f


def muat_data(path: str = DATA_PATH) -> list[dict]:
    with open(path, encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def baris_ke_fitur(r: dict) -> dict:
    return fitur(
        ukuran_mesin=float(r["ENGINE SIZE"]),
        silinder=int(r["CYLINDERS"]),
        bahan_bakar=r["FUEL"],
        kelas=r["VEHICLE CLASS"],
        transmisi=r["TRANSMISSION"],
        tahun=int(r["YEAR"]),
        merek=r["MAKE"],
    )


# ---------- Inference ----------
_model = None
_data = None


def _get_model():
    global _model
    if _model is None:
        if not os.path.exists(MODEL_PATH):
            raise RuntimeError(f"Model belum dilatih. Jalankan: python train_model.py (file {MODEL_PATH} tidak ada)")
        _model = joblib.load(MODEL_PATH)
    return _model


def _get_data():
    global _data
    if _data is None:
        _data = muat_data()
    return _data


def prediksi(**spesifikasi) -> float:
    """Prediksi emisi (g CO2/km) dari spesifikasi. Lihat argumen `fitur()`."""
    return round(float(_get_model().predict([fitur(**spesifikasi)])[0]), 1)


def daftar_merek() -> list[str]:
    return sorted({r["MAKE"] for r in _get_data()})


def _token(teks: str) -> list[str]:
    return re.findall(r"[A-Z0-9.]+", teks.upper())


def _cocok_model(query: str, nama_model: str) -> bool:
    """Semua kata di query harus ada di nama model ("q5 tfsi" cocok dengan "Q5 2.0 TFSI quattro")."""
    tok = set(_token(nama_model))
    return all(t in tok for t in _token(query))


def _baris_merek(merek: str) -> list[dict]:
    mk = merek.strip().upper()
    return [r for r in _get_data() if r["MAKE"] == mk]


def cari_mobil(merek: str, model: str, tahun: int | None = None) -> dict | None:
    """Cari mobil di dataset. Mengembalikan median emisi dari varian yang cocok, atau None.

    Jika semua kata model tidak cocok, kata terakhir dibuang satu per satu
    ("Q5 2.0 TFSI Premium" -> "Q5 2.0 TFSI" -> ... -> "Q5").
    """
    baris = _baris_merek(merek)
    kata = _token(model)
    cocok = []
    while kata and not cocok:
        q = " ".join(kata)
        cocok = [r for r in baris if _cocok_model(q, r["MODEL"])]
        kata = kata[:-1]
    if not cocok:
        return None
    if tahun:
        th_terdekat = min({int(r["YEAR"]) for r in cocok}, key=lambda t: abs(t - tahun))
        cocok = [r for r in cocok if int(r["YEAR"]) == th_terdekat]
    em = [float(r["EMISSIONS"]) for r in cocok]
    return {
        "emisi_g_per_km": round(statistics.median(em), 1),
        "rentang_g_per_km": [min(em), max(em)],
        "jumlah_varian": len(cocok),
        "tahun_data": sorted({int(r["YEAR"]) for r in cocok}),
        "contoh_varian": sorted({r["MODEL"].upper() for r in cocok})[:5],
        "kelas": sorted({_norm_kelas(r["VEHICLE CLASS"]) for r in cocok}),
    }


def jelajahi(merek: str | None = None, model: str | None = None, tahun: int | None = None,
             urutkan: str = "teririt", batas: int = 15) -> dict:
    """Jelajahi dataset: daftar merek, atau daftar model sebuah merek beserta emisinya."""
    if not merek:
        return {"jumlah_baris": len(_get_data()), "tahun": "2000-2022", "merek": daftar_merek()}
    baris = _baris_merek(merek)
    if not baris:
        return {"error": f"Merek {merek} tidak ada di dataset.", "merek_tersedia": daftar_merek()}
    if model:
        baris = [r for r in baris if _cocok_model(model, r["MODEL"])] or baris
    if tahun:
        baris = [r for r in baris if int(r["YEAR"]) == tahun] or baris
    per_model: dict[str, list[dict]] = {}
    for r in baris:
        per_model.setdefault(r["MODEL"].upper(), []).append(r)
    ringkas = [
        {
            "model": m,
            "emisi_g_per_km": round(statistics.median(float(r["EMISSIONS"]) for r in rs), 1),
            "tahun": f"{min(int(r['YEAR']) for r in rs)}-{max(int(r['YEAR']) for r in rs)}",
            "mesin_liter": sorted({float(r["ENGINE SIZE"]) for r in rs}),
            "kelas": sorted({_norm_kelas(r["VEHICLE CLASS"]) for r in rs}),
        }
        for m, rs in per_model.items()
    ]
    ringkas.sort(key=lambda x: x["emisi_g_per_km"], reverse=(urutkan == "terboros"))
    em = [float(r["EMISSIONS"]) for r in baris]
    return {
        "merek": merek.strip().upper(),
        "jumlah_baris": len(baris),
        "jumlah_model": len(ringkas),
        "emisi_median_g_per_km": round(statistics.median(em), 1),
        "rentang_g_per_km": [min(em), max(em)],
        "urutan": urutkan,
        "model": ringkas[:batas],
    }


def emisi_mobil(
    merek: str | None = None,
    model: str | None = None,
    tahun: int | None = None,
    ukuran_mesin: float | None = None,
    silinder: int | None = None,
    bahan_bakar: str | None = None,
    kelas: str | None = None,
    transmisi: str | None = None,
) -> dict:
    """Tentukan faktor emisi mobil: lookup dataset dulu, lalu prediksi model ML."""
    if merek and model:
        hasil = cari_mobil(merek, model, tahun)
        if hasil:
            return {**hasil, "metode": "data", "sumber": "dataset vehicle.csv"}
    if ukuran_mesin:
        g = prediksi(
            ukuran_mesin=ukuran_mesin, silinder=silinder, bahan_bakar=bahan_bakar,
            kelas=kelas, transmisi=transmisi, tahun=tahun, merek=merek,
        )
        return {"emisi_g_per_km": g, "metode": "prediksi", "sumber": "model ML dari dataset vehicle.csv"}
    if merek and _baris_merek(merek):
        ringkas = jelajahi(merek, tahun=tahun, batas=10)
        pesan = (f"Model '{model}' tidak ditemukan untuk merek {merek.upper()}." if model
                 else f"Merek {merek.upper()} ada di dataset, tapi model belum disebut.")
        return {"error": pesan + " Tanyakan model mobilnya ke pengguna, atau ukuran mesin untuk prediksi.",
                "ringkasan_merek": ringkas}
    if merek:
        return {"error": f"Merek {merek.upper()} tidak ada di dataset. Butuh ukuran mesin (liter) untuk memprediksi.",
                "merek_tersedia": daftar_merek()}
    return {"error": "Butuh merek & model mobil, atau minimal ukuran mesin (liter) untuk memprediksi."}


def alternatif_irit(merek: str, model: str, tahun: int | None = None, batas: int = 5,
                    tahun_min: int | None = None) -> dict:
    """Cari mobil di dataset yang sekelas dengan mobil pengguna tapi emisinya lebih rendah.

    Hanya mempertimbangkan model keluaran beberapa tahun terakhir (default: >= 2018) agar
    sarannya realistis untuk dibeli.
    """
    acuan = cari_mobil(merek, model, tahun)
    if not acuan:
        return {"error": f"Mobil {merek} {model} tidak ada di dataset, jadi kelasnya tidak diketahui."}
    # Bandingkan per kelompok kelas utama ("SUV SMALL" & "SUV STANDARD" -> "SUV"),
    # karena penamaan kelas di dataset berubah antar tahun.
    kelas = {k.split(" ")[0] for k in acuan["kelas"]}
    batas_tahun = tahun_min or 2018
    kandidat: dict[str, list[float]] = {}
    for r in _get_data():
        if int(r["YEAR"]) < batas_tahun:
            continue
        if _norm_kelas(r["VEHICLE CLASS"]).split(" ")[0] not in kelas:
            continue
        kandidat.setdefault(f"{r['MAKE']} {r['MODEL'].upper()}", []).append(float(r["EMISSIONS"]))
    acuan_g = acuan["emisi_g_per_km"]
    hasil = [
        {"mobil": m, "emisi_g_per_km": round(statistics.median(e), 1),
         "hemat_persen": round((acuan_g - statistics.median(e)) / acuan_g * 100, 1)}
        for m, e in kandidat.items() if statistics.median(e) < acuan_g
    ]
    hasil.sort(key=lambda x: x["emisi_g_per_km"])
    return {
        "mobil_acuan": f"{merek.upper()} {model.upper()}",
        "emisi_acuan_g_per_km": acuan_g,
        "kelas": sorted(kelas),
        "tahun_minimal": batas_tahun,
        "alternatif": hasil[:batas],
        "catatan": "Data uji emisi kendaraan Kanada; ketersediaan model di Indonesia bisa berbeda.",
    }
