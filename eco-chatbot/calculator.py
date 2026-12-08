"""Kalkulator emisi. Dipisah dari LLM agar angka akurat & bisa diuji."""
import json
from math import isfinite
from pathlib import Path

import storage

_DEFAULTS = json.loads((Path(__file__).resolve().parents[1] / "server/database/data/factor-defaults.json").read_text())

# kg CO2e per satuan. PLACEHOLDER: ganti dengan faktor resmi (KLHK, PLN, IPCC, GHG Protocol).
FAKTOR = {
    "listrik_kwh": {"faktor": _DEFAULTS["grid"], "satuan": "kWh", "kategori": "listrik"},
    "motor_km": {"faktor": round(_DEFAULTS["gasolineKgPerL"] / _DEFAULTS["motorKmPerL"], 4), "satuan": "km", "kategori": "transportasi"},
    "mobil_km": {"faktor": round(_DEFAULTS["gasolineKgPerL"] / _DEFAULTS["carKmPerL"], 4), "satuan": "km", "kategori": "transportasi"},
    "bus_km": {"faktor": _DEFAULTS["bus"], "satuan": "km", "kategori": "transportasi"},
    "kereta_km": {"faktor": _DEFAULTS["train"], "satuan": "km", "kategori": "transportasi"},
    "nasi_porsi": {"faktor": 0.5, "satuan": "porsi", "kategori": "makanan"},
    "daging_sapi_porsi": {"faktor": 7.0, "satuan": "porsi", "kategori": "makanan"},
    "ayam_porsi": {"faktor": 1.5, "satuan": "porsi", "kategori": "makanan"},
    "lpg_kg": {"faktor": 3.0, "satuan": "kg", "kategori": "energi_rumah"},
}

# Catatan emisi per pengguna disimpan permanen di PostgreSQL (lihat storage.py).


def hitung_emisi(aktivitas: str, jumlah: float) -> float:
    if aktivitas not in FAKTOR:
        raise ValueError(f"Aktivitas tidak dikenal: {aktivitas}")
    if jumlah < 0:
        raise ValueError("Jumlah tidak boleh negatif")
    return round(FAKTOR[aktivitas]["faktor"] * jumlah, 3)


def hitung_listrik(daya_watt: float, jam_per_hari: float, hari: int = 1, jumlah_unit: int = 1) -> dict:
    """Estimasi energi dan emisi selama periode pemakaian perangkat sejenis."""
    if not isfinite(daya_watt) or daya_watt < 0:
        raise ValueError("Daya harus berupa angka hingga minimal 0 watt")
    if not 0 <= jam_per_hari <= 24:
        raise ValueError("Lama pemakaian harus antara 0 dan 24 jam per hari")
    for nama, nilai in (("Jumlah hari", hari), ("Jumlah unit", jumlah_unit)):
        if not isfinite(nilai) or nilai < 1 or nilai != int(nilai):
            raise ValueError(f"{nama} harus berupa bilangan bulat positif")
    kwh = daya_watt / 1000 * jam_per_hari * hari * jumlah_unit
    if not isfinite(kwh):
        raise ValueError("Pemakaian listrik terlalu besar")
    return {
        "energi_kwh": kwh,
        "faktor_kg_co2e_per_kwh": FAKTOR["listrik_kwh"]["faktor"],
        "emisi_kg_co2e": hitung_emisi("listrik_kwh", kwh),
    }


def catat(user_id: str, aktivitas: str, jumlah: float) -> dict:
    emisi = hitung_emisi(aktivitas, jumlah)
    rec = {
        "aktivitas": aktivitas,
        "jumlah": jumlah,
        "kategori": FAKTOR[aktivitas]["kategori"],
        "emisi_kg_co2e": emisi,
    }
    storage.tambah_aktivitas(user_id, rec)
    return rec


def catat_mobil(user_id: str, km: float, emisi_g_per_km: float, keterangan: str = "mobil") -> dict:
    """Catat perjalanan mobil dengan faktor emisi spesifik kendaraan (g CO2/km)."""
    if km < 0 or emisi_g_per_km < 0:
        raise ValueError("Jarak dan faktor emisi tidak boleh negatif")
    rec = {
        "aktivitas": f"mobil_km ({keterangan})",
        "jumlah": km,
        "kategori": "transportasi",
        "faktor_g_per_km": emisi_g_per_km,
        "emisi_kg_co2e": round(emisi_g_per_km * km / 1000, 2),
    }
    storage.tambah_aktivitas(user_id, rec)
    return rec


def simulasi_pengurangan(
    aktivitas_lama: str,
    aktivitas_baru: str,
    jumlah: float,
    kali_per_minggu: float | None = None,
    faktor_lama_g_per_km: float | None = None,
) -> dict:
    """Hitung penghematan emisi jika aktivitas_lama diganti aktivitas_baru (tanpa mencatat).

    faktor_lama_g_per_km: pakai faktor mobil spesifik pengguna (g CO2/km) sebagai pengganti
    faktor rata-rata aktivitas_lama, mis. hasil dari dataset kendaraan.
    """
    for a in (aktivitas_lama, aktivitas_baru):
        if a not in FAKTOR:
            raise ValueError(f"Aktivitas tidak dikenal: {a}")
    if FAKTOR[aktivitas_lama]["satuan"] != FAKTOR[aktivitas_baru]["satuan"]:
        raise ValueError(
            f"Satuan berbeda ({FAKTOR[aktivitas_lama]['satuan']} vs {FAKTOR[aktivitas_baru]['satuan']}), "
            "tidak bisa dibandingkan langsung"
        )
    if faktor_lama_g_per_km is not None:
        if FAKTOR[aktivitas_lama]["satuan"] != "km" or faktor_lama_g_per_km < 0:
            raise ValueError("faktor_lama_g_per_km hanya untuk aktivitas per km dan tidak boleh negatif")
        lama = round(faktor_lama_g_per_km * jumlah / 1000, 2)
    else:
        lama = hitung_emisi(aktivitas_lama, jumlah)
    baru = hitung_emisi(aktivitas_baru, jumlah)
    hemat = round(lama - baru, 2)
    hasil = {
        "aktivitas_lama": aktivitas_lama,
        "aktivitas_baru": aktivitas_baru,
        "jumlah": jumlah,
        "satuan": FAKTOR[aktivitas_lama]["satuan"],
        "emisi_lama_kg": lama,
        "emisi_baru_kg": baru,
        "hemat_kg_co2e": hemat,
        "hemat_persen": round(hemat / lama * 100, 1) if lama else 0.0,
    }
    if kali_per_minggu:
        hasil["hemat_per_tahun_kg_co2e"] = round(hemat * kali_per_minggu * 52, 1)
    return hasil


# Alternatif rendah emisi untuk tiap aktivitas (satuan harus sama). Dipakai untuk saran otomatis.
PENGGANTI = {
    "mobil_km": ["kereta_km", "bus_km", "motor_km"],
    "motor_km": ["kereta_km", "bus_km"],
    "bus_km": ["kereta_km"],
    "daging_sapi_porsi": ["ayam_porsi"],
}


def peluang_penghematan(user_id: str, batas: int = 3) -> list[dict]:
    """Hitung penghematan terbesar yang mungkin dari riwayat pengguna (untuk bahan saran).

    Perjalanan mobil spesifik memakai faktor mobil pengguna, bukan rata-rata.
    """
    # Kelompokkan per aktivitas: total jumlah & faktor spesifik (jika mobil).
    grup: dict[str, dict] = {}
    for r in storage.daftar_aktivitas(user_id):
        g = grup.setdefault(r["aktivitas"], {"kode": r["aktivitas"].split(" ")[0], "jumlah": 0.0, "emisi": 0.0})
        g["jumlah"] += r["jumlah"]
        g["emisi"] += r["emisi_kg_co2e"]
    hasil = []
    for nama, g in grup.items():
        for baru in PENGGANTI.get(g["kode"], []):
            faktor = round(g["emisi"] / g["jumlah"] * 1000, 1) if g["kode"] == "mobil_km" and g["jumlah"] else None
            sim = simulasi_pengurangan(g["kode"], baru, round(g["jumlah"], 2), faktor_lama_g_per_km=faktor)
            if sim["hemat_kg_co2e"] > 0:
                hasil.append({"dari": nama, "ganti_ke": baru, "jumlah": sim["jumlah"], "satuan": sim["satuan"],
                              "hemat_kg_co2e": sim["hemat_kg_co2e"], "hemat_persen": sim["hemat_persen"]})
                break  # cukup alternatif terbaik per aktivitas (urutan PENGGANTI = paling hemat dulu)
    hasil.sort(key=lambda x: x["hemat_kg_co2e"], reverse=True)
    return hasil[:batas]


def ringkasan(user_id: str) -> dict:
    data = storage.daftar_aktivitas(user_id)
    per_kategori: dict[str, float] = {}
    per_aktivitas: dict[str, float] = {}
    for r in data:
        per_kategori[r["kategori"]] = per_kategori.get(r["kategori"], 0) + r["emisi_kg_co2e"]
        per_aktivitas[r["aktivitas"]] = per_aktivitas.get(r["aktivitas"], 0) + r["emisi_kg_co2e"]
    per_kategori = {k: round(v, 3) for k, v in per_kategori.items()}
    terbesar = max(per_kategori, key=per_kategori.get) if per_kategori else None
    total = round(sum(per_kategori.values()), 3)
    teratas = sorted(per_aktivitas.items(), key=lambda kv: kv[1], reverse=True)[:3]
    return {
        "total_kg_co2e": total,
        "per_kategori": per_kategori,
        "kategori_terbesar": terbesar,
        # Bahan untuk saran: aktivitas penyumbang emisi terbesar beserta porsinya.
        "aktivitas_teratas": [
            {"aktivitas": a, "emisi_kg_co2e": round(e, 2), "persen": round(e / total * 100, 1) if total else 0.0}
            for a, e in teratas
        ],
        # Angka penghematan siap pakai untuk saran (sudah dihitung, LLM tinggal menyampaikan).
        "peluang_penghematan": peluang_penghematan(user_id),
        "jumlah_catatan": len(data),
    }
