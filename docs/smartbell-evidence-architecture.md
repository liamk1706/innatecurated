# SmartBell Evidence-Based Coaching Architecture

**Version 1.0 — July 2026**
Companion file: `smartbell-evidence-rules.json` (the machine-readable ruleset; every number in this document lives there with source IDs).

---

## 0. Governing principles

1. **The AI never invents training recommendations.** Every number (sets, reps, RIR, rest, deload timing) is selected from the evidence ruleset by deterministic code. Claude's job is to explain, personalize phrasing, and converse — not to originate prescriptions.
2. **Every recommendation is traceable.** Each rule carries source IDs pointing to a citation registry, plus an evidence grade (A/B/C).
3. **Hierarchy of evidence.** Meta-analyses, systematic reviews, position stands, and consensus statements populate the ruleset. Individual studies only appear when nothing higher exists, and are graded accordingly.
4. **Conflicts are explained, not hidden.** Rules carry a `tradeoff` field. When user context makes two rules pull in different directions, the engine surfaces both and states the compromise it chose.
5. **Personalization stays inside the guardrails.** User inputs select *among* rules and positions *within* ranges. Nothing the user says can push a prescription outside the matched rule's min/max — the engine clamps.

---

## 1. Architecture: five layers

```
┌────────────────────┐
│ 1. QUESTIONNAIRE   │  structured intake → user profile object
└─────────┬──────────┘
          ▼
┌────────────────────┐     ┌──────────────────────┐
│ 2. DECISION ENGINE │◄────│ 3. EVIDENCE DATABASE │
│ deterministic code │     │ rules + sources JSON │
└─────────┬──────────┘     └──────────┬───────────┘
          ▼                           │
   plan object (all numbers fixed)    │
          ▼                           ▼
┌────────────────────┐     ┌──────────────────────┐
│ 5. CLAUDE LAYER    │◄────│ 4. RETRIEVAL (RAG)   │
│ explain/personalize│     │ evidence cards for   │
│ converse, never    │     │ the current question │
│ originate numbers  │     └──────────────────────┘
└────────────────────┘
```

### Layer 1 — User questionnaire
Produces a typed profile object. Current quiz already captures most of it; two additions are required to drive the full ruleset:

| Input | Status | Drives |
|---|---|---|
| Goal (primary + extras) | ✅ live | volume, reps, RIR, rest, cardio, progression |
| Experience level | ✅ live | volume, intensity, progression model, deload policy, exercise pool |
| Days/week (1–7) | ✅ live | frequency, split selection, volume distribution |
| Session minutes | ✅ live | exercises/session, rest feasibility, volume cap |
| Injury flags (8 regions) | ✅ live | exclusions, substitutions, intensity caps, referral triggers |
| Equipment (per gym) | ✅ live | selection, substitutions |
| **Age band** (<40 / 40–59 / 60+) | ⚠️ add one question | older-adult rules, progression rate, power work, protein |
| **Recovery score** (sleep hrs + stress 1–5) | ⚠️ add one question | volume modifier (−20–30% when poor), deload triggers |

### Layer 2 — Decision engine
Deterministic code (the evolution of the current `generatePlan`). Algorithm:

1. Load profile → for each training variable, collect matching rules from the evidence DB (`conditions` match), pick highest `priority`.
2. Clamp every computed value to the matched rule's min/max.
3. Resolve cross-variable constraints in this order: **safety (injury/age) → time budget → goal specificity → preference**. Safety rules always win; when time budget forces a compromise (e.g., 30-min sessions can't fit 5-min rests), apply the rule's stated fallback strategy (supersets) rather than silently violating the range.
4. Emit a **plan object** in which every number carries the `rule_id` + `source_ids` that produced it. This provenance rides along to Layer 5 so the coach can answer "why?" with citations.
5. Conflict example the engine must handle explicitly: *fat-loss goal (short rests for density) + strength extra (long rests)* → keep compounds ≥2 min (strength rule outranks density preference on compounds), allow 30–60 s only on isolation, and record the tradeoff note for the coach to relay.

### Layer 3 — Evidence database
`smartbell-evidence-rules.json`. Three sections:
- `sources` — citation registry (~25 entries: meta-analyses, position stands, consensus statements, each with type/year/topic).
- `variables` — one entry per training variable: unit, grade, rationale, tradeoff, prioritized rules, default.
- `user_inputs` — the contract between questionnaire and engine.

Maintenance workflow: quarterly literature check → edit JSON → bump version → run the automated plan-integrity test suite (already exists: thousands of generated plans validated per build) → deploy. The ruleset is versioned so any member's plan can be traced to the ruleset version that produced it.

### Layer 4 — Retrieval (RAG)
Two retrieval modes, both cheap at this corpus size:

- **Plan generation:** no retrieval needed — the engine reads the ruleset directly (keyed lookup beats embeddings for structured rules).
- **Coach Q&A:** each `variables` entry doubles as an *evidence card* (rationale + tradeoff + citations). At question time, retrieve the 2–4 relevant cards and inject them into Claude's system prompt alongside the member's plan provenance. With ~20–30 cards, tag/keyword retrieval is sufficient today (goal terms, variable names, injury terms map to card tags); swap in embedding search (precomputed vectors, cosine in the Netlify function) only if the corpus grows past ~100 cards. This keeps the whole stack serverless and static-friendly.

### Layer 5 — Claude generation layer
Claude receives: member profile, the engine's plan object **with provenance**, retrieved evidence cards, and hard instructions:

- Explain and personalize using ONLY the provided plan numbers and evidence cards.
- When asked "why," cite the card ("multiple meta-analyses, including a 2025 meta-regression of 67 studies…").
- When asked for something outside the cards, say the evidence base doesn't cover it and refer to gym staff — never improvise a prescription.
- Plan changes still flow through the existing tag system → decision engine re-runs → numbers stay inside rules. Claude *requests* changes; the engine *makes* them. This is already how the live product works — the tags are the API between Claude and the engine.

---

## 2. The seventeen variables — evidence, rationale, inputs, defaults

Full structured rules for each are in the JSON; this section is the human-readable summary. Grades: **A** = converging meta-analytic/position-stand evidence · **B** = meta-analytic but uncertain magnitude · **C** = consensus/default, flagged as such.

### 2.1 Weekly volume — Grade A
**Evidence:** The 2025 Pelland et al. meta-regression (67 studies, ~2,000 subjects) plus Schoenfeld 2017: hypertrophy and strength rise with weekly sets with clear diminishing returns; strength plateaus much earlier than hypertrophy; per-session productive volume caps around ~11 fractional sets/muscle.
**Why the rule exists:** volume is the primary hypertrophy dose; too little under-stimulates, too much costs recovery for shrinking returns.
**Inputs:** experience, goal, age band, recovery score. **Defaults:** beginner 8, intermediate 12, advanced 16 hard sets/muscle/week; strength goal 9; 60+ population 6.

### 2.2 Training frequency — Grade A
**Evidence:** Schoenfeld 2016/2019 + Pelland 2025: volume-equated frequency barely matters for hypertrophy; it's a distribution tool. Strength benefits from more frequent practice of the specific lift (Grgic 2018), with diminishing returns.
**Why:** ≥2×/muscle/week exists to keep per-session volume in the productive zone, not because frequency is magic.
**Inputs:** weekly sets, goal, days available. **Default:** 2×/muscle/week; 3×/week for main strength lifts.

### 2.3 Rep ranges — Grade A
**Evidence:** Schoenfeld 2017, Lopez 2021: hypertrophy is similar from ~5–30 reps near failure; maximal strength specifically needs ≥~80% 1RM.
**Why:** rep range is chosen for specificity + practicality, not a "hypertrophy zone" myth — but moderate reps are the efficient default.
**Inputs:** goal, exercise type, experience, age. **Defaults:** hypertrophy 6–10 compound / 8–15 isolation; strength 3–6 (beginners 5–8); fat loss 8–15; endurance 15–25; 60+ 8–15 plus optional fast 40–60% power sets.

### 2.4 Intensity (RIR/RPE) — Grade A
**Evidence:** Refalo 2023 + Robinson 2024 meta-regressions: hypertrophy improves modestly approaching failure (benefit lives ~0–5 RIR, drop-off past ~4–5 RIR); strength is broadly RIR-insensitive; grinding to failure isn't required (Grgic 2022).
**Why:** effort must be high enough to count a set as "hard," but failure adds fatigue without proportional gain — and beginners can't estimate RIR accurately.
**Inputs:** experience, goal, injury flags, age. **Defaults:** beginners 2–4 RIR; hypertrophy 0–3 (typically 1–2); strength 2–4 on heavy work; failure permitted only on final isolation sets.

### 2.5 Rest intervals — Grade B
**Evidence:** Grgic 2018 reviews: ≥2 min beats ≤60 s for strength/hypertrophy on compounds; short rests acceptable for isolation and conditioning goals.
**Why:** rest preserves per-set performance; volume-load drives adaptation.
**Inputs:** exercise type, goal, session time. **Defaults:** compounds 2–3 min (strength 3–5), isolation 60–90 s, fat-loss/endurance isolation 30–60 s; time-crunched sessions use antagonist supersets rather than cutting compound rest.

### 2.6 Exercise selection — Grade B
**Evidence:** ACSM progression position stand; ROM/lengthened-position review (Kassiano 2023). No meta-analysis ranks individual exercises; machines vs free weights are equivalent for hypertrophy when matched for effort.
**Why:** the rule is structural: compound-first order, movement-pattern coverage, full ROM, equipment- and injury-legal.
**Inputs:** equipment, injuries, experience (machine bias for novices), mobility goal (ROM bias). **Default:** compound-first, pattern-complete. *(This is what the app's engine already enforces.)*

### 2.7 Progressive overload — Grade A
**Evidence:** ACSM position stand; Plotkin 2022 (load vs rep progression equivalent); Williams 2017 (periodization beats none for trained lifters' strength).
**Why:** progression is the adaptation driver; the model just needs to be explicit and increment-sized to the trainee.
**Inputs:** experience, age. **Defaults:** beginner linear (+smallest increment/session), intermediate double progression, advanced block/undulating; 60+ progress reps before load at half increments.

### 2.8 Deload timing — Grade C (honestly labeled)
**Evidence:** thin — Coleman 2024 RCT found similar gains with/without a scheduled deload; Bell 2023 Delphi consensus supports ~1 week reduced volume every 4–8 weeks or reactively.
**Why the default exists anyway:** fatigue masking progress is a real coaching problem; a reactive rule with a scheduled safety net is the conservative default under uncertainty.
**Inputs:** experience, recovery score, performance trend. **Defaults:** beginners reactive-only; intermediates every ~6 weeks; advanced every ~5; prescription = 1 week at ~50% sets, −10–20% load, RIR 3–5.

### 2.9 Exercise substitutions — Grade C (mechanistic)
**Evidence:** extrapolated from exercise-equivalence findings.
**Rule:** substitute = same primary muscle, same movement pattern preferred, equipment-legal, injury-safe, inherits the slot's scheme. *(Live in the product; the one upgrade the JSON flags is adding movement-pattern tags to the exercise DB.)*
**Default:** the coach's current swap behavior.

### 2.10 Recovery recommendations — Grade A (sleep/protein), C (soreness heuristics)
**Evidence:** Walsh 2021 consensus (sleep 7–9 h); Morton 2018 meta (protein ~1.6 g/kg/day, upper CI 2.2); Helms 2014 (2.3–3.1 g/kg FFM in a deficit).
**Inputs:** goal (deficit raises protein), age (60+ trends higher), recovery score. **Defaults:** 7–9 h sleep; 1.6–2.2 g/kg protein; ≥48 h between hard sessions per muscle; >72 h soreness → −30% next-session volume for that muscle.

### 2.11 Beginner / intermediate / advanced programming — Grade A
**Evidence:** ACSM; Williams 2017; volume dose-response by training status.
**Profiles (full table in JSON):** beginner = full-body 2–3×, low volume, RIR 2–4, linear progression, simple exercise pool, reactive deloads. Intermediate = 3–4 days, middle volume, double progression. Advanced = 4–6 days, high volume, periodized blocks, planned failure only on isolation.
**Default when unknown:** treat as beginner (safest error direction).

### 2.12 Fat loss — Grade A
**Evidence:** Sardeli 2018 (RT preserves lean mass in deficit), Helms 2014 (protein), Schumann 2022 (concurrent cardio compatible).
**Why:** the deficit does the fat loss; training's job is muscle retention.
**Prescription:** loads stay challenging (8–15 reps, RIR 1–3), volume 8–12 sets/muscle, cardio 2–4×15–30 min, protein 2.0–2.7 g/kg, deficit pace 0.5–1%/week. **Boundary:** the app states principles but does not prescribe calorie targets — that's referred out.

### 2.13 Hypertrophy — Grade A
The volume/frequency/reps/RIR/rest tables *are* the prescription (Pelland 2025, Schoenfeld 2017, Robinson 2024, Grgic 2018). Nothing extra to invent.

### 2.14 Strength — Grade A
**Evidence:** specificity literature + Grgic 2018 frequency + Williams 2017 periodization.
**Prescription:** main lifts 2–3×/week at 3–6 reps ≥80–85% (beginners 5–8), RIR 2–4, rest 3–5 min, hypertrophy-style accessories, periodization once advanced.

### 2.15 General fitness — Grade A
**Evidence:** WHO 2020 guidelines + ACSM.
**Prescription:** the floor is ≥2 resistance days/week (all major muscles, 1–3×8–12) plus 150–300 min moderate aerobic; the app's general-fitness plan exceeds this floor and counts finishers toward the aerobic minutes.

### 2.16 Older adults — Grade A
**Evidence:** NSCA position statement (Fragala 2019) + ICFSR consensus (Izquierdo 2021).
**Why:** intensity is the medicine — token loads waste the anti-sarcopenia effect; power work (moderate load moved fast) preserves function; balance work belongs in-plan.
**Trigger:** requires the new age question. **Prescription:** 2–3 days/week, 4–10 sets/muscle/week, 8–15 reps RIR 2–4, optional 40–60% fast power sets, machine-biased, rep-before-load progression, protein ≥1.2–1.6 g/kg.

### 2.17 Injury modifications — Grade B/C
**Evidence:** pain-monitoring model (Silbernagel/Thomeé: ≤3/10 pain that settles by next morning is acceptable), joint-pattern avoidance is consensus-level.
**Hierarchy (in JSON per joint):** avoid provocative patterns → substitute same-muscle alternatives → pain-monitor → **refer out** on red flags (sharp pain, >5/10, night pain, numbness, worsening trend, or no improvement in 2–3 weeks). The app is explicitly not a medical device; the referral triggers are part of the ruleset.

---

## 3. Conflict-resolution protocol (Principle 4 in practice)

When rules collide, the engine (a) applies the precedence order safety → time → specificity → preference, (b) records which rule won and why, and (c) hands Claude the tradeoff text so the member hears it honestly. Canonical examples encoded in the JSON:

| Conflict | Resolution | Member-facing explanation source |
|---|---|---|
| Fat loss (short rest) vs compound performance | Compounds keep ≥2 min; density work moved to isolation | `rest_intervals.tradeoff` |
| High volume desire vs poor recovery score | Volume −20–30%, flagged Grade C | `weekly_volume.rules` |
| Strength goal vs beginner status | Heavy singles deferred; 5–8 rep technique work | `rep_ranges` gate |
| Muscle goal + mobility extra | Hypertrophy scheme + mobility finishers | goal_extras mechanism (live) |
| Deload: schedule vs evidence thinness | Reactive-first with scheduled fallback, labeled Grade C | `deload.rationale` |

---

## 4. Migration path from today's product

The live app already implements a surprising amount of this: structured engine, equipment/injury/level filters, goal-based schemes, tag-gated plan edits, coach-with-context. The gap analysis:

1. **Now (config change):** align the current `GOALS` schemes to the JSON ranges (they're close; rest values and strength RIR need nudging).
2. **Next deploy:** add the two questionnaire questions (age band, recovery score); wire evidence cards into the coach's system prompt with citations; add provenance IDs to plan objects.
3. **Then:** movement-pattern tags in the exercise DB (better substitutions); deload scheduling surfaced on the dashboard ("Week 6: deload — here's why"); ruleset version stamped on every saved plan.
4. **Ongoing:** quarterly evidence review against the sources registry; version bump + regression suite on every ruleset edit.

*Prepared for SmartBell · liamhkelley1706@gmail.com · sources registry in `smartbell-evidence-rules.json`*
