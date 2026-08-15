"""
Document parsing: turns uploaded PDF / DOCX / TXT bytes into clean plain text.

Design notes
------------
- We try `pdfplumber` first for PDFs because it handles multi-column resumes
  and tables noticeably better than pure `pypdf`. If it fails (corrupt file,
  scanned image PDF, etc.) we fall back to `pypdf`, and if that *also* fails
  we raise a clear error instead of silently returning empty text — silent
  empty-text is the most common cause of "parsing robustness" failures in
  screener pipelines, because it makes a candidate look like a 0% match.
- Text is normalized (whitespace collapsed, bullets/control chars stripped)
  so downstream embedding + skill matching isn't thrown off by PDF artifacts
  like extra spacing between characters or box-drawing bullet glyphs.
"""
from __future__ import annotations

import io
import re
from dataclasses import dataclass

import pdfplumber
from pypdf import PdfReader
from docx import Document


class ParsingError(Exception):
    """Raised when a document cannot be parsed into usable text."""


@dataclass
class ParsedDocument:
    filename: str
    raw_text: str
    clean_text: str
    char_count: int


_BULLET_RE = re.compile(r"[•◦▪●○∙·]")
_WHITESPACE_RE = re.compile(r"[ \t]+")
_BLANKLINES_RE = re.compile(r"\n{3,}")
_EMAIL_RE = re.compile(r"\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\w)(?:\+?\d[\d\s().-]{7,}\d)(?!\w)")
_URL_RE = re.compile(r"\b(?:https?://|www\.)\S+", re.IGNORECASE)


def redact_personal_data(text: str) -> str:
    """Remove contact identifiers before semantic scoring or external AI calls."""
    text = _EMAIL_RE.sub("[email removed]", text)
    text = _PHONE_RE.sub("[phone removed]", text)
    return _URL_RE.sub("[url removed]", text)


def _clean_text(text: str) -> str:
    text = _BULLET_RE.sub("- ", text)
    text = text.replace("\r", "\n")
    text = _WHITESPACE_RE.sub(" ", text)
    text = _BLANKLINES_RE.sub("\n\n", text)
    return text.strip()


def _parse_pdf(data: bytes, filename: str) -> str:
    text_parts = []
    try:
        with pdfplumber.open(io.BytesIO(data)) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text() or ""
                text_parts.append(page_text)
                # Tables often hold skills/experience in a structured grid that
                # extract_text() misses entirely, so pull them explicitly too.
                for table in page.extract_tables() or []:
                    for row in table:
                        row_text = " | ".join(cell or "" for cell in row)
                        if row_text.strip(" |"):
                            text_parts.append(row_text)
        joined = "\n".join(text_parts).strip()
        if joined:
            return joined
    except Exception:
        pass  # fall through to pypdf backup

    try:
        reader = PdfReader(io.BytesIO(data))
        fallback_parts = [page.extract_text() or "" for page in reader.pages]
        joined = "\n".join(fallback_parts).strip()
        if joined:
            return joined
    except Exception as e:
        raise ParsingError(f"Could not parse PDF '{filename}': {e}") from e

    raise ParsingError(
        f"'{filename}' produced no extractable text. It may be a scanned image "
        "PDF without a text layer (OCR is out of scope for this pipeline)."
    )


def _parse_docx(data: bytes, filename: str) -> str:
    try:
        doc = Document(io.BytesIO(data))
    except Exception as e:
        raise ParsingError(f"Could not parse DOCX '{filename}': {e}") from e

    parts = [p.text for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text for cell in row.cells)
            if row_text.strip(" |"):
                parts.append(row_text)

    joined = "\n".join(parts).strip()
    if not joined:
        raise ParsingError(f"'{filename}' contains no extractable text.")
    return joined


def parse_document(data: bytes, filename: str) -> ParsedDocument:
    """Parse a resume/JD file (PDF, DOCX, or TXT) into normalized text."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext == "pdf":
        raw = _parse_pdf(data, filename)
    elif ext == "docx":
        raw = _parse_docx(data, filename)
    elif ext in ("txt", "md"):
        try:
            raw = data.decode("utf-8", errors="ignore")
        except Exception as e:
            raise ParsingError(f"Could not read text file '{filename}': {e}") from e
        if not raw.strip():
            raise ParsingError(f"'{filename}' is empty.")
    else:
        raise ParsingError(
            f"Unsupported file type for '{filename}'. Supported: .pdf, .docx, .txt, .md (case-insensitive)"
        )

    clean = _clean_text(raw)
    if len(clean) < 30:
        raise ParsingError(
            f"'{filename}' parsed to only {len(clean)} characters — "
            "too little text to reliably embed or match."
        )
    return ParsedDocument(filename=filename, raw_text=raw, clean_text=clean, char_count=len(clean))
