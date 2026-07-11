# ApruebaOPO Marketing Site

Pre-launch landing page for ApruebaOPO: a new memory-first Auxiliar AGE C2 preparation product with official exam practice, recall positioning, nearly 13k coming-soon learning resources, and email waitlist.

## Prerequisites

- Node.js 20+
- Python 3.10+ with PyMuPDF: `pip install pymupdf`
- Exam PDFs in `../input/examenes/2024/` and `../input/examenes/2026/`

### Windows SSL fix (if `npm install` hangs or fails)

If you see `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, run npm with the system CA store:

```powershell
$env:NODE_OPTIONS="--use-system-ca"
npm install
```

Or set it permanently in your PowerShell profile.

## Local development

```powershell
cd marketing-site

# 1. Generate exam JSON from PDFs
npm run build:exams

# 2. Install dependencies
npm install

# 3. Start dev server
npm run dev
```

Open http://localhost:5173

- **Landing:** `/`
- **Exams:** `/exam.html`
- **Waitlist:** Simulated in dev mode (logged to console)

### Production preview locally

```powershell
npm run build
npm run preview
```

Open http://localhost:4173

## Exam data

The script `scripts/build-exams-from-pdfs.py` reads:

| Year | Questionnaires | Answer keys |
|------|----------------|-------------|
| 2024 | `Cuestionario_AUX-L_MODELO_A/B.pdf` | `Plantilla_definitiva_MODELO_A/B.pdf` |
| 2026 | `Cuestionario_AUX-L_MODELO_A/B.pdf` | `Plantilla_provisional_MODELO_A/B.pdf` |

Output: `public/data/*.json` + `catalog.json`

Re-run after updating PDFs:

```powershell
npm run build:exams
```

## Firebase deployment (GCP)

### One-time setup

```powershell
npm install -g firebase-tools
firebase login
copy .firebaserc.example .firebaserc
# Edit .firebaserc with your Firebase project ID

cd functions
npm install
cd ..
```

### Deploy

```powershell
npm run build:exams
npm run build
firebase deploy
```

This deploys:

- **Hosting:** static files from `dist/`
- **Cloud Function:** `POST /api/waitlist` → Firestore `waitlist_leads`
- **Firestore rules:** server-only writes

### Custom domain

Firebase Console → Hosting → Add custom domain

## Project structure

```
marketing-site/
  index.html          Landing page
  exam.html           Interactive exams
  privacidad.html     Privacy policy (LOPDGDD)
  aviso-legal.html    Legal notice
  src/
    main.ts           Landing interactions
    exam.ts           Full quiz app
    waitlist.ts       Form submission
    styles.css        Tailwind + Confianza Cívica theme
  public/data/        Generated exam JSON
  functions/          Firebase waitlist API
  scripts/            PDF → JSON pipeline
```

## Marketing positioning

- **Category:** sistema de entrenamiento de memoria para oposiciones, starting with Auxiliar AGE C2.
- **Core message:** tu cerebro ya memoriza; ApruebaOPO entrena tu recuperación (recall).
- **Coming-soon proof:** nearly 13k C2 learning resources: Q&A, flashcards, explanations, memory techniques, confusion breakers, and mistake follow-up.
- **Lead magnet:** prueba gratis tu recall with official 2024 and 2026 exam papers.
- **Conversion:** after the exam result, frame the score as a recall baseline and invite pre-registration for early access.
- **Enemy:** passive reading, random test addiction, and the painful feeling of “me lo sabía pero fallé.”

### Launch channels

- **SEO:** capture intent with pages/posts around `test auxiliar administrativo 2024 modelo A`, `plantilla auxiliar AGE 2026`, `cómo memorizar leyes oposiciones`, `preguntas auxiliar administrativo C2`, and `flashcards oposiciones`.
- **Instagram/TikTok:** hit the psychology with short clips: “por qué olvidas en el examen,” “recall vs memorizar,” “el error que te roba plaza,” and “no estudies más, recuerda mejor.”
- **Telegram/WhatsApp:** share the free official exam trial in opositor groups as a useful resource, not a hard sell.
- **Opofamily creators:** offer early access and ask creators to record their recall score, failed-question review, and emotional reaction to confusion breakers.
- **Referral (future):** invite 3 opositores and unlock more simulacros, flashcards, or early beta priority.

### Spanish-market psychology angle

- **Security:** opositores want certainty because the prize is a stable public job. Use language around control, plan, and knowing where you stand.
- **Fear of forgetting:** make “me lo sabía pero fallé” the emotional enemy. ApruebaOPO is the training system that reduces that pain.
- **Isolation:** studying alone for months is heavy. Community and follow-up create emotional relief, not just features.
- **Progress anxiety:** candidates fear wasting time. Show that every mistake becomes a guided action.
- **New-to-market hook:** “No es otro test bank. Es entrenamiento de recuperación para oposiciones.” This makes the product feel new and differentiated in Spain.

## Scoring

Standard Auxiliar penalization: **+1** correct, **−0.25** incorrect, **0** blank.
