// Growth-tier: opt-in member email capture + referral click events.
// Emails are stored ONLY with explicit consent. No email is ever sent to the AI provider.
let getStore = null;
try { ({ getStore } = require("@netlify/blobs")); } catch (e) {}

const ALLOWED_ORIGIN = /^https:\/\/((www\.)?smartbell\.fit|[a-z0-9-]+--profound-zuccutto-e208c1\.netlify\.app|profound-zuccutto-e208c1\.netlify\.app)$/i;
const clamp = (s, n) => String(s == null ? "" : s).slice(0, n);
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

exports.handler = async (event) => {
  const json = (c, b) => ({ statusCode: c, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
  try {
    if (event.httpMethod !== "POST") return json(405, { error: "method" });
    const origin = event.headers.origin || event.headers.Origin || "";
    if (!ALLOWED_ORIGIN.test(origin)) return json(403, { error: "forbidden" });
    if ((event.body || "").length > 3000) return json(413, { error: "too_large" });

    const b = JSON.parse(event.body || "{}");
    const gym = clamp(b.gym, 40);
    if (!gym) return json(400, { error: "no_gym" });
    if (!getStore) return json(200, { ok: true, stored: false });

    // Referral / usage event (no PII)
    if (b.event) {
      const store = getStore("events");
      await store.setJSON(`${gym}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, {
        ts: new Date().toISOString(), gym, event: clamp(b.event, 40), goal: clamp(b.goal, 20)
      });
      return json(200, { ok: true });
    }

    // Lead capture — requires explicit consent
    const email = clamp(b.email, 120).toLowerCase();
    if (!EMAIL.test(email)) return json(400, { error: "bad_email" });
    if (b.consent !== true) return json(400, { error: "no_consent" });

    const store = getStore("leads");
    await store.setJSON(`${gym}/${email}`, {
      ts: new Date().toISOString(), gym, email,
      firstName: clamp(b.name, 40), goal: clamp(b.goal, 20), days: parseInt(b.days) || null,
      consent: true, consentText: "Email me my plan and let the gym contact me about training and offers."
    });
    return json(200, { ok: true });
  } catch (e) {
    return json(500, { error: "server" });
  }
};
