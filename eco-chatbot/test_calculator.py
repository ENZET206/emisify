import pytest
import calculator as c


def test_hitung():
    assert c.hitung_emisi("motor_km", 20) == 1.156


def test_hitung_listrik():
    hasil = c.hitung_listrik(10, 5, hari=30, jumlah_unit=2)
    assert hasil["energi_kwh"] == 3
    assert hasil["emisi_kg_co2e"] == 2.61
    assert c.hitung_listrik(50, 1.5)["energi_kwh"] == pytest.approx(0.075)
    assert c.hitung_listrik(50, 0)["emisi_kg_co2e"] == 0


@pytest.mark.parametrize("args", [
    (-1, 5), (10, -1), (10, 25), (10, 5, 0), (10, 5, 1, 1.5), (float("nan"), 5),
])
def test_input_listrik_tidak_valid(args):
    with pytest.raises(ValueError):
        c.hitung_listrik(*args)


def test_tidak_dikenal():
    with pytest.raises(ValueError):
        c.hitung_emisi("pesawat", 1)


def test_ringkasan():
    c.catat("u1", "motor_km", 20)
    c.catat("u1", "listrik_kwh", 10)
    r = c.ringkasan("u1")
    assert r["kategori_terbesar"] == "listrik"
    assert r["total_kg_co2e"] == 9.856


def test_simulasi_pengurangan():
    r = c.simulasi_pengurangan("mobil_km", "kereta_km", 30, kali_per_minggu=5, faktor_lama_g_per_km=167)
    assert r["emisi_lama_kg"] == 5.01 and r["emisi_baru_kg"] == 1.05 and r["hemat_kg_co2e"] == 3.96
    assert r["hemat_per_tahun_kg_co2e"] == round(3.96 * 5 * 52, 1)


def test_simulasi_satuan_beda():
    with pytest.raises(ValueError):
        c.simulasi_pengurangan("mobil_km", "ayam_porsi", 1)


def test_simulasi_tidak_mencatat():
    c.simulasi_pengurangan("motor_km", "bus_km", 10)
    assert c.ringkasan("u_sim")["jumlah_catatan"] == 0


def test_ringkasan_aktivitas_teratas():
    c.catat("u_top", "daging_sapi_porsi", 1)
    c.catat("u_top", "motor_km", 10)
    top = c.ringkasan("u_top")["aktivitas_teratas"]
    assert top[0]["aktivitas"] == "daging_sapi_porsi" and top[0]["persen"] > 80


def test_peluang_penghematan_mobil_spesifik():
    c.catat_mobil("u_pel", 60, 167, "HONDA CIVIC 2018")
    c.catat("u_pel", "daging_sapi_porsi", 1)
    p = c.peluang_penghematan("u_pel")
    assert p[0]["dari"] == "mobil_km (HONDA CIVIC 2018)" and p[0]["ganti_ke"] == "kereta_km"
    assert p[0]["hemat_kg_co2e"] == round(10.02 - 2.1, 2)
    assert p[1]["ganti_ke"] == "ayam_porsi" and p[1]["hemat_kg_co2e"] == 5.5
