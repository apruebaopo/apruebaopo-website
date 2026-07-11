#!/usr/bin/env python3
"""Parse 2024 + 2026 AUX-L exam PDFs into marketing-site JSON with explanations."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

try:
    import fitz  # PyMuPDF
except ImportError:
    print("PyMuPDF required: pip install pymupdf", file=sys.stderr)
    sys.exit(1)

ROOT = Path(__file__).resolve().parents[2]
EXAM_DIR = ROOT / "input" / "examenes"
OUT_DIR = Path(__file__).resolve().parents[1] / "public" / "data"

EXAMS = [
    {
        "id": "2024-modelo-a",
        "year": "2024",
        "modelo": "A",
        "title": "Examen 2024 — Modelo A",
        "subtitle": "Auxiliar Administrativo AGE — Ingreso libre",
        "questionnaire": "2024/Cuestionario_AUX-L_MODELO_A.pdf",
        "answerKey": "2024/Plantilla_definitiva_MODELO_A.pdf",
        "keyType": "definitiva",
    },
    {
        "id": "2024-modelo-b",
        "year": "2024",
        "modelo": "B",
        "title": "Examen 2024 — Modelo B",
        "subtitle": "Auxiliar Administrativo AGE — Ingreso libre",
        "questionnaire": "2024/Cuestionario_AUX-L_MODELO_B.pdf",
        "answerKey": "2024/Plantilla_definitiva_MODELO_B.pdf",
        "keyType": "definitiva",
    },
    {
        "id": "2026-modelo-a",
        "year": "2026",
        "modelo": "A",
        "title": "Examen 2026 — Modelo A",
        "subtitle": "Auxiliar Administrativo AGE — Convocatoria 2025",
        "questionnaire": "2026/Cuestionario_AUX-L_MODELO_A.pdf",
        "answerKey": "2026/Plantilla_provisional_MODELO_A.pdf",
        "keyType": "provisional",
    },
    {
        "id": "2026-modelo-b",
        "year": "2026",
        "modelo": "B",
        "title": "Examen 2026 — Modelo B",
        "subtitle": "Auxiliar Administrativo AGE — Convocatoria 2025",
        "questionnaire": "2026/Cuestionario_AUX-L_MODELO_B.pdf",
        "answerKey": "2026/Plantilla_provisional_MODELO_B.pdf",
        "keyType": "provisional",
    },
]

PARTS = ["Primera parte", "Segunda parte", "Tercera parte", "Preguntas de reserva"]


def pdf_text(path: Path) -> str:
    doc = fitz.open(path)
    chunks = [page.get_text("text") for page in doc]
    doc.close()
    return "\n".join(chunks)


def clean_option_text(text: str) -> str:
    text = re.sub(r"\s*20\d{2}\s*-\s*AUX-L[^\n]*", "", text, flags=re.I)
    text = re.sub(r"P[aá]gina\s+\d+\s+de\s+\d+", "", text, flags=re.I)
    text = re.sub(r"--\s*\d+\s+of\s+\d+\s*--", "", text, flags=re.I)
    return re.sub(r"\s+", " ", text).strip()


def infer_topic(text: str) -> str:
    lower = text.lower()
    if "constitución" in lower or (" artículo " in lower and "1978" in lower):
        return "Constitución Española"
    if "ley 40/2015" in lower or "régimen jurídico" in lower:
        return "Ley 40/2015"
    if "ley 39/2015" in lower or "procedimiento administrativo" in lower:
        return "Ley 39/2015"
    if "ley 19/2013" in lower or "transparencia" in lower:
        return "Ley 19/2013"
    if "ley 50/1997" in lower:
        return "Ley 50/1997"
    if "municip" in lower or "régimen local" in lower or "ley 7/1985" in lower:
        return "Régimen Local"
    if "unión europea" in lower or "tratado" in lower:
        return "Unión Europea"
    if "trebep" in lower or "funcionario" in lower or "empleo público" in lower:
        return "TREBEP"
    if any(k in lower for k in ("word", "excel", "outlook", "access", "windows", "ofimática")):
        return "Ofimática"
    return "Organización del Estado"


def build_explanation(
    correct_letter: str,
    correct_answer: str,
    distractors: dict[str, str],
    topic: str,
    part: str,
) -> str:
    letter = correct_letter.upper()
    lines = [
        f"La respuesta correcta es la opción {letter}: {correct_answer}.",
        f"Tema: {topic}. Bloque: {part}.",
    ]
    wrong = [(k.upper(), v) for k, v in sorted(distractors.items()) if k != correct_letter]
    if wrong:
        lines.append("Por qué las otras opciones no son correctas:")
        for opt_letter, opt_text in wrong:
            lines.append(f"• {opt_letter}) {opt_text}")
    return "\n".join(lines)


def parse_answer_keys(text: str) -> dict[tuple[str, str], str | None]:
    answers: dict[tuple[str, str], str | None] = {}
    current_part = "Primera parte"
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if "preguntas de reserva" in line.lower() and not re.match(r"^\d+\.", line):
            current_part = "Preguntas de reserva"
            continue
        for part in PARTS:
            if part.lower() in line.lower() and not re.match(r"^\d+\.", line):
                current_part = part
                break
        m = re.match(r"^(\d+)\.\s*([a-d]|anulada)\s*$", line, re.I)
        if m:
            val = m.group(2).lower()
            answers[(current_part, m.group(1))] = None if val == "anulada" else val
    return answers


def parse_questions(text: str) -> list[dict]:
    cleaned = re.sub(r"20\d{2}\s*-\s*AUX-L[^\n]*\n", "\n", text)
    cleaned = re.sub(r"P[aá]gina \d+ de \d+\n", "\n", cleaned, flags=re.I)
    cleaned = re.sub(r"-- \d+ of \d+ --\n", "\n", cleaned)

    blocks: list[dict] = []
    current_part = "Primera parte"
    lines = [ln.strip() for ln in cleaned.splitlines()]
    i = 0

    def is_part_header(value: str) -> str | None:
        if "preguntas de reserva" in value.lower() and not re.match(r"^\d+\.", value):
            return "Preguntas de reserva"
        for part in PARTS:
            if value.upper() == part.upper():
                return part
        return None

    while i < len(lines):
        line = lines[i]
        if not line:
            i += 1
            continue

        part = is_part_header(line)
        if part:
            current_part = part
            i += 1
            continue

        q_match = re.match(r"^(\d+)\.\s*(.*)$", line)
        if not q_match:
            i += 1
            continue

        num = q_match.group(1)
        stem_parts: list[str] = []
        if q_match.group(2).strip():
            stem_parts.append(q_match.group(2).strip())
        i += 1

        while i < len(lines):
            part = is_part_header(lines[i])
            if part:
                current_part = part
                break
            if re.match(r"^[a-d]\)", lines[i], re.I):
                break
            if re.match(r"^\d+\.\s", lines[i]):
                break
            if lines[i]:
                stem_parts.append(lines[i])
            i += 1

        options: dict[str, str] = {}
        while i < len(lines):
            l = lines[i]
            part = is_part_header(l)
            if part:
                current_part = part
                i += 1
                break
            if re.match(r"^\d+\.\s", l):
                break

            opt = re.match(r"^([a-d])\)\s*(.*)$", l, re.I)
            if not opt:
                i += 1
                continue

            letter = opt.group(1).lower()
            opt_parts = [opt.group(2).strip()] if opt.group(2).strip() else []
            i += 1
            while i < len(lines):
                nxt = lines[i]
                if is_part_header(nxt):
                    current_part = is_part_header(nxt) or current_part
                    break
                if re.match(r"^[a-d]\)", nxt, re.I) or re.match(r"^\d+\.\s", nxt):
                    break
                if nxt:
                    opt_parts.append(nxt)
                i += 1
            options[letter] = clean_option_text(" ".join(opt_parts))

        if len(options) >= 2 and stem_parts:
            blocks.append(
                {
                    "number": int(num),
                    "part": current_part,
                    "text": clean_option_text(" ".join(stem_parts)),
                    "options": options,
                }
            )

    return blocks


def build_exam(meta: dict) -> dict:
    q_path = EXAM_DIR / meta["questionnaire"]
    k_path = EXAM_DIR / meta["answerKey"]
    if not q_path.exists() or not k_path.exists():
        raise FileNotFoundError(f"Missing PDFs for {meta['id']}")

    keys = parse_answer_keys(pdf_text(k_path))
    parsed = parse_questions(pdf_text(q_path))
    questions = []

    for q in parsed:
        letter = keys.get((q["part"], str(q["number"])))
        if letter is None:
            continue
        if letter not in q["options"]:
            continue
        topic = infer_topic(q["text"])
        questions.append(
            {
                "id": f"{meta['id']}-{q['part'][:3].lower()}-{q['number']}",
                "number": q["number"],
                "part": q["part"],
                "topic": topic,
                "text": q["text"],
                "options": q["options"],
                "correctLetter": letter,
                "correctAnswer": q["options"][letter],
                "explanation": build_explanation(
                    letter, q["options"][letter], q["options"], topic, q["part"]
                ),
            }
        )

    return {
        "id": meta["id"],
        "year": meta["year"],
        "modelo": meta["modelo"],
        "title": meta["title"],
        "subtitle": meta["subtitle"],
        "keyType": meta["keyType"],
        "questionCount": len(questions),
        "scoring": {
            "correct": 1,
            "incorrect": -0.25,
            "blank": 0,
            "description": "+1 acierto, −0,25 error, en blanco 0 puntos",
        },
        "questions": questions,
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    catalog = []
    for meta in EXAMS:
        exam = build_exam(meta)
        out_path = OUT_DIR / f"{meta['id']}.json"
        out_path.write_text(json.dumps(exam, ensure_ascii=False, indent=2), encoding="utf-8")
        catalog.append(
            {
                "id": exam["id"],
                "year": exam["year"],
                "modelo": exam["modelo"],
                "title": exam["title"],
                "subtitle": exam["subtitle"],
                "keyType": exam["keyType"],
                "questionCount": exam["questionCount"],
                "file": f"/data/{meta['id']}.json",
            }
        )
        print(f"Wrote {exam['questionCount']} questions -> {out_path}")

    catalog_path = OUT_DIR / "catalog.json"
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote catalog ({len(catalog)} exams) -> {catalog_path}")


if __name__ == "__main__":
    main()
