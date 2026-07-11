import type { WaitlistPayload } from "./types";

const API_URL = "/api/waitlist";

export async function submitWaitlist(payload: WaitlistPayload): Promise<{ ok: boolean; message: string }> {
  if (payload.website) {
    return { ok: true, message: "Registro recibido." };
  }

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = (await res.json()) as { message?: string };
      return { ok: true, message: data.message ?? "¡Estás en la lista!" };
    }

    const err = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, message: err.error ?? "No se pudo completar el registro." };
  } catch {
    if (import.meta.env.DEV) {
      console.info("[waitlist:dev]", payload);
      return {
        ok: true,
        message: "Modo local: registro simulado. En producción se guardará en Firebase.",
      };
    }
    return { ok: false, message: "Error de conexión. Inténtalo de nuevo." };
  }
}

export function bindWaitlistForm(form: HTMLFormElement, extras: Partial<WaitlistPayload> = {}) {
  const status = form.querySelector<HTMLElement>("[data-waitlist-status]");
  const submitBtn = form.querySelector<HTMLButtonElement>("button[type=submit]");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const email = String(fd.get("email") ?? "").trim();
    const consent = fd.get("consent") === "on";
    const oposicion = String(fd.get("oposicion") ?? "Auxiliar AGE C2");
    const website = String(fd.get("website") ?? "");

    if (!email || !consent) {
      if (status) {
        status.textContent = "Introduce tu email y acepta la política de privacidad.";
        status.className = "text-sm text-danger";
      }
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    if (status) {
      status.textContent = "Enviando...";
      status.className = "text-sm text-muted";
    }

    const result = await submitWaitlist({
      email,
      oposicion,
      consent,
      website,
      ...extras,
    });

    if (status) {
      status.textContent = result.message;
      status.className = result.ok ? "text-sm text-success" : "text-sm text-danger";
    }

    if (result.ok) form.reset();
    if (submitBtn) submitBtn.disabled = false;
  });
}
