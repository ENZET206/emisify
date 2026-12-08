"""Penyimpanan permanen (PostgreSQL / Supabase) untuk riwayat chat & catatan emisi per pengguna.

Koneksi diatur lewat DATABASE_URL di .env. Contoh:
    # Supabase (Dashboard > Connect > Transaction pooler):
    DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres
    # PostgreSQL lokal:
    DATABASE_URL=postgresql://ecobot:password@localhost:5432/ecobot
Tabel dibuat otomatis saat pertama kali dipakai.
"""
import os

from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

_SKEMA = """
CREATE TABLE IF NOT EXISTS pesan (
    id       BIGSERIAL PRIMARY KEY,
    user_id  TEXT NOT NULL,
    role     TEXT NOT NULL,                 -- user | assistant | tool
    content  TEXT NOT NULL DEFAULT '',
    raw      JSONB,                         -- pesan lengkap untuk konteks LLM (mis. tool_calls)
    waktu    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pesan_user ON pesan (user_id, id);

CREATE TABLE IF NOT EXISTS aktivitas (
    id       BIGSERIAL PRIMARY KEY,
    user_id  TEXT NOT NULL,
    data     JSONB NOT NULL,                -- record kalkulator
    waktu    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_aktivitas_user ON aktivitas (user_id, id);

-- Supabase membuka tabel skema public lewat REST API (anon key). Aktifkan RLS tanpa policy
-- agar tabel TIDAK bisa dibaca dari luar; backend tetap bisa karena login sebagai pemilik tabel.
ALTER TABLE pesan ENABLE ROW LEVEL SECURITY;
ALTER TABLE aktivitas ENABLE ROW LEVEL SECURITY;
"""

_pool: ConnectionPool | None = None


def _get_pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        url = os.getenv("DATABASE_URL")
        if not url:
            raise RuntimeError("DATABASE_URL belum diatur di .env")
        kwargs = {
            # Pooler transaction-mode Supabase (port 6543) tidak mendukung prepared statement.
            "prepare_threshold": None,
        }
        lokal = any(h in url for h in ("@localhost", "@127.0.0.1"))
        if not lokal and "sslmode=" not in url:
            kwargs["sslmode"] = "require"  # Supabase & database cloud mewajibkan SSL
        _pool = ConnectionPool(
            url,
            kwargs=kwargs,
            min_size=1,
            max_size=int(os.getenv("DB_POOL_MAX", "5")),  # paket gratis Supabase membatasi koneksi
            check=ConnectionPool.check_connection,  # koneksi diputus pooler saat idle -> sambung ulang
            max_idle=300,
            timeout=10,  # gagal cepat bila database tidak bisa dihubungi (default 30 detik)
            open=True,
        )
        with _pool.connection() as con:
            con.execute(_SKEMA)
    return _pool


def error_database(e: BaseException) -> bool:
    """True jika error berasal dari database (koneksi gagal, pool timeout, DATABASE_URL kosong)."""
    return type(e).__module__.startswith(("psycopg", "psycopg_pool")) or "DATABASE_URL" in str(e)


def tutup() -> None:
    """Tutup pool koneksi (dipanggil saat server berhenti)."""
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


# ---------- Catatan emisi ----------
def tambah_aktivitas(user_id: str, rec: dict) -> None:
    with _get_pool().connection() as con:
        con.execute("INSERT INTO aktivitas (user_id, data) VALUES (%s, %s)", (user_id, Jsonb(rec)))


def daftar_aktivitas(user_id: str) -> list[dict]:
    with _get_pool().connection() as con:
        rows = con.execute(
            "SELECT data, waktu FROM aktivitas WHERE user_id = %s ORDER BY id", (user_id,)
        ).fetchall()
    return [{**data, "waktu": waktu.isoformat()} for data, waktu in rows]


# ---------- Riwayat chat ----------
def tambah_pesan(user_id: str, pesan: list[dict]) -> None:
    """Simpan beberapa pesan sekaligus. Tiap item: {"role", "content", opsional "raw": dict}."""
    if not pesan:
        return
    with _get_pool().connection() as con:
        with con.cursor() as cur:
            cur.executemany(
                "INSERT INTO pesan (user_id, role, content, raw) VALUES (%s, %s, %s, %s)",
                [(user_id, p["role"], p.get("content") or "",
                  Jsonb(p["raw"]) if p.get("raw") is not None else None) for p in pesan],
            )


def riwayat_model(user_id: str, batas: int) -> list[dict]:
    """Pesan terakhir untuk dikirim ulang ke LLM (format lengkap, termasuk tool call).

    Potongan selalu dimulai dari pesan user agar tidak ada hasil tool yang "yatim"
    (tanpa pemanggilnya) di awal konteks.
    """
    with _get_pool().connection() as con:
        rows = con.execute(
            "SELECT role, content, raw FROM pesan WHERE user_id = %s ORDER BY id DESC LIMIT %s",
            (user_id, batas),
        ).fetchall()
    pesan = [raw if raw is not None else {"role": role, "content": content}
             for role, content, raw in reversed(rows)]
    while pesan and pesan[0].get("role") != "user":
        pesan.pop(0)
    return pesan


def riwayat_tampil(user_id: str, batas: int = 100) -> list[dict]:
    """Pesan user & jawaban bot (tanpa langkah tool) untuk ditampilkan di website."""
    with _get_pool().connection() as con:
        rows = con.execute(
            """SELECT role, content, waktu FROM pesan
               WHERE user_id = %s AND role IN ('user', 'assistant') AND content <> ''
               ORDER BY id DESC LIMIT %s""",
            (user_id, batas),
        ).fetchall()
    return [{"role": r, "content": c, "waktu": w.isoformat()} for r, c, w in reversed(rows)]


def hapus_pesan(user_id: str) -> int:
    with _get_pool().connection() as con:
        return con.execute("DELETE FROM pesan WHERE user_id = %s", (user_id,)).rowcount
