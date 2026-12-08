"""Tes penyimpanan.

- Tes riwayat chat (Ollama dipalsukan) berjalan tanpa database.
- Tes bertanda `postgres` memakai PostgreSQL sungguhan; aktif jika TEST_DATABASE_URL diatur, mis.
  TEST_DATABASE_URL=postgresql://ecobot:password@localhost:5432/ecobot_test
"""
import os
import types
import uuid

import pytest

import chatbot
import storage


# ---------- Riwayat chat lewat chatbot (Ollama dipalsukan) ----------
class OllamaPalsu:
    """Meniru Ollama: pesan pertama memanggil tool catat_aktivitas, lalu menjawab teks."""

    def __init__(self):
        self.pesan_diterima = []

    def chat(self, model, messages, **kw):
        self.pesan_diterima.append(messages)
        terakhir = messages[-1]
        if terakhir["role"] == "user" and "motor" in terakhir["content"]:
            call = types.SimpleNamespace(function=types.SimpleNamespace(
                name="catat_aktivitas", arguments={"aktivitas": "motor_km", "jumlah": 20}))
            msg = _Pesan(content="", tool_calls=[call])
        else:
            msg = _Pesan(content=f"Jawaban ke-{len(self.pesan_diterima)}", tool_calls=None)
        return types.SimpleNamespace(message=msg)


class _Pesan:
    def __init__(self, content, tool_calls):
        self.content, self.tool_calls = content, tool_calls

    def model_dump(self, exclude_none=True):
        d = {"role": "assistant", "content": self.content}
        if self.tool_calls:
            d["tool_calls"] = [{"function": {"name": c.function.name, "arguments": c.function.arguments}}
                               for c in self.tool_calls]
        return d


@pytest.fixture
def ollama_palsu(monkeypatch):
    palsu = OllamaPalsu()
    monkeypatch.setattr(chatbot, "PROVIDER", "ollama")
    monkeypatch.setattr(chatbot, "_ollama", lambda: palsu)
    return palsu


def test_riwayat_tersimpan_dan_dipakai_lagi(ollama_palsu):
    chatbot.chat("u_chat", "Saya naik motor 20 km")
    # Seolah server restart: tidak ada state di memori, riwayat harus dari penyimpanan.
    chatbot.chat("u_chat", "Berapa total saya?")
    konteks = ollama_palsu.pesan_diterima[-1]
    isi = [m["content"] for m in konteks if m["role"] in ("user", "assistant") and m["content"]]
    assert "Saya naik motor 20 km" in isi and "Berapa total saya?" in isi
    assert any(m["role"] == "tool" for m in konteks)  # hasil tool ikut jadi konteks


def test_riwayat_tampil_tanpa_langkah_tool(ollama_palsu):
    chatbot.chat("u_tampil", "Saya naik motor 20 km")
    tampil = chatbot.riwayat("u_tampil")
    assert [m["role"] for m in tampil] == ["user", "assistant"]
    assert tampil[1]["content"].startswith("Jawaban")


def test_hapus_riwayat_catatan_emisi_tetap(ollama_palsu):
    chatbot.chat("u_hapus", "Saya naik motor 20 km")
    assert chatbot.hapus_riwayat("u_hapus") > 0
    assert chatbot.riwayat("u_hapus") == []
    assert storage.daftar_aktivitas("u_hapus")[0]["emisi_kg_co2e"] == 1.156


def test_tool_listrik_mencatat_hanya_jika_diminta():
    tool = next(f for f in chatbot._tools_untuk("u_listrik") if f.__name__ == "hitung_listrik")
    assert tool(100, 2)["energi_kwh"] == 0.2
    assert storage.daftar_aktivitas("u_listrik") == []
    tool(100, 2, simpan=True)
    rec, = storage.daftar_aktivitas("u_listrik")
    assert rec["aktivitas"] == "listrik_kwh" and rec["jumlah"] == 0.2
    assert rec["emisi_kg_co2e"] == 0.174


# ---------- PostgreSQL sungguhan ----------
perlu_pg = pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="TEST_DATABASE_URL belum diatur")


@pytest.fixture
def pg(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", os.environ["TEST_DATABASE_URL"])
    storage.tutup()
    uid = "test-" + uuid.uuid4().hex
    yield uid
    with storage._get_pool().connection() as con:
        con.execute("DELETE FROM pesan WHERE user_id = %s", (uid,))
        con.execute("DELETE FROM aktivitas WHERE user_id = %s", (uid,))
    storage.tutup()


@pytest.mark.postgres
@perlu_pg
def test_pg_aktivitas(pg):
    storage.tambah_aktivitas(pg, {"aktivitas": "motor_km", "emisi_kg_co2e": 1.156})
    rows = storage.daftar_aktivitas(pg)
    assert rows[0]["emisi_kg_co2e"] == 1.156 and rows[0]["waktu"]


@pytest.mark.postgres
@perlu_pg
def test_pg_pesan(pg):
    storage.tambah_pesan(pg, [
        {"role": "assistant", "content": "yatim"},  # harus terpotong dari konteks model
        {"role": "user", "content": "halo"},
        {"role": "assistant", "content": "", "raw": {"role": "assistant", "content": "", "tool_calls": [{"x": 1}]}},
        {"role": "tool", "content": "{}", "raw": {"role": "tool", "tool_name": "t", "content": "{}"}},
        {"role": "assistant", "content": "hai juga"},
    ])
    model = storage.riwayat_model(pg, 100)
    assert model[0] == {"role": "user", "content": "halo"} and model[1]["tool_calls"] == [{"x": 1}]
    assert [m["content"] for m in storage.riwayat_tampil(pg)] == ["yatim", "halo", "hai juga"]
    assert storage.hapus_pesan(pg) == 5 and storage.riwayat_tampil(pg) == []
