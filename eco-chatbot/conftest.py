"""Tes unit memakai penyimpanan palsu di memori, jadi tidak butuh PostgreSQL.

Tes yang menguji PostgreSQL sungguhan ada di test_storage.py (aktif jika TEST_DATABASE_URL diatur).
"""
import pytest

import storage


class PenyimpananMemori:
    def __init__(self):
        self.aktivitas: dict[str, list[dict]] = {}
        self.pesan: dict[str, list[dict]] = {}

    def tambah_aktivitas(self, user_id, rec):
        self.aktivitas.setdefault(user_id, []).append({**rec, "waktu": "2026-01-01T00:00:00"})

    def daftar_aktivitas(self, user_id):
        return list(self.aktivitas.get(user_id, []))

    def tambah_pesan(self, user_id, pesan):
        self.pesan.setdefault(user_id, []).extend(
            {"role": p["role"], "content": p.get("content") or "", "raw": p.get("raw")} for p in pesan
        )

    def riwayat_model(self, user_id, batas):
        rows = self.pesan.get(user_id, [])[-batas:]
        hasil = [r["raw"] if r["raw"] is not None else {"role": r["role"], "content": r["content"]} for r in rows]
        while hasil and hasil[0].get("role") != "user":
            hasil.pop(0)
        return hasil

    def riwayat_tampil(self, user_id, batas=100):
        rows = [r for r in self.pesan.get(user_id, []) if r["role"] in ("user", "assistant") and r["content"]]
        return [{"role": r["role"], "content": r["content"], "waktu": "2026-01-01T00:00:00"} for r in rows[-batas:]]

    def hapus_pesan(self, user_id):
        return len(self.pesan.pop(user_id, []))


@pytest.fixture(autouse=True)
def penyimpanan_memori(request, monkeypatch):
    if request.node.get_closest_marker("postgres"):
        yield None  # tes ini memakai PostgreSQL sungguhan
        return
    palsu = PenyimpananMemori()
    for nama in ("tambah_aktivitas", "daftar_aktivitas", "tambah_pesan", "riwayat_model",
                 "riwayat_tampil", "hapus_pesan"):
        monkeypatch.setattr(storage, nama, getattr(palsu, nama))
    yield palsu


def pytest_configure(config):
    config.addinivalue_line("markers", "postgres: tes yang butuh PostgreSQL (TEST_DATABASE_URL)")
