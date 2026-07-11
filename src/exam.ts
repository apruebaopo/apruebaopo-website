import "./styles.css";
import { bindWaitlistForm } from "./waitlist";
import type { ExamCatalogEntry, ExamData, ExamQuestion, ExamResults } from "./types";

type Screen = "picker" | "quiz" | "results";
type Mode = "study" | "exam";

interface QuizState {
  exam: ExamData | null;
  index: number;
  answers: Record<string, string>;
  marked: Set<string>;
  mode: Mode;
  startTime: number;
  screen: Screen;
  waitlistPromptsShown: Set<number>;
}

const state: QuizState = {
  exam: null,
  index: 0,
  answers: {},
  marked: new Set(),
  mode: "study",
  startTime: 0,
  screen: "picker",
  waitlistPromptsShown: new Set(),
};

const WAITLIST_INTERVAL = 10;

const app = document.getElementById("exam-app")!;

function el(tag: string, className?: string, html?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function shouldShowWaitlistPrompt(completedCount: number, total: number): boolean {
  return (
    completedCount % WAITLIST_INTERVAL === 0 &&
    completedCount < total &&
    !state.waitlistPromptsShown.has(completedCount)
  );
}

function showWaitlistModal(completedCount: number, onContinue: () => void) {
  state.waitlistPromptsShown.add(completedCount);

  const overlay = el("div", "modal-overlay");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "waitlist-modal-title");

  const panel = el("div", "glass-card w-full max-w-md p-6 md:p-8");
  panel.innerHTML = `
    <p class="pill mb-3">Pregunta ${completedCount} completada</p>
    <h2 id="waitlist-modal-title" class="mb-2 text-xl font-bold">¿Quieres mejorar tu recall antes del examen real?</h2>
    <p class="mb-6 text-sm text-muted">Reserva acceso anticipado a ApruebaOPO: casi 13.000 recursos, seguimiento de fallos y práctica dirigida para Auxiliar AGE C2.</p>
    <form id="quiz-waitlist" class="space-y-4">
      <input type="email" name="email" required placeholder="tu@email.com" class="input-field" />
      <input type="hidden" name="oposicion" value="Auxiliar AGE C2" />
      <input type="text" name="website" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true" />
      <label class="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" name="consent" required class="mt-1 accent-trust" />
        Acepto la <a href="/privacidad.html" class="text-trust underline" target="_blank" rel="noopener">política de privacidad</a>
      </label>
      <button type="submit" class="btn-primary w-full">Reservar acceso anticipado</button>
      <p data-waitlist-status class="text-center text-sm"></p>
    </form>
    <button id="waitlist-continue" type="button" class="btn-secondary mt-4 w-full">Seguir con el examen</button>
  `;

  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  document.body.style.overflow = "hidden";

  const close = () => {
    overlay.remove();
    document.body.style.overflow = "";
  };

  const form = panel.querySelector("#quiz-waitlist");
  if (form instanceof HTMLFormElement) {
    bindWaitlistForm(form, {
      examId: state.exam?.id,
      questionsCompleted: completedCount,
      source: "exam-milestone",
    });
  }

  panel.querySelector("#waitlist-continue")?.addEventListener("click", () => {
    close();
    onContinue();
  });

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
      close();
      onContinue();
    }
  });
}

function advanceQuiz(onDone: () => void) {
  if (!state.exam) return;
  const total = state.exam.questions.length;
  const completedCount = state.index + 1;

  if (shouldShowWaitlistPrompt(completedCount, total)) {
    showWaitlistModal(completedCount, onDone);
    return;
  }

  onDone();
}

function computeResults(exam: ExamData, answers: Record<string, string>): ExamResults {
  const scoring = exam.scoring;
  let correct = 0;
  let incorrect = 0;
  let blank = 0;
  let score = 0;
  const byPart: ExamResults["byPart"] = {};
  const wrongQuestions: ExamResults["wrongQuestions"] = [];

  for (const q of exam.questions) {
    if (!byPart[q.part]) byPart[q.part] = { correct: 0, incorrect: 0, blank: 0 };
    const selected = answers[q.id] ?? null;

    if (!selected) {
      blank++;
      byPart[q.part].blank++;
    } else if (selected === q.correctLetter) {
      correct++;
      score += scoring.correct;
      byPart[q.part].correct++;
    } else {
      incorrect++;
      score += scoring.incorrect;
      byPart[q.part].incorrect++;
      wrongQuestions.push({ question: q, selected });
    }
  }

  return { correct, incorrect, blank, score, byPart, wrongQuestions };
}

async function loadCatalog(): Promise<ExamCatalogEntry[]> {
  const res = await fetch("/data/catalog.json");
  return res.json();
}

async function loadExam(file: string): Promise<ExamData> {
  const res = await fetch(file);
  return res.json();
}

function renderPicker(catalog: ExamCatalogEntry[]) {
  state.screen = "picker";
  app.innerHTML = "";

  const header = el("div", "mb-10 text-center animate-fade-up");
  header.innerHTML = `
    <a href="/" class="mb-6 inline-flex items-center gap-2 text-sm text-muted hover:text-trust">← Volver a ApruebaOPO</a>
    <p class="pill mb-4">Comprueba tu nivel</p>
    <h1 class="section-title mb-3">Prueba un examen oficial gratis</h1>
    <p class="mx-auto max-w-2xl text-muted">Selecciona un modelo real de Auxiliar Administrativo AGE. Mide cuánto recuerdas hoy bajo condiciones de examen.</p>
  `;
  app.appendChild(header);

  const modeBar = el("div", "glass-card mx-auto mb-8 flex max-w-xl flex-wrap items-center justify-center gap-4 p-4 animate-fade-up");
  modeBar.innerHTML = `
    <span class="text-sm text-muted">Modo:</span>
    <label class="flex cursor-pointer items-center gap-2 text-sm">
      <input type="radio" name="mode" value="study" ${state.mode === "study" ? "checked" : ""} class="accent-trust" />
      Modo estudio (con explicación)
    </label>
    <label class="flex cursor-pointer items-center gap-2 text-sm">
      <input type="radio" name="mode" value="exam" ${state.mode === "exam" ? "checked" : ""} class="accent-trust" />
      Modo examen
    </label>
  `;
  modeBar.querySelectorAll('input[name="mode"]').forEach((input) => {
    input.addEventListener("change", (e) => {
      state.mode = (e.target as HTMLInputElement).value as Mode;
    });
  });
  app.appendChild(modeBar);

  const grid = el("div", "mx-auto grid max-w-5xl gap-6 md:grid-cols-2");
  for (const entry of catalog) {
    const card = el("button", "glass-card group p-6 text-left transition hover:border-accent/40 hover:shadow-lg hover:shadow-accent/5");
    const keyLabel = entry.keyType === "definitiva" ? "Plantilla definitiva" : "Plantilla provisional";
    card.innerHTML = `
      <div class="mb-3 flex items-center justify-between">
        <span class="rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">${entry.year} · Modelo ${entry.modelo}</span>
        <span class="text-xs text-muted">${keyLabel}</span>
      </div>
      <h2 class="mb-2 text-xl font-bold group-hover:text-accent">${entry.title}</h2>
      <p class="mb-4 text-sm text-muted">${entry.subtitle}</p>
      <p class="text-sm"><strong class="text-foreground">${entry.questionCount}</strong> preguntas con explicación</p>
      <p class="mt-2 text-xs text-muted">+1 acierto · −0,25 error · en blanco 0</p>
    `;
    card.addEventListener("click", async () => {
      const exam = await loadExam(entry.file);
      state.exam = exam;
      state.index = 0;
      state.answers = {};
      state.marked = new Set();
      state.waitlistPromptsShown = new Set();
      state.startTime = Date.now();
      renderQuiz();
    });
    grid.appendChild(card);
  }
  app.appendChild(grid);
}

function renderQuiz() {
  if (!state.exam) return;
  state.screen = "quiz";
  const exam = state.exam;
  const q = exam.questions[state.index];
  if (!q) return;

  const total = exam.questions.length;
  const progress = ((state.index + 1) / total) * 100;
  const selected = state.answers[q.id] ?? null;
  const answered = selected !== null;
  const showExplanation = state.mode === "study" && answered;

  app.innerHTML = "";

  const top = el("div", "mb-6 flex flex-wrap items-center justify-between gap-4");
  top.innerHTML = `
    <button id="back-picker" class="text-sm text-muted hover:text-trust">← Cambiar examen</button>
    <div class="text-sm text-muted">${exam.title}</div>
    <div id="timer" class="rounded-lg bg-surface-elevated px-3 py-1 text-sm font-mono text-trust">00:00</div>
  `;
  app.appendChild(top);

  const progressWrap = el("div", "mb-6");
  progressWrap.innerHTML = `
    <div class="mb-2 flex justify-between text-xs text-muted">
      <span>${q.part} · ${q.topic}</span>
      <span>Pregunta ${state.index + 1} de ${total}</span>
    </div>
    <div class="h-2 overflow-hidden rounded-full bg-surface-elevated">
      <div class="h-full rounded-full bg-gradient-to-r from-accent to-trust transition-all" style="width:${progress}%"></div>
    </div>
  `;
  app.appendChild(progressWrap);

  const card = el("div", "glass-card mb-6 p-6 md:p-8 animate-fade-up");
  const qTitle = el("h2", "mb-6 text-lg font-medium leading-relaxed md:text-xl");
  qTitle.textContent = `${q.number}. ${q.text}`;
  card.appendChild(qTitle);

  const options = el("div", "space-y-3");
  for (const [letter, text] of Object.entries(q.options)) {
    const isSelected = selected === letter;
    const isCorrect = letter === q.correctLetter;
    let cls = "w-full rounded-xl border p-4 text-left text-sm transition ";
    if (showExplanation) {
      if (isCorrect) cls += "border-success/50 bg-success/10";
      else if (isSelected) cls += "border-danger/50 bg-danger/10";
      else cls += "border-border bg-surface/50 opacity-60";
    } else if (isSelected) {
      cls += "border-trust bg-trust/5";
    } else {
      cls += "border-border bg-surface/50 hover:border-trust/40";
    }

    const btn = el("button", cls);
    btn.innerHTML = `<span class="mr-3 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-surface-elevated font-bold uppercase">${letter}</span>${text}`;
    if (!showExplanation) {
      btn.addEventListener("click", () => {
        state.answers[q.id] = letter;
        renderQuiz();
      });
    }
    options.appendChild(btn);
  }
  card.appendChild(options);

  if (showExplanation) {
    const exp = el("div", "mt-6 rounded-xl border border-trust/30 bg-trust/5 p-4");
    exp.innerHTML = `<p class="mb-2 text-sm font-semibold text-trust">Explicación</p><pre class="whitespace-pre-wrap text-sm leading-relaxed text-muted">${q.explanation}</pre>`;
    card.appendChild(exp);
  }

  app.appendChild(card);

  const nav = el("div", "flex flex-wrap items-center justify-between gap-4");
  const prevBtn = el("button", "btn-secondary", "← Anterior");
  prevBtn.disabled = state.index === 0;
  prevBtn.addEventListener("click", () => {
    state.index = Math.max(0, state.index - 1);
    renderQuiz();
  });

  const markBtn = el(
    "button",
    `btn-secondary text-sm ${state.marked.has(q.id) ? "border-trust text-trust" : ""}`,
    state.marked.has(q.id) ? "★ Marcada" : "☆ Marcar"
  );
  markBtn.addEventListener("click", () => {
    if (state.marked.has(q.id)) state.marked.delete(q.id);
    else state.marked.add(q.id);
    renderQuiz();
  });

  const nextBtn = el(
    "button",
    "btn-primary",
    state.index === total - 1 ? "Ver resultados" : "Siguiente →"
  );
  nextBtn.addEventListener("click", () => {
    if (state.index === total - 1) {
      renderResults();
      return;
    }

    advanceQuiz(() => {
      state.index++;
      renderQuiz();
    });
  });

  nav.append(prevBtn, markBtn, nextBtn);
  app.appendChild(nav);

  document.getElementById("back-picker")?.addEventListener("click", async () => {
    const catalog = await loadCatalog();
    renderPicker(catalog);
  });

  const elapsed = Math.floor((Date.now() - state.startTime) / 1000);
  const timerEl = document.getElementById("timer");
  if (timerEl) timerEl.textContent = formatTime(elapsed);
}

function renderResults() {
  if (!state.exam) return;
  state.screen = "results";
  const exam = state.exam;
  const results = computeResults(exam, state.answers);
  const elapsed = Math.floor((Date.now() - state.startTime) / 1000);

  app.innerHTML = "";

  const header = el("div", "mb-8 text-center animate-fade-up");
  header.innerHTML = `
    <h1 class="section-title mb-2">Tu línea base de recall</h1>
    <p class="text-muted">${exam.title} · ${formatTime(elapsed)}</p>
    <p class="mx-auto mt-4 max-w-xl text-sm text-trust">Esto no mide tu inteligencia. Mide tu recuperación hoy. Con seguimiento, memoria espaciada y práctica dirigida, este resultado puede mejorar.</p>
  `;
  app.appendChild(header);

  const scoreCard = el("div", "glass-card mx-auto mb-8 max-w-2xl p-8 text-center animate-fade-up");
  scoreCard.innerHTML = `
    <p class="mb-2 text-sm uppercase tracking-wider text-muted">Puntuación de recuperación</p>
    <p class="mb-4 text-5xl font-bold gradient-text">${results.score.toFixed(2)}</p>
    <div class="flex flex-wrap justify-center gap-6 text-sm">
      <span class="text-success">✓ ${results.correct} recuperadas</span>
      <span class="text-danger">✗ ${results.incorrect} bloqueadas</span>
      <span class="text-muted">○ ${results.blank} en blanco</span>
    </div>
    <p class="mt-4 text-xs text-muted">${exam.scoring.description}</p>
    <p class="mt-3 rounded-xl bg-surface-elevated px-4 py-3 text-sm text-muted">Cada fallo es una oportunidad de entrenamiento. Con ApruebaOPO, estos errores volverían a ti con repetición espaciada y explicación.</p>
  `;
  app.appendChild(scoreCard);

  const partsCard = el("div", "glass-card mx-auto mb-8 max-w-2xl p-6 animate-fade-up");
  partsCard.innerHTML = `<h2 class="mb-4 font-semibold">Desglose por bloque</h2>`;
  const partsList = el("div", "space-y-2");
  for (const [part, stats] of Object.entries(results.byPart)) {
    const row = el("div", "flex justify-between rounded-lg bg-surface/50 px-4 py-2 text-sm");
    row.innerHTML = `<span>${part}</span><span class="text-muted">✓${stats.correct} ✗${stats.incorrect} ○${stats.blank}</span>`;
    partsList.appendChild(row);
  }
  partsCard.appendChild(partsList);
  app.appendChild(partsCard);

  if (results.wrongQuestions.length > 0) {
    const wrongCard = el("div", "glass-card mx-auto mb-8 max-w-3xl p-6 animate-fade-up");
    wrongCard.innerHTML = `<h2 class="mb-4 font-semibold">Huecos de memoria a entrenar (${results.wrongQuestions.length})</h2>`;
    const list = el("div", "space-y-3 max-h-96 overflow-y-auto");
    for (const { question, selected } of results.wrongQuestions.slice(0, 20)) {
      const item = el("details", "rounded-xl border border-border bg-surface/40 p-4 text-sm");
      item.innerHTML = `
        <summary class="cursor-pointer font-medium">${question.number}. ${question.text.slice(0, 120)}…</summary>
        <p class="mt-2 text-danger">Tu respuesta: ${selected?.toUpperCase() ?? "—"}</p>
        <p class="mt-1 text-success">Correcta: ${question.correctLetter.toUpperCase()}) ${question.correctAnswer}</p>
        <pre class="mt-2 whitespace-pre-wrap text-xs text-muted">${question.explanation}</pre>
      `;
      list.appendChild(item);
    }
    if (results.wrongQuestions.length > 20) {
      list.appendChild(el("p", "text-xs text-muted", `… y ${results.wrongQuestions.length - 20} más`));
    }
    wrongCard.appendChild(list);
    app.appendChild(wrongCard);
  }

  const cta = el("div", "glass-card mx-auto max-w-xl p-8 animate-fade-up");
  cta.innerHTML = `
    <h2 class="mb-2 text-center text-xl font-bold">Entrena tu recall cada día con ApruebaOPO</h2>
    <p class="mb-2 text-center text-sm text-muted">Déjanos tu email y te avisamos cuando abramos la aplicación avanzada: técnicas de memoria, seguimiento de fallos, comunidad y coach IA.</p>
    <p class="mb-6 text-center text-xs text-trust">Recibe tu plan de mejora de memoria cuando lancemos.</p>
    <form id="results-waitlist" class="space-y-4">
      <input type="email" name="email" required placeholder="tu@email.com" class="input-field" />
      <input type="hidden" name="oposicion" value="Auxiliar AGE C2" />
      <input type="text" name="website" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true" />
      <label class="flex items-start gap-2 text-xs text-muted">
        <input type="checkbox" name="consent" required class="mt-1 accent-trust" />
        Acepto la <a href="/privacidad.html" class="text-trust underline">política de privacidad</a>
      </label>
      <button type="submit" class="btn-primary w-full">Reservar acceso anticipado</button>
      <p data-waitlist-status class="text-center text-sm"></p>
    </form>
    <div class="mt-4 flex justify-center gap-4">
      <button id="retry-exam" class="btn-secondary text-sm">Repetir examen</button>
      <a href="/" class="btn-secondary text-sm">Volver al inicio</a>
    </div>
  `;
  app.appendChild(cta);

  const form = document.getElementById("results-waitlist");
  if (form instanceof HTMLFormElement) {
    bindWaitlistForm(form, {
      examId: exam.id,
      score: results.score,
      correctCount: results.correct,
    });
  }

  document.getElementById("retry-exam")?.addEventListener("click", () => {
    state.index = 0;
    state.answers = {};
    state.marked = new Set();
    state.waitlistPromptsShown = new Set();
    state.startTime = Date.now();
    renderQuiz();
  });
}

async function init() {
  const catalog = await loadCatalog();
  renderPicker(catalog);
}

init();
