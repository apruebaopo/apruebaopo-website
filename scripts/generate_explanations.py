from __future__ import annotations
import argparse, json, os, sys, time
from pathlib import Path

# Setup paths to import vertex_env
SCRIPT_DIR    = Path(r"c:\Users\Mohammed\Desktop\Oposiciones\marketing-site\scripts")
MARKETING_DIR = SCRIPT_DIR.parent
PLATFORM_DIR  = MARKETING_DIR.parent / "platform"
CREDS_PATH    = PLATFORM_DIR / ".credentials" / "gcp-vertex.json"
EXAM_DATA_DIR = MARKETING_DIR / "public" / "data"

sys.path.append(str(PLATFORM_DIR / "scripts"))
try:
    from vertex_env import create_genai_client, load_vertex_env
except ImportError:
    print("Could not import vertex_env helper")
    sys.exit(1)

EXAM_FILES = ["2024-modelo-a.json","2024-modelo-b.json","2026-modelo-a.json","2026-modelo-b.json"]
MODEL = "gemini-3.1-pro-preview"
LOCATION = "global"
DELAY_SEC = 1.5
MAX_RETRIES = 3

# Force unbuffered output so we can see logs in real-time
sys.stdout.reconfigure(line_buffering=True)
sys.stderr.reconfigure(line_buffering=True)

def is_dummy(explanation: str) -> bool:
    if not explanation or len(explanation.strip()) < 80:
        return True
    dummy_markers = ["La respuesta correcta es la opci", "placeholder"]
    for marker in dummy_markers:
        if explanation.strip().startswith(marker):
            return True
    return False

def build_prompt(q: dict) -> str:
    opts = "\n".join(f"  {k.upper()}) {v}" for k, v in q["options"].items())
    cl = q["correctLetter"].upper()
    ct = q["correctAnswer"]
    topic = q.get("topic","Derecho Administrativo")
    return f"""Actúa como el Tribunal Calificador Oficial de las oposiciones a la AGE de España (Auxiliar Administrativo C2).
Es CRÍTICO que la información sea 100% precisa legalmente. NO ALUCINES artículos ni leyes.

PREGUNTA DE EXAMEN OFICIAL:
{q['text']}

OPCIONES:
{opts}

RESPUESTA CORRECTA (CLAVE OFICIAL): {cl}) {ct}
TEMA APLICABLE: {topic}

Escribe la explicación detallada y justificada legalmente siguiendo esta estructura exacta en Markdown:

**Respuesta correcta:** {cl}) {ct}

**Justificación Legal:**
Explica de forma clara y muy concisa (máximo 2-3 frases) por qué esta es la respuesta correcta. Si es de leyes, DEBES citar la Ley y el Artículo exacto. Si es de ofimática, psicotécnicos, vocabulario o matemáticas, explica la lógica o regla brevemente sin inventar leyes.

**Análisis rápido del resto:**
Explica por qué las otras opciones son falsas en UNA SOLA LÍNEA súper directa.

**El error común:**
Una sola frase (máximo 15 palabras) sobre el fallo típico.

REGLAS IMPORTANTES:
- Escribe en español de España correcto.
- SÉ MUY CONCISO Y DIRECTO AL GRANO. Es para lectura rápida en móvil.
- Limita tu respuesta a la explicación. No saludes ni te despidas.
"""

def generate(client, model, q, retries=MAX_RETRIES):
    from google.genai import types
    prompt = build_prompt(q)
    for attempt in range(retries):
        try:
            r = client.models.generate_content(
                model=model, contents=prompt,
                config=types.GenerateContentConfig(temperature=0.1, max_output_tokens=1500),
            )
            if not r.text:
                print(f"      Attempt {attempt+1} empty response. Candidates: {r.candidates}")
                time.sleep(3 * (attempt + 1))
                continue
            text = r.text.strip()
            if text and len(text) > 100:
                return text
        except Exception as e:
            print(f"      Attempt {attempt+1} failed: {e}")
            if attempt < retries - 1:
                time.sleep(3 * (attempt + 1))
    return ""

def process(client, model, file_path, dry_run=False):
    print(f"\n{'='*60}\nProcessing: {file_path.name}\n{'='*60}")
    exam = json.loads(file_path.read_text(encoding="utf-8"))
    questions = exam["questions"]
    total = len(questions)
    updated = 0
    
    for i, q in enumerate(questions, 1):
        expl = q.get("explanation", "")
        if not is_dummy(expl):
            print(f"  [{i:3}/{total}] Q{q['number']:3} -- OK, skipping")
            continue
        
        print(f"  [{i:3}/{total}] Q{q['number']:3} -- generating: {q['text'][:55]}...")
        if dry_run and updated >= 2:
            print("       [DRY RUN] done")
            break
            
        new = generate(client, model, q)
        if new:
            q["explanation"] = new
            updated += 1
            print(f"       Done ({len(new)} chars)")
            
            # Save after EACH question so we don't lose progress and can verify modifications
            if not dry_run:
                file_path.write_text(json.dumps(exam, ensure_ascii=False, indent=2), encoding="utf-8")
        else:
            print(f"       FAILED, keeping original")
            
        time.sleep(DELAY_SEC)
        
    print(f"\n  Finished {file_path.name}. Updated: {updated}")
    return total, updated

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--exam", default="")
    args = parser.parse_args()

    if not CREDS_PATH.exists():
        print(f"Credentials not found: {CREDS_PATH}"); sys.exit(1)

    os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = str(CREDS_PATH)
    
    # Load vertex env using the official helper
    env = load_vertex_env()
    project = env.get("GOOGLE_CLOUD_PROJECT", "")
    print(f"Project: {project} | Model: {MODEL} | SSL/Proxy configs applied")

    # Build client using the official workspace helper
    client = create_genai_client(project=project, location=LOCATION)

    files = [EXAM_DATA_DIR / f"{args.exam}.json"] if args.exam else [EXAM_DATA_DIR / f for f in EXAM_FILES]
    total_upd = 0
    for fp in files:
        if not fp.exists():
            print(f"Not found: {fp}"); continue
        _, upd = process(client, MODEL, fp, args.dry_run)
        total_upd += upd
    print(f"\nAll done! Total updated: {total_upd}")

if __name__ == "__main__":
    main()
