"""RAG: ingest dokumen ke ChromaDB lalu cari chunk relevan."""
import os
import glob
import chromadb
from sentence_transformers import SentenceTransformer

EMBED_MODEL = os.getenv("EMBED_MODEL", "BAAI/bge-m3")
_client = chromadb.PersistentClient(path="./chroma_db")
_col = _client.get_or_create_collection("emisi_kb")
_model = None


def _embedder():
    global _model
    if _model is None:
        _model = SentenceTransformer(EMBED_MODEL)
    return _model


def _chunk(text: str, size: int = 200, overlap: int = 40) -> list[str]:
    words = text.split()
    step = size - overlap
    return [" ".join(words[i:i + size]) for i in range(0, max(len(words), 1), step) if words[i:i + size]]


EKSTENSI = (".txt", ".md", ".pdf", ".docx")


def _baca_pdf(path: str) -> str:
    from pypdf import PdfReader
    return "\n".join(page.extract_text() or "" for page in PdfReader(path).pages)


def _baca_docx(path: str) -> str:
    from docx import Document
    doc = Document(path)
    bagian = [p.text for p in doc.paragraphs]
    for tabel in doc.tables:
        for baris in tabel.rows:
            bagian.append(" | ".join(sel.text.strip() for sel in baris.cells))
    return "\n".join(bagian)


def baca_dokumen(path: str) -> str:
    ext = os.path.splitext(path)[1].lower()
    if ext == ".pdf":
        return _baca_pdf(path)
    if ext == ".docx":
        return _baca_docx(path)
    with open(path, encoding="utf-8") as f:
        return f.read()


def ingest(folder: str = "docs") -> int:
    ids, chunks, metas = [], [], []
    for path in sorted(glob.glob(os.path.join(folder, "**", "*"), recursive=True)):
        nama = os.path.relpath(path, folder)
        if os.path.basename(path).startswith("~$"):  # file sementara Word
            continue
        if not path.lower().endswith(EKSTENSI):
            if os.path.isfile(path):
                print(f"[lewati] {nama}: format tidak didukung (pakai {', '.join(EKSTENSI)})")
            continue
        try:
            teks = baca_dokumen(path)
        except Exception as e:  # noqa: BLE001 - file rusak/terkunci jangan menghentikan ingest
            print(f"[gagal]  {nama}: {e}")
            continue
        bagian = _chunk(teks)
        if not bagian:
            print(f"[kosong] {nama}: tidak ada teks (PDF hasil scan? perlu OCR)")
            continue
        print(f"[ok]     {nama}: {len(bagian)} chunk")
        for i, c in enumerate(bagian):
            ids.append(f"{nama}-{i}")
            chunks.append(c)
            metas.append({"sumber": nama})
    if chunks:
        embs = _embedder().encode(chunks, normalize_embeddings=True).tolist()
        _col.upsert(ids=ids, documents=chunks, embeddings=embs, metadatas=metas)
    return len(chunks)


def cari(query: str, k: int = 4) -> list[dict]:
    if _col.count() == 0:
        return []
    emb = _embedder().encode([query], normalize_embeddings=True).tolist()
    res = _col.query(query_embeddings=emb, n_results=k)
    return [
        {"teks": d, "sumber": m["sumber"]}
        for d, m in zip(res["documents"][0], res["metadatas"][0])
    ]
