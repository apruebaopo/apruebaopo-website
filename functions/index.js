const { onRequest } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();
const db = getFirestore();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

exports.waitlist = onRequest({ cors: true, maxInstances: 10 }, async (req, res) => {
  if (req.method === "OPTIONS") {
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).send("");
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body ?? {};
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  const oposicion = String(body.oposicion ?? "Auxiliar AGE C2").trim();
  const consent = Boolean(body.consent);
  const website = String(body.website ?? "").trim();

  if (website) {
    return res.status(200).json({ message: "OK" });
  }

  if (!email || !EMAIL_RE.test(email)) {
    return res.status(400).json({ error: "Email no válido." });
  }

  if (!consent) {
    return res.status(400).json({ error: "Debes aceptar la política de privacidad." });
  }

  try {
    const doc = {
      email,
      oposicion,
      consent,
      examId: body.examId ?? null,
      score: typeof body.score === "number" ? body.score : null,
      correctCount: typeof body.correctCount === "number" ? body.correctCount : null,
      createdAt: FieldValue.serverTimestamp(),
      source: "apruebaopo-marketing-site",
    };

    await db.collection("waitlist_leads").add(doc);

    return res.status(200).json({
      message: "¡Estás en la lista! Te avisaremos cuando abramos el acceso completo.",
    });
  } catch (err) {
    console.error("waitlist error", err);
    return res.status(500).json({ error: "Error interno. Inténtalo más tarde." });
  }
});
