# SmartBell Operations Runbook

## Incident: API key leaked or suspected compromised
1. console.anthropic.com → API Keys → **revoke** the key immediately.
2. Create a new key. Netlify → Project configuration → Environment variables → update `ANTHROPICAPIKEY`.
3. Trigger a redeploy (Netlify → Deploys → Trigger deploy). Env changes need a new deploy.
4. Check Anthropic usage for unexpected spend; contact support if abused.
5. The site keeps working during all of this — the coach falls back to its scripted brain.

## Incident: unexpected API spend / abuse spike
1. Anthropic console → confirm the spend cap is holding (it is your hard stop).
2. Netlify → Logs & metrics → Functions → look for a flood of `coach` invocations.
3. Emergency brake: Netlify → Environment variables → **delete** `ANTHROPICAPIKEY` → redeploy. The coach degrades to the scripted brain (site stays up, zero API cost).
4. Tighten limits: `RATE_MAX` / `DAILY_MAX` in `netlify/functions/coach.js`, then redeploy.

## Incident: site is down
1. Check netlify.com status page and the Deploys tab for a failed deploy.
2. Roll back: Deploys → pick the last good deploy → **Publish deploy**.
3. Source of truth is GitHub (`trueshopper/SmartBell`); worst case, redeploy from `main`.

## Incident: member reports an injury
1. Do not admit fault or speculate; be kind and factual.
2. Preserve evidence: their waiver record (Netlify → Blobs → `waivers` store), the plan, the date.
3. Notify the gym and your insurer promptly. Contact counsel before further communication.
4. Do not modify the evidence ruleset or code in response until counsel advises.

## Routine: key rotation (quarterly)
1. Create a second Anthropic key ("smartbell-coach-B").
2. Update `ANTHROPICAPIKEY` in Netlify → redeploy → verify the coach answers.
3. Revoke the old key. Record the date below.
- Last rotated: ____________

## Routine: monitoring (weekly, 5 minutes)
- Anthropic console → usage (any unexpected spend?)
- Netlify → Functions → coach invocation count + error rate
- Load smartbell.fit/demo, run the quiz, ask the coach one question
- Physically check the QR codes at each gym for tampering (compare against the printed URL)

## Routine: evidence ruleset review (quarterly)
- Re-check the literature for volume/frequency, proximity-to-failure, and older-adult guidance.
- Update `docs/smartbell-evidence-rules.json`, bump its version, re-run tests, redeploy.

## Environment variables (Netlify)
- `ANTHROPICAPIKEY` — Anthropic API key (secret; never in code or git)
- `RL_SALT` — optional; salt for hashing IPs in rate limiting

## Key facts
- Hosting: Netlify (Personal plan) · Domain: Namecheap → Netlify DNS
- Repo: github.com/trueshopper/SmartBell (private) · deploys automatically from `main`
- Waiver acceptances: Netlify Blobs store `waivers`
- No member database exists — member data lives on their own device.
