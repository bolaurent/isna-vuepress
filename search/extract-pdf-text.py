#!/usr/bin/env python3
"""Rebuild search/pdf-text.json from the PDFs listed in search/pdfs.json.

Only needed when that list or a PDF changes; the site build just reads the JSON.
Needs pdftotext and pdftoppm (poppler), plus tesseract for entries with "ocr": true.
"""
import json, re, subprocess, tempfile
from pathlib import Path

here = Path(__file__).resolve().parent
public = here.parent / "src/.vuepress/public"

def clean(t):
    t = re.sub(r"[\u00ad]", "", t)
    t = re.sub(r"(\w)[-\u2010]\n+(?=[a-z])", r"\1", t)   # rejoin words split across lines
    t = re.sub(r"[\x00-\x08\x0b-\x1f\ufffd]", " ", t)
    return re.sub(r"\s+", " ", t).strip()

def pages(path, ocr):
    if not ocr:
        out = subprocess.run(["pdftotext", str(path), "-"], capture_output=True, check=True)
        return out.stdout.decode("utf-8", "replace").split("\f")[:-1]
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(["pdftoppm", "-r", "250", "-gray", "-png", str(path), d + "/p"], check=True)
        return [subprocess.run(["tesseract", str(p), "-"], capture_output=True, check=True)
                .stdout.decode("utf-8", "replace") for p in sorted(Path(d).glob("p*.png"))]

docs = []
for e in json.loads((here / "pdfs.json").read_text()):
    ps = [clean(p) for p in pages(public / e["file"].lstrip("/"), e.get("ocr"))]
    docs.append({"file": e["file"], "title": e["title"], "pages": ps})
    print(f'{len(ps):4} pages {sum(map(len, ps)):8} chars  {e["file"]}')
(here / "pdf-text.json").write_text(json.dumps(docs, ensure_ascii=False, indent=1) + "\n")
