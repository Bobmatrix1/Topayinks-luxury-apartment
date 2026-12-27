"""Generate fillable Word (.docx with Content Controls) and PDF (AcroForm) forms
from docs/form-questions.json. Outputs are placed in the project root so they are
easy to find, fill, and send to management.

Requirements: python-docx, reportlab
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfgen import canvas as rl_canvas

ROOT = Path(__file__).resolve().parents[1]
BANK = json.loads((ROOT / "docs" / "form-questions.json").read_text(encoding="utf-8"))

BURGUNDY = RGBColor(0x5C, 0x1F, 0x2E)
GOLD = RGBColor(0xB0, 0x8E, 0x55)
CHARCOAL = RGBColor(0x23, 0x1F, 0x20)
MUTED = RGBColor(0x6C, 0x62, 0x64)

PDF_BURGUNDY = colors.HexColor("#5C1F2E")
PDF_GOLD = colors.HexColor("#B08E55")
PDF_IVORY = colors.HexColor("#F8F4EE")
PDF_MUTED = colors.HexColor("#6C6264")

_sdt_counter = 1000


# ===========================================================================
# WORD DOCUMENT (native fillable Content Controls)
# ===========================================================================
def _next_sdt_id() -> str:
    global _sdt_counter
    _sdt_counter += 1
    return str(_sdt_counter)


def _add_content_control(doc: Document, q_id: str, kind: str = "text",
                         placeholder: str = "Type your answer here", options=None,
                         height_lines: int = 1) -> None:
    """Insert a real Word Content Control (w:sdt) as a block-level element."""
    sdt = OxmlElement("w:sdt")
    pr = OxmlElement("w:sdtPr")
    for tag, val in (("alias", "Answer"), ("tag", q_id), ("id", _next_sdt_id())):
        el = OxmlElement(f"w:{tag}")
        el.set(qn("w:val"), val)
        pr.append(el)
    if kind == "dropdown":
        dd = OxmlElement("w:dropDownList")
        for opt in options or []:
            li = OxmlElement("w:listItem")
            li.set(qn("w:displayText"), str(opt)[:240])
            li.set(qn("w:value"), str(opt)[:240])
            dd.append(li)
        pr.append(dd)
    else:
        txt = OxmlElement("w:text")
        if height_lines > 1:
            txt.set(qn("w:multiLine"), "1")
        pr.append(txt)
    sdt.append(pr)

    content = OxmlElement("w:sdtContent")
    p = OxmlElement("w:p")
    pPr = OxmlElement("w:pPr")
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:fill"), "F8F4EE")
    pPr.append(shd)
    borders = OxmlElement("w:pBdr")
    for side, color in (("top", "E6D2A8"), ("bottom", "E6D2A8"), ("left", "C5A46D"), ("right", "E6D2A8")):
        b = OxmlElement(f"w:{side}")
        b.set(qn("w:val"), "single")
        b.set(qn("w:sz"), "4")
        b.set(qn("w:space"), "6")
        b.set(qn("w:color"), color)
        borders.append(b)
    pPr.append(borders)
    spacing = OxmlElement("w:spacing")
    spacing.set(qn("w:before"), "40")
    spacing.set(qn("w:after"), "160")
    spacing.set(qn("w:line"), "300")
    spacing.set(qn("w:lineRule"), "auto")
    pPr.append(spacing)
    p.append(pPr)

    r = OxmlElement("w:r")
    rPr = OxmlElement("w:rPr")
    col = OxmlElement("w:color")
    col.set(qn("w:val"), "9C8F90")
    rPr.append(col)
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), "19")
    rPr.append(sz)
    r.append(rPr)
    t = OxmlElement("w:t")
    t.text = placeholder
    r.append(t)
    p.append(r)
    content.append(p)
    sdt.append(content)

    # Create a throwaway paragraph, then replace it with the sdt block
    tmp = doc.add_paragraph()
    tmp._p.addprevious(sdt)
    tmp._p.getparent().remove(tmp._p)


def _set_cell_shading(cell, fill: str) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:fill"), fill)
    tcPr.append(shd)


def _add_page_number(paragraph) -> None:
    run = paragraph.add_run()
    fld1 = OxmlElement("w:fldChar")
    fld1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = "PAGE"
    fld2 = OxmlElement("w:fldChar")
    fld2.set(qn("w:fldCharType"), "end")
    run._r.extend([fld1, instr, fld2])


def build_docx(form: dict, out_path: Path) -> None:
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.1)
    section.right_margin = Cm(2.1)

    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(10)
    normal.font.color.rgb = CHARCOAL
    normal.paragraph_format.space_after = Pt(4)

    # Header & footer
    hdr = section.header.paragraphs[0]
    hdr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hr = hdr.add_run("TOPAYINKS LUXURY APARTMENTS  ·  MANAGEMENT INFORMATION FORM")
    hr.font.size = Pt(8)
    hr.font.color.rgb = GOLD
    hr.bold = True

    ftr = section.footer.paragraphs[0]
    ftr.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fr = ftr.add_run("Your Comfort. Your Space. Your Stay.   |   Page ")
    fr.font.size = Pt(8)
    fr.font.color.rgb = MUTED
    _add_page_number(ftr)

    # Title banner table
    banner = doc.add_table(rows=1, cols=1)
    cell = banner.cell(0, 0)
    _set_cell_shading(cell, "5C1F2E")
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    r = p.add_run("Topayinks")
    r.font.name = "Georgia"
    r.font.size = Pt(26)
    r.font.color.rgb = RGBColor(0xFD, 0xFB, 0xF8)
    r.bold = True
    p2 = cell.add_paragraph()
    r2 = p2.add_run("LUXURY APARTMENTS  ·  A HIGHER QUALITY OF LIVING")
    r2.font.size = Pt(9)
    r2.font.color.rgb = RGBColor(0xE6, 0xD2, 0xA8)
    r2.bold = True
    p2.paragraph_format.space_after = Pt(10)

    doc.add_paragraph()
    title = doc.add_paragraph()
    tr = title.add_run(form["title"].split(" — ")[-1])
    tr.font.name = "Georgia"
    tr.font.size = Pt(18)
    tr.font.color.rgb = BURGUNDY
    tr.bold = True

    intro = doc.add_paragraph(form["description"])
    intro.paragraph_format.space_after = Pt(10)

    # Instructions box
    box = doc.add_table(rows=1, cols=1)
    bc = box.cell(0, 0)
    _set_cell_shading(bc, "F4ECD9")
    bp = bc.paragraphs[0]
    bp.add_run("HOW TO FILL THIS DOCUMENT").bold = True
    bp.runs[0].font.color.rgb = BURGUNDY
    for line in [
        "• Click directly inside the shaded box under each question and type your answer. Dropdowns can be selected from the list.",
        "• Questions marked [REQUIRED] must be answered. Leave optional ones blank if not applicable.",
        "• Where a question asks for photos, logos, brochures, or floor plans, attach the files to your email/WhatsApp reply and list the filenames in the box.",
        "• Save as .docx (or PDF) and send back to the Topayinks website team.",
    ]:
        lp = bc.add_paragraph(line)
        lp.paragraph_format.space_after = Pt(2)
        for run in lp.runs:
            run.font.size = Pt(9)

    doc.add_paragraph()

    q_num = 0
    for sec in form["sections"]:
        doc.add_page_break() if sec is form["sections"][0] else None
        h = doc.add_paragraph()
        h.paragraph_format.space_before = Pt(8)
        h.paragraph_format.space_after = Pt(2)
        hr = h.add_run(sec["title"])
        hr.font.name = "Georgia"
        hr.font.size = Pt(14)
        hr.font.color.rgb = BURGUNDY
        hr.bold = True
        # gold bottom border
        pPr = h._p.get_or_add_pPr()
        pbdr = OxmlElement("w:pBdr")
        bot = OxmlElement("w:bottom")
        bot.set(qn("w:val"), "single")
        bot.set(qn("w:sz"), "8")
        bot.set(qn("w:space"), "4")
        bot.set(qn("w:color"), "C5A46D")
        pbdr.append(bot)
        pPr.append(pbdr)

        d = doc.add_paragraph(sec["description"])
        d.runs[0].italic = True
        d.runs[0].font.size = Pt(9)
        d.runs[0].font.color.rgb = MUTED
        d.paragraph_format.space_after = Pt(10)

        for q in sec["questions"]:
            q_num += 1
            qp = doc.add_paragraph()
            qp.paragraph_format.space_before = Pt(6)
            qp.paragraph_format.space_after = Pt(2)
            nrun = qp.add_run(f"{q_num}. ")
            nrun.bold = True
            nrun.font.color.rgb = GOLD
            prun = qp.add_run(q["prompt"])
            prun.bold = True
            prun.font.size = Pt(10)
            if q.get("required"):
                req = qp.add_run("  [REQUIRED]")
                req.bold = True
                req.font.size = Pt(8)
                req.font.color.rgb = BURGUNDY

            meta = []
            if q.get("placeholder"):
                meta.append(f"Current / example: {q['placeholder']}")
            if q.get("helper"):
                meta.append(q["helper"])
            if q.get("options"):
                meta.append("Options: " + " | ".join(q["options"]))
            if q.get("multiple"):
                meta.append("Attach multiple files")
            if meta:
                mp = doc.add_paragraph("   " + "  •  ".join(meta))
                mp.paragraph_format.space_after = Pt(2)
                for run in mp.runs:
                    run.font.size = Pt(8)
                    run.font.color.rgb = MUTED

            if q["type"] == "MULTIPLE_CHOICE":
                _add_content_control(doc, q["id"], "dropdown", "Select an option…", q.get("options") or [])
            elif q["type"] == "CHECKBOX":
                _add_content_control(doc, q["id"], "text", "☐ Tick here if applicable")
            elif q["type"] == "FILE_UPLOAD":
                _add_content_control(doc, q["id"], "text", "[Attach file(s) to your reply and list filenames here]")
            else:
                multiline = q["type"] == "PARAGRAPH"
                ph = "Type your answer here (press Enter for new lines)…" if multiline else "Type your answer here…"
                _add_content_control(doc, q["id"], "text", ph, height_lines=3 if multiline else 1)

            up = doc.add_paragraph(f"   Website use: {q['site_use']}")
            up.paragraph_format.space_after = Pt(8)
            up.runs[0].font.size = Pt(7.5)
            up.runs[0].font.color.rgb = GOLD

        # Confirmation line per section
        conf = doc.add_paragraph()
        cr = conf.add_run("Completed by (name): ")
        cr.font.size = Pt(9)
        cr.bold = True
        cr.font.color.rgb = BURGUNDY
        _add_content_control(doc, f"{sec['title'][:12]}_confirmed_by", "text", "Full name")
        conf2 = doc.add_paragraph()
        cr2 = conf2.add_run("Date completed: ")
        cr2.font.size = Pt(9)
        cr2.bold = True
        cr2.font.color.rgb = BURGUNDY
        _add_content_control(doc, f"{sec['title'][:12]}_completed_date", "text", "DD / MM / YYYY")

    doc.save(out_path)


# ===========================================================================
# FILLABLE PDF (AcroForm fields)
# ===========================================================================
def _safe_name(s: str) -> str:
    return re.sub(r"[^A-Za-z0-9_]", "_", s)[:60]


def _pdf_safe(s) -> str:
    """ReportLab's standard Helvetica/AcroForm encodings are WinAnsi/Latin-1."""
    repl = {
        "\u2014": "-", "\u2013": "-", "\u2018": "'", "\u2019": "'",
        "\u201c": '"', "\u201d": '"', "\u2022": "-", "\u20a6": "NGN",
        "\u2610": "[ ]", "\u00a0": " ", "\u2026": "...",
    }
    text = str(s)
    for k, v in repl.items():
        text = text.replace(k, v)
    return text.encode("latin-1", "replace").decode("latin-1")


def build_pdf(form: dict, out_path: Path) -> None:
    c = rl_canvas.Canvas(str(out_path), pagesize=A4)
    c.setTitle(form["title"])
    c.setAuthor("Topayinks Luxury Apartments")
    c.setSubject("Fillable management information form")
    W, H = A4
    left, right = 42, W - 42
    width = right - left
    y = H - 48
    page_no = 1

    def new_page():
        nonlocal y, page_no
        c.showPage()
        page_no += 1
        y = H - 52
        draw_chrome()

    def draw_chrome():
        c.setFillColor(PDF_BURGUNDY)
        c.rect(0, H - 26, W, 26, stroke=0, fill=1)
        c.setFillColor(colors.white)
        c.setFont("Helvetica-Bold", 10)
        c.drawString(left, H - 17, "TOPAYINKS LUXURY APARTMENTS")
        c.setFont("Helvetica", 7)
        c.setFillColor(colors.HexColor("#E6D2A8"))
        c.drawRightString(right, H - 17, "MANAGEMENT INFORMATION FORM")
        c.setStrokeColor(PDF_GOLD)
        c.setLineWidth(0.5)
        c.line(left, 34, right, 34)
        c.setFillColor(PDF_MUTED)
        c.setFont("Helvetica", 7.5)
        c.drawString(left, 22, "Your Comfort. Your Space. Your Stay.")
        c.drawRightString(right, 22, f"Page {page_no}")

    draw_chrome()

    # Cover header
    c.setFillColor(PDF_BURGUNDY)
    c.setFont("Times-Bold", 22)
    c.drawString(left, y, "Topayinks")
    c.setFont("Helvetica-Bold", 9)
    c.setFillColor(PDF_GOLD)
    c.drawString(left, y - 14, "LUXURY APARTMENTS  ·  A HIGHER QUALITY OF LIVING")
    y -= 36

    title = form["title"].split(" — ")[-1]
    c.setFillColor(PDF_BURGUNDY)
    c.setFont("Times-Bold", 15)
    for line in _wrap(_pdf_safe(title), "Times-Bold", 15, width):
        c.drawString(left, y, line)
        y -= 18
    y -= 4

    c.setFillColor(PDF_MUTED)
    c.setFont("Helvetica", 8.5)
    for line in _wrap(_pdf_safe(form["description"]), "Helvetica", 8.5, width):
        if y < 70:
            new_page()
        c.drawString(left, y, line)
        y -= 11
    y -= 10

    # Instructions box
    if y < 130:
        new_page()
    box_h = 68
    c.setFillColor(colors.HexColor("#F4ECD9"))
    c.setStrokeColor(colors.HexColor("#C5A46D"))
    c.roundRect(left, y - box_h, width, box_h, 6, stroke=1, fill=1)
    c.setFillColor(PDF_BURGUNDY)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(left + 10, y - 14, "HOW TO FILL THIS PDF")
    c.setFillColor(CHARCOAL := colors.HexColor("#231F20"))
    c.setFont("Helvetica", 7.5)
    tips = [
        "Click each shaded field and type your answer. Use dropdowns where provided. Save and email/WhatsApp the completed PDF.",
        "Questions marked [REQUIRED] must be answered. Attach logos, photos, brochures, and floor plans to your reply.",
    ]
    ty = y - 28
    for tip in tips:
        for line in _wrap(_pdf_safe(tip), "Helvetica", 7.5, width - 20):
            c.drawString(left + 10, ty, line)
            ty -= 10
    y -= box_h + 14

    q_num = 0
    for sec in form["sections"]:
        if y < 150:
            new_page()
        c.setFillColor(PDF_BURGUNDY)
        c.setFont("Times-Bold", 13)
        for line in _wrap(_pdf_safe(sec["title"]), "Times-Bold", 13, width):
            c.drawString(left, y, line)
            y -= 16
        c.setStrokeColor(PDF_GOLD)
        c.setLineWidth(1)
        c.line(left, y + 2, right, y + 2)
        y -= 10
        c.setFillColor(PDF_MUTED)
        c.setFont("Helvetica-Oblique", 8)
        for line in _wrap(_pdf_safe(sec["description"]), "Helvetica-Oblique", 8, width):
            c.drawString(left, y, line)
            y -= 10
        y -= 6

        for q in sec["questions"]:
            q_num += 1
            prompt = f"{q_num}. {q['prompt']}"
            if q.get("required"):
                prompt += "  [REQUIRED]"
            lines = _wrap(_pdf_safe(prompt), "Helvetica-Bold", 8.5, width)
            field_h = 15 if q["type"] == "PARAGRAPH" else 13
            needed = len(lines) * 10 + (12 if q.get("options") or q.get("placeholder") else 0) + field_h + 14
            if y - needed < 65:
                new_page()

            c.setFillColor(colors.HexColor("#231F20"))
            c.setFont("Helvetica-Bold", 8.5)
            for line in lines:
                c.drawString(left, y, line)
                y -= 10

            meta = []
            if q.get("placeholder"):
                meta.append(f"Current/example: {q['placeholder']}")
            if q.get("helper"):
                meta.append(q["helper"])
            if q.get("options"):
                meta.append("Options: " + " | ".join(q["options"]))
            if meta:
                c.setFillColor(PDF_MUTED)
                c.setFont("Helvetica", 6.8)
                for m in meta:
                    for line in _wrap(_pdf_safe(m), "Helvetica", 6.8, width):
                        c.drawString(left + 6, y, line)
                        y -= 8

            fname = f"{_safe_name(q['id'])}"
            ftop = y - 1
            fy = ftop - field_h
            if q["type"] == "MULTIPLE_CHOICE":
                opts = [_pdf_safe(o) for o in (q.get("options") or [])]
                c.acroForm.choice(
                    name=fname, tooltip=_pdf_safe(q["prompt"][:100]),
                    x=left, y=fy, width=width, height=field_h,
                    options=opts, value=(opts or [""])[0],
                    borderStyle="solid", borderWidth=0.6,
                    borderColor=colors.HexColor("#C5A46D"), fillColor=PDF_IVORY,
                    textColor=colors.HexColor("#231F20"), fontName="Helvetica", fontSize=8,
                )
            elif q["type"] == "CHECKBOX":
                c.acroForm.checkbox(
                    name=fname, tooltip=_pdf_safe(q["prompt"][:100]),
                    x=left, y=fy + 2, size=10, checked=False,
                    borderStyle="solid", borderWidth=0.6,
                    borderColor=colors.HexColor("#C5A46D"), fillColor=PDF_IVORY,
                    buttonStyle="check",
                )
                c.setFillColor(PDF_MUTED)
                c.setFont("Helvetica", 7)
                c.drawString(left + 16, fy + 5, _pdf_safe((q.get("options") or ["Tick if applicable"])[0]))
            else:
                c.acroForm.textfield(
                    name=fname, tooltip=_pdf_safe(q["prompt"][:100]),
                    x=left, y=fy, width=width, height=field_h,
                    borderStyle="solid", borderWidth=0.6,
                    borderColor=colors.HexColor("#C5A46D"), fillColor=PDF_IVORY,
                    textColor=colors.HexColor("#231F20"), fontName="Helvetica", fontSize=8,
                    forceBorder=True,
                )
            y = fy - 9
            c.setFillColor(PDF_GOLD)
            c.setFont("Helvetica", 6.5)
            c.drawString(left + 4, y, _pdf_safe("Website use: " + q["site_use"]))
            y -= 13

        # Section sign-off
        if y < 75:
            new_page()
        c.setFont("Helvetica-Bold", 7.5)
        c.setFillColor(PDF_BURGUNDY)
        c.drawString(left, y, "Completed by (name):")
        c.acroForm.textfield(name=f"_sign_{_safe_name(sec['title'][:12])}", x=left + 92, y=y - 3,
                             width=180, height=12, borderStyle="solid", borderWidth=0.5,
                             borderColor=colors.HexColor("#C5A46D"), fillColor=PDF_IVORY, fontSize=7.5, forceBorder=True)
        c.drawString(left + 290, y, "Date:")
        c.acroForm.textfield(name=f"_date_{_safe_name(sec['title'][:12])}", x=left + 320, y=y - 3,
                             width=width - 320, height=12, borderStyle="solid", borderWidth=0.5,
                             borderColor=colors.HexColor("#C5A46D"), fillColor=PDF_IVORY, fontSize=7.5, forceBorder=True)
        y -= 26

    c.save()


def _wrap(text: str, font: str, size: float, max_width: float):
    words = str(text).split()
    lines, cur = [], ""
    for w in words:
        trial = f"{cur} {w}".strip()
        if pdfmetrics.stringWidth(trial, font, size) <= max_width or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [""]


def main():
    for form in BANK["forms"]:
        suffix = "Master-Information-Form" if form["key"] == "master" else "Apartment-Details-Form"
        docx_path = ROOT / f"Topayinks-{suffix}.docx"
        pdf_path = ROOT / f"Topayinks-{suffix}.pdf"
        build_docx(form, docx_path)
        build_pdf(form, pdf_path)
        print(f"Built: {docx_path.name} ({docx_path.stat().st_size:,} bytes)")
        print(f"Built: {pdf_path.name} ({pdf_path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
