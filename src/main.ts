import "./styles.css";
import { bindWaitlistForm } from "./waitlist";

document.addEventListener("DOMContentLoaded", () => {
  // Full waitlist form (bottom of page)
  const form = document.getElementById("waitlist-form");
  if (form instanceof HTMLFormElement) {
    bindWaitlistForm(form);
  }

  // Hero inline email capture
  const heroForm = document.getElementById("hero-waitlist");
  if (heroForm instanceof HTMLFormElement) {
    const statusEl = heroForm.querySelector<HTMLElement>("[data-hero-status]");
    heroForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = (heroForm.querySelector<HTMLInputElement>("#hero-email")?.value ?? "").trim();
      if (!email) return;
      const submitBtn = heroForm.querySelector<HTMLButtonElement>("button[type=submit]");
      if (submitBtn) submitBtn.disabled = true;
      if (statusEl) { statusEl.textContent = "Enviando..."; statusEl.className = "mt-2 text-xs text-muted"; }
      const result = await submitWaitlist({ email, oposicion: "Auxiliar AGE C2", consent: true, website: "" });
      if (statusEl) {
        statusEl.textContent = result.ok ? "✅ " + result.message : "❌ " + result.message;
        statusEl.className = result.ok ? "mt-2 text-xs text-green-700 font-semibold" : "mt-2 text-xs text-red-600";
      }
      if (result.ok) heroForm.reset();
      if (submitBtn) submitBtn.disabled = false;
    });
  }

  const year = new Date().getFullYear();
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = String(year);
  });
});
