import os

import pytest

import calculator as c
import vehicle_model as vm

perlu_model = pytest.mark.skipif(not os.path.exists(vm.MODEL_PATH), reason="jalankan train_model.py dulu")


def test_kode_bbm():
    assert vm.kode_bbm("Pertamax") == "Z"
    assert vm.kode_bbm("solar") == "D"
    assert vm.kode_bbm("X") == "X"


def test_cari_mobil_ada():
    r = vm.cari_mobil("acura", "integra", 2000)
    assert r and r["tahun_data"] == [2000] and 150 < r["emisi_g_per_km"] < 250


def test_cari_mobil_tidak_ada():
    assert vm.cari_mobil("toyota", "avanza-tidak-ada") is None


@perlu_model
def test_prediksi_masuk_akal():
    kecil = vm.prediksi(ukuran_mesin=1.5, silinder=4)
    besar = vm.prediksi(ukuran_mesin=5.0, silinder=8)
    assert 100 < kecil < besar < 500


@perlu_model
def test_emisi_mobil_fallback_prediksi():
    r = vm.emisi_mobil(merek="TOYOTA", model="MODEL-FIKTIF", ukuran_mesin=1.5)
    assert r["metode"] == "prediksi"


def test_catat_mobil():
    rec = c.catat_mobil("u_mobil", 50, 180)
    assert rec["emisi_kg_co2e"] == 9.0
    assert c.ringkasan("u_mobil")["per_kategori"]["transportasi"] == 9.0


def test_cari_mobil_kata_berlebih():
    # "Q5 2.0 TFSI" tidak persis ada, tapi harus tetap ketemu varian Q5.
    r = vm.cari_mobil("audi", "Q5 2.0 TFSI")
    assert r and all("Q5" in v for v in r["contoh_varian"])


def test_merek_saja_tidak_bilang_tidak_ada():
    r = vm.emisi_mobil(merek="Audi")
    assert "ada di dataset" in r["error"] and r["ringkasan_merek"]["jumlah_model"] > 0


def test_jelajahi():
    assert "AUDI" in vm.jelajahi()["merek"]
    r = vm.jelajahi("audi", urutkan="teririt", batas=5)
    em = [m["emisi_g_per_km"] for m in r["model"]]
    assert em == sorted(em) and len(em) == 5


def test_alternatif_irit():
    r = vm.alternatif_irit("audi", "q5", 2020)
    assert r["alternatif"] and all(a["emisi_g_per_km"] < r["emisi_acuan_g_per_km"] for a in r["alternatif"])


def test_alternatif_mobil_tidak_ada():
    assert "error" in vm.alternatif_irit("wuling", "air")
