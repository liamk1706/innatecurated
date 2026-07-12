# SmartBell

AI workout coaching platform for gyms — every member gets an evidence-based training plan built from their gym's actual equipment, plus an AI coach.

**Live:** https://smartbell.fit · /demo (sales demo) · /flexappeal (Flex Appeal Fitness Center instance)

## Structure
- `index.html` — company landing page
- `demo/index.html` — two-gym sales demo (gym switcher)
- `flexappeal/index.html` — Flex Appeal tenant instance
- `netlify/functions/coach.js` — hardened Claude proxy (server-side prompts, rate limiting, safety rules)
- `netlify.toml`, `_headers` — Netlify + security header config
- `docs/` — evidence ruleset (all training numbers trace here), architecture, security audit

## Architecture notes
- Static, dependency-free front end; deterministic plan engine in-page (`<script id="engine">`), scripted brain (`<script id="brain">`), chat/dashboard UI.
- All LLM prompts are built **server-side** in the function from structured data. Member text is untrusted data, never instructions.
- Training prescriptions come from `docs/smartbell-evidence-rules.json` — the AI explains, it never invents numbers.
- Secrets: `ANTHROPIC_API_KEY` lives only in Netlify env vars.

## Deploying
Netlify auto-deploys from `main`. Production checklist and remaining audit items: `docs/smartbell-security-audit.md`.
