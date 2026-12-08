from docx import Document

import knowledge_base as kb


def test_baca_docx(tmp_path):
    p = tmp_path / "tips.docx"
    d = Document()
    d.add_paragraph("Matikan lampu saat tidak dipakai.")
    t = d.add_table(rows=1, cols=2)
    t.cell(0, 0).text = "Motor"
    t.cell(0, 1).text = "0.08"
    d.save(p)
    teks = kb.baca_dokumen(str(p))
    assert "Matikan lampu" in teks and "Motor | 0.08" in teks


def test_baca_md(tmp_path):
    p = tmp_path / "a.md"
    p.write_text("halo dunia", encoding="utf-8")
    assert kb.baca_dokumen(str(p)) == "halo dunia"
