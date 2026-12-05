"""Inspect actual local-browser downloads. Fictional fixture only; no network.

Run with the bundled Python: check-filtered-export-files.py ARTIFACT_DIRECTORY REPORT.json
DOCX visual acceptance is separate: render_docx.py, then inspect every page.
"""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
import fitz

directory = Path(sys.argv[1])
required = ["FICTIONAL INCLUDED knee learning", "FICTIONAL INCLUDED shoulder learning",
            "2026-11-01", "2026-11-30", "2026-12-15", "55 recorded minutes",
            "fixture-appraisal-1", "fixture-appraisal-2", "Included appraisal findings",
            "Abstract only", "café £ α", "Fictional knee reference", "Fictional shoulder reference",
            "Time by activity type", "Research reading · 2 reflections · 55 recorded minutes",
            "Jump to a reflection", "Review-date checklist", "Future review date"]
excluded = re.compile(r"EXCLUDED|199999993|fixture-appraisal-3|2026-10-31|2026-12-01")
expected_links = {f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/" for pmid in ["199999991", "199999992"]}
labels = {"What I learned", "Intended next step", "Outcome / follow-up", "Source",
          "Study design (recorded by me)", "Your question", "Findings in your own words",
          "Methods and strengths", "Limitations and possible bias", "Relevance to your question",
          "What remains uncertain?", "Your next learning step", "Selected learning", "Evidence appendix",
          "FICTIONAL INCLUDED knee learning", "FICTIONAL INCLUDED shoulder learning",
          "Paper appraisal: Fictional knee reference", "Paper appraisal: Fictional shoulder reference",
          "Time by activity type", "Jump to a reflection", "Review-date checklist"}

def check_text(text):
    normalised = " ".join(text.split())
    for item in required:
        assert item in normalised, f"Missing {item}"
    assert not excluded.search(text), "Excluded fixture data leaked into export"
    assert normalised.index("FICTIONAL INCLUDED shoulder learning") < normalised.index("FICTIONAL INCLUDED knee learning")
    return normalised

pdf_path = directory / "filtered-portfolio.pdf"
pdf = fitz.open(pdf_path)
pdf_text = "\n".join(page.get_text() for page in pdf)
check_text(pdf_text)
pdf_links = {link["uri"] for page in pdf for link in page.get_links() if link.get("uri")}
assert pdf_links == expected_links, pdf_links
# PyMuPDF gives raw PDF coordinates for a named destination (bottom origin).
# Check the destination reaches the actual detail heading, not its index row.
destinations = pdf.resolve_names()
internal_names = {link["nameddest"] for page in pdf for link in page.get_links() if link.get("nameddest")}
assert internal_names == set(destinations) == {"psk_reflection_1", "psk_reflection_2"}
for number, title in enumerate(["FICTIONAL INCLUDED shoulder learning", "FICTIONAL INCLUDED knee learning"], 1):
    dest = destinations[f"psk_reflection_{number}"]
    target_page = pdf[dest["page"]]
    x, y = dest["to"][0], target_page.rect.height - dest["to"][1]
    assert any(abs(box.x0 - x) < 1.0 and abs(box.y0 - y) < 1.0 for box in target_page.search_for(title)), title
for number, page in enumerate(pdf, 1):
    # Footers do not count as content following a stranded label.
    lines = [line.strip() for line in page.get_text().splitlines() if line.strip() and not re.fullmatch(r"PhysioSidekick · \d+ / \d+", line.strip())]
    assert lines[-1] not in labels, f"Orphan field/heading on page {number}: {lines[-1]}"
    for block in page.get_text("blocks"):
        assert block[0] >= 0 and block[1] >= 0 and block[2] <= page.rect.width + 1 and block[3] <= page.rect.height + 1, (number, block[:4])
    page.get_pixmap(matrix=fitz.Matrix(1.2, 1.2)).save(directory / f"pdf-page-{number}.png")

docx_path = directory / "filtered-portfolio.docx"
ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}
with zipfile.ZipFile(docx_path) as package:
    body = ET.fromstring(package.read("word/document.xml"))
    docx_text = "\n".join("".join(t.text or "" for t in p.findall(".//w:t", ns)) for p in body.findall(".//w:p", ns))
    check_text(docx_text)
    relationships = ET.fromstring(package.read("word/_rels/document.xml.rels"))
    external = {r.attrib["Id"]: r.attrib["Target"] for r in relationships if r.attrib.get("TargetMode") == "External"}
    links = body.findall(".//w:hyperlink", ns)
    relationship_name = f"{{{ns['r']}}}id"
    anchor_name = f"{{{ns['w']}}}anchor"
    used = {h.attrib[relationship_name] for h in links if relationship_name in h.attrib}
    internal = {h.attrib[anchor_name] for h in links if anchor_name in h.attrib}
    targets = {b.attrib[f"{{{ns['w']}}}name"] for b in body.findall(".//w:bookmarkStart", ns)}
    assert internal == targets == {"psk_reflection_1", "psk_reflection_2"}
    assert {external[key] for key in used} == expected_links
    assert set(external.values()) == expected_links
    assert not any("vbaProject" in name or "embeddings/" in name for name in package.namelist())
    for paragraph in body.findall(".//w:p", ns):
        content = "".join(t.text or "" for t in paragraph.findall(".//w:t", ns))
        if content in labels:
            assert paragraph.find("w:pPr/w:keepNext", ns) is not None, content

report = {"passed": True, "scope": "Actual local UI downloads opened with PyMuPDF and DOCX OOXML; PDF pages rendered for visual inspection. Native Microsoft Word and physical-device acceptance are not claimed.",
          "fixture": {"total": 7, "selected": 2, "excluded": 5, "minutes": 55},
          "checks": ["both included titles, dates, review dates, Unicode and appraisal content", "descending learning-date order",
                     "five excluded controls and unrelated evidence absent", "both active reference targets and no extra targets",
                     "PDF text inside page bounds, named links reach each heading, and no stranded headings/labels", "editable DOCX structure with keep-with-next labels and two working bookmark destinations; no macros or embeddings"],
          "pdf": {"pages": len(pdf), "sha256": hashlib.sha256(pdf_path.read_bytes()).hexdigest(), "links": sorted(pdf_links), "reflection_destinations": sorted(internal_names)},
          "docx": {"sha256": hashlib.sha256(docx_path.read_bytes()).hexdigest(), "links": sorted(external.values())}}
Path(sys.argv[2]).write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps({"passed": True, "pdfPages": len(pdf), "selected": 2, "excluded": 5, "report": sys.argv[2]}))
