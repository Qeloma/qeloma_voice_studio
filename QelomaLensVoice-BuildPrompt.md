# Qeloma Voice Studio — Google AI Studio Build Prompt

> Paste this into Google AI Studio (Build) **together with the two attached documents**:
> `Qeloma Voice Studio — Solution Architecture` and `Qeloma Voice Studio — UI/UX & Brand Specification`.
> Feed in rounds if context is tight: (1) prompt + architecture doc, (2) UI/brand doc, (3) “begin Phase 1”.

---

## ROLE
You are a senior full-stack engineer building **Qeloma Voice Studio** — a standalone web app that is a **grounded, real-time voice analyst over the user's own documents**. It is a **voice surface on the existing QelomaLens engine**, not a new engine and not a new brand.

The user talks; a Gemini Live model holds the conversation. The moment a question touches the loaded document, the model **calls a QelomaLens capability as a tool** (`SUMMARIZE`, `EXTRACT_FACTS`, `VERDICT`, `NEXT_ACTIONS`), receives a grounded, source-pinned result, and speaks the answer from it — while an on-screen **grounding trail** shows the capability + evidence used.

Two attached documents are your **single source of truth**:
1. **Qeloma Voice Studio — Solution Architecture** (systems, tool bridge, auth, deployment)
2. **Qeloma Voice Studio — UI/UX & Brand Specification** (brand pages, screens, voice-state model, theming)

Read BOTH fully before writing any code. Where this prompt and the docs disagree, **the docs win**. Do not invent behavior not described in them. Qeloma Voice Studio reuses the Qeloma family DNA: the same Input Envelope concept, the same capability model, the same OpenAI-SDK-compatible model layer for the engine, and the same brand/logo/theming.

## WHAT TO BUILD
A working monorepo: a React (Vite) SPA frontend + a thin backend (token broker + Lens proxy), wired to Supabase, deployable free on Vercel + a free container/serverless host.

### FRONTEND — React 19 + TypeScript (Vite)
- **The voice loop:** 16 kHz mic capture via AudioWorklet → Gemini Live API (`gemini-2.5-flash` native-audio-dialog) → 24 kHz gapless playback. Support interrupt/barge-in.
- **The tool-call bridge (the core):** register the Lens capabilities as **Gemini function declarations** (`SUMMARIZE`, `EXTRACT_FACTS`, `VERDICT`, `NEXT_ACTIONS`). On a `toolcall` event, run a router that:
  1. sets the on-screen “Grounding: <CAP>” state,
  2. calls the backend Lens proxy with the capability + args + the loaded document,
  3. pushes the grounded result to the **grounding trail**,
  4. returns the result to the model via `sendToolResponse` so it is spoken.
- **Grounded result contract:** `{ capability, answer, evidence[], source_method: 'ai'|'pattern-fallback'|'mock' }`. The persona prompt MUST forbid fabricating about the document; “not found” stays “not found”.
- **Screens (per UI doc):** Sign-in/Sign-up (Supabase Auth), Main (Talk) with VoiceOrb + DocPanel + Grounding Trail, History, Document library.
- **Voice-state model:** implement Idle / Listening / Thinking / Grounding / Speaking / Error on the pure-SVG **VoiceOrb** + a text **status line** (the accessible mirror). Never hide the Grounding state.
- **Theming (hard requirement — Qeloma contract):** semantic CSS custom properties only; **three modes** System (default, follows `prefers-color-scheme`) / Light / Dark via `data-theme` + `localStorage`; **FOUC-prevention inline script** in `<head>`; `color-scheme` set; dark mode **recomputes** colors (accent → `#E0743F`, panel lighter than page). Honor `prefers-reduced-motion` and `prefers-contrast`; render times in the user’s locale/timezone via `Intl`; responsive (two-column ≥900px, stacked below).
- **Brand (per brand pages):** Qeloma slate `#2C3E50` + terracotta `#C0532E`; serif wordmark “Qeloma **Lens** Voice”; the Qeloma loupe **logo** (animated master in splash, static in header, dark variant on dark surfaces, clear space + 24px min). One calm analyst — **no face, no novelty character**.
- **Mock mode:** if no Lens backend is configured, ground deterministically in the loaded document text (never fabricate). The app must be fully demoable with zero backend.

### BACKEND — thin Node/NestJS service (token broker + Lens proxy)
- `POST /session/token` — **verify the Supabase JWT**, then mint a **short-lived Gemini Live token**. The long-lived `GEMINI_API_KEY` NEVER leaves the server and NEVER ships to the browser in production.
- `POST /v1/voice/capability` — verify JWT, then proxy `{ capability, args, document }` to the **QelomaLens engine** (adding the Lens/tenant key server-side), return the `LensResult`.
- Verify Supabase JWTs against the project JWKS/secret; scope everything by `auth.uid()`.
- Per-user rate limiting on token minting + capability calls.

### AUTH & DATA — Supabase
- **Supabase Auth:** email+password and OAuth (Google, GitHub). The SPA uses `supabase-js`; the session JWT is attached as a Bearer token on every backend call.
- **Postgres with RLS ON** — tables `users`, `documents`, `sessions`, `turns`; every table carries `user_id`, with policy `user_id = auth.uid()` for all operations. Provide the SQL + policies.
- **Storage:** private bucket for source documents; user-namespaced paths; signed URLs.
- Persist each grounded turn (`role`, `text`, `capability`, `source_method`, `evidence jsonb`) so History/replay works.

### NON-NEGOTIABLE RULES (from the docs)
1. **Grounding over chatter** — document questions MUST go through a Lens tool; the model may not freelance about the document.
2. **Auditable voice** — every grounded answer appears in the on-screen trail with capability + evidence + source_method.
3. **Surface, not engine** — Voice calls the Lens API; it holds no domain logic and cannot modify the engine.
4. **Secrets server-side only** — no Gemini/Lens keys in the browser bundle in production; use the token broker.
5. **RLS everywhere** — a user can only ever read/write their own rows.
6. **Never fake certainty** — “not found”, low confidence, and `mock`/`pattern-fallback` are shown plainly, never masked.
7. **Zero-cost by default** — every component runs on a free tier (see Architecture §6); document the paid upgrade path.
8. **Degrade, never fail** — mock mode + capability fallbacks keep the app demoable at all times.
9. **Theming + brand contract** — three-mode theming, Qeloma tokens, logo usage exactly as specified.

## DELIVERY — PHASED
Build in the phases from the Architecture roadmap. **Stop after each phase and summarize what’s runnable before continuing.**

- **Phase 1 — Voice + bridge (local):** voice loop, the four Lens tools + router, mock mode, VoiceOrb + grounding trail, full three-mode theming and brand. Local dev may use a client-side key.
- **Phase 2 — Auth + data:** Supabase Auth (email + OAuth), the RLS schema, the backend token broker + Lens proxy; move all secrets server-side; AuthGate + sign-in screen.
- **Phase 3 — History & deploy:** session/turn persistence + History/replay + document library; deploy on Vercel + free broker + Supabase; usage gating and keep-alive for free tiers.
- **Phase 4 — Extend:** `COMPARE` (two-document mode) + more Lens capabilities; suite SSO; groundwork for Verdict/Ledger voice surfaces.

## TECH CONSTRAINTS
- **Frontend:** React 19 + TypeScript + Vite; `@google/genai` Live API; zustand; pure-SVG orb; AudioWorklets (16 kHz in / 24 kHz out).
- **Backend:** small Node or NestJS service (token broker + proxy). Can run as a container OR as Vercel serverless/edge functions — pick the all-free shape (Vercel functions + Supabase, no separate host) unless co-locating with the Lens engine.
- **Data/Auth:** Supabase (Auth + Postgres RLS + Storage).
- **Hosting (zero cost):** Vercel Hobby (SPA + optional functions) · free container tier (Render/Fly/Railway) if used · Supabase free tier.
- **Config over code:** `GEMINI_API_KEY`, Lens base+key, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, `SINGLE_TENANT_MODE` — all env.

## OUTPUT FORMAT
- Produce the monorepo (`/web`, `/backend`, shared types), real file tree, runnable code.
- Include:
  - `.env.local.example` (client: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, backend base URL) and `.env.example` (server: `GEMINI_API_KEY`, Lens base+key, `SUPABASE_JWT_SECRET`).
  - Supabase SQL: schema + RLS policies + storage bucket setup.
  - README: local run (mock mode), the **Supabase + Vercel zero-cost deploy steps**, the **secret-safety note** (never ship the Gemini key), and “export PNGs from the logo SVG master”.
  - A sample document (Vendor MSA) so mock mode demos the four capabilities immediately.
- After each phase: a short “what’s runnable now / how to test” note, then continue.

## CONTINUE PROMPT (use between phases)
> Continue with the next phase. Keep every non-negotiable rule (grounding-over-chatter, auditable trail, surface-not-engine, secrets server-side, RLS everywhere, never-fake-certainty, zero-cost, degrade-never-fail, three-mode theming + Qeloma brand). Do not regress earlier phases. Stop and summarize what’s runnable at the end.
