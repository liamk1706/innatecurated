// Records disclaimer/waiver acceptance server-side so it is provable later.
// Stores NO personal identity beyond a first name and coarse context.
let getStore = null;
try { ({ getStore } = require("@netlify/blobs")); } catch (e) { /* blobs unavailable */ }

const ALLOWED_ORIGIN = /^https:\/\/((www\.)?smartbell\.fit|[a-z0-9-]+--profound-zuccutto-e208c1\.netlify\.app|profound-zuccutto-e208c1\.netlify\.app)$/i;
const clamp = (s, n) => String(s == null ? "" : s).slice(0, n);

exports.handler = async (event) => {
  const json = (c, b) => ({ statusCode: c, headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
  try {
    if (event.httpMethod !== "POST") return json(405, { error: "method" });
    const origin = event.headers.origin || event.headers.Origin || "";
    if (!ALLOWED_ORIGIN.test(origin)) return json(403, { error: "forbidden" });
    if ((event.body || "").length > 4000) return json(413, { error: "too_large" });

    let b;
    try { b = JSON.parse(event.body || "{}"); } catch (e) { return json(400, { error: "bad_json" }); }

    const record = {
      ts: new Date().toISOString(),
      gym: clamp(b.gym, 40),
      waiverVersion: clamp(b.waiverVersion, 30),
      firstName: clamp(b.firstName, 40),
      parq: clamp(b.parq, 20),                 // clear | attested
      ageBand: clamp(b.ageBand, 10),
      injuries: (Array.isArray(b.injuries) ? b.injuries : []).slice(0, 8).map(x => clamp(x, 12)),
      ua: clamp(event.headers["user-agent"], 160),
      ipPrefix: clamp((event.headers["x-nf-client-connection-ip"] || "").split(".").slice(0, 2).join("."), 12) // coarse, not identifying
    };
    if (!record.waiverVersion) return json(400, { error: "no_version" });

    if (!getStore) return json(200, { ok: true, stored: false });
    const store = getStore("waivers");
    const key = `${record.ts}-${Math.random().toString(36).slice(2, 8)}`;
    await store.setJSON(key, record);
    return json(200, { ok: true, id: key });
  } catch (e) {
    console.log(JSON.stringify({ err: "waiver", msg: clamp(e && e.message, 120) }));
    return json(500, { error: "server" });
  }
};
