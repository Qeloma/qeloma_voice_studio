# Qeloma Voice Studio

A grounded, real-time **voice analyst** over your own documents — the first *voice surface* on the Qeloma suite.

Unlike a personality chatbot, the Qeloma analyst never guesses about your document. When you ask something, the Gemini Live model calls a **QelomaLens capability as a tool** (`SUMMARIZE`, `EXTRACT_FACTS`, `VERDICT`, `NEXT_ACTIONS`), gets a grounded result back, and speaks the answer — while the on-screen **grounding trail** shows the capability + source it used.

## Why this exists
Every Live API demo is a talking character. This turns the same audio+Live transport into something useful: **a voice you can point at a contract, SLA, or policy that answers from the actual text.** It reuses the Qeloma engine, brand, tokens, three-mode theming contract, and logo — one more surface, not a new brand.

## Run locally
**Prereqs:** Node.js 18+

1. `npm install`
2. Copy `.env.local.example` → `.env.local` (client-safe vars) and `.env.example` → `.env` (server-only vars).
   - Leave `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` blank to run in **demo mode**: voice + grounding work fully; sign-in, History, and the document library are disabled.
   - Leave `QELOMA_API_BASE` blank to run the Lens proxy in **mock mode** (fully demoable, grounded in the loaded text, never fabricates).
   - You still need *some* Gemini key for the voice transport itself, either:
     - `GEMINI_API_KEY` in `.env` — the backend mints short-lived tokens from it (the real, production-shaped path), or
     - `VITE_DEV_GEMINI_API_KEY` in `.env.local` — a raw key inlined into the browser bundle, **local dev only, never deploy with this set.**
3. `npm run dev` — runs the Vite dev server and the backend broker together as one command (two processes, proxied as one origin at `localhost:5173`).

## How it works
- `src/lib/live-client.ts` — Gemini Live API wrapper (audio + tool-call + transcript events).
- `src/lib/audio-recorder.ts` / `audio-streamer.ts` / `worklets/` — 16kHz mic capture, 24kHz playback.
- `src/lib/lens-capabilities.ts` — the Lens capabilities exposed to the model as function declarations. **This is the bridge.**
- `src/lib/lens-client.ts` — calls our own backend's Lens proxy over `/v1/voice/capability`; holds no keys itself.
- `src/lib/session-token.ts` — fetches a short-lived Gemini Live token from the backend broker over `/v1/session/token`.
- `src/lib/persistence.ts` — Supabase-backed sessions/turns/documents, used by History and the library.
- `src/lib/use-voice-session.ts` — orchestrates mic → model → tool call → Lens → spoken answer → persistence.
- `src/server/` — the thin backend: token broker (`gemini-token.ts`) + Lens proxy (`voice-capability.ts`, `mock-capability.ts`) + Supabase JWT verification (`supabase-admin.ts`), wired up in `app.ts`. Shared between local dev (`dev-server.ts`) and the Vercel serverless entrypoint (`../api/index.ts`).
- `src/components/AuthGate.tsx` + `AuthScreen.tsx` — Supabase Auth (email + Google/GitHub OAuth); degrades to a demo banner when no Supabase project is configured.
- `src/components/History.tsx` / `DocumentLibrary.tsx` — past sessions replayed as trail cards; saved documents you can re-activate.
- `src/index.css` + `index.html` — the Qeloma theming contract (System/Light/Dark, FOUC-prevention, browser-adaptive) + brand assets (logo, favicons, manifest).

## Deploying (zero-cost: Supabase Free + Vercel Hobby)

### 1. Create the Supabase project
1. Sign in at [supabase.com/dashboard](https://supabase.com/dashboard) and create a new project (Free tier).
2. Push the schema in `supabase/migrations/`:
   ```bash
   npm i -g supabase
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
   This creates `users`, `documents`, `sessions`, `turns`, their RLS policies, the auto-profile trigger, and the private `documents` storage bucket.
3. In **Project Settings → API**, copy:
   - **Project URL** → `SUPABASE_URL` (server) / `VITE_SUPABASE_URL` (client)
   - **anon public key** → `VITE_SUPABASE_ANON_KEY` (safe to expose — RLS is the real gate)
   - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY` (server-only, never in a `VITE_*` var)
4. In **Authentication → Providers**, enable Email, and Google/GitHub if you want OAuth sign-in.
5. Once you have a Vercel URL (step 2 below), set **Authentication → URL Configuration → Site URL** and **Redirect URLs** to it — otherwise OAuth/magic-link redirects point at `localhost`.

### 2. Deploy to Vercel
1. Push this repo to GitHub, then import it at [vercel.com/new](https://vercel.com/new). `vercel.json` supplies the build command, output directory, and the `/v1` + `/health` rewrites to `api/index.ts`.
2. Add environment variables in **Project Settings → Environment Variables**:

   | Variable | Value | Notes |
   |---|---|---|
   | `GEMINI_API_KEY` | from [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | server-only |
   | `SUPABASE_URL` | from step 1.3 | server-only |
   | `SUPABASE_SERVICE_ROLE_KEY` | from step 1.3 | server-only, keep secret |
   | `VITE_SUPABASE_URL` | same value as `SUPABASE_URL` | duplicated under `VITE_` so Vite inlines it client-side |
   | `VITE_SUPABASE_ANON_KEY` | from step 1.3 | safe to expose |
   | `QELOMA_API_BASE` / `QELOMA_API_KEY` | your Lens engine, if you have one | leave blank to keep mock mode in production |

   **Never set `VITE_DEV_GEMINI_API_KEY` on Vercel** — it's a local-dev-only escape hatch that Vite would inline straight into the shipped bundle.
3. Deploy, then go back and set Supabase's Site URL / Redirect URLs (step 1.5) to the real Vercel URL.

### Secret-safety note
`GEMINI_API_KEY` and `QELOMA_API_KEY` are read only inside `src/server/*` and `api/index.ts`. Nothing under `src/lib` or `src/components` imports them, and `vite.config.ts` has no `define` block that could inline them — so a production build cannot ship them to the browser. The only key that *can* reach the browser is `VITE_DEV_GEMINI_API_KEY`, and only if you set it yourself; keep it out of every deployed environment.

## Sample document
`src/components/DocPanel.tsx` bundles a sample Vendor MSA so mock mode demos `SUMMARIZE`, `EXTRACT_FACTS`, `VERDICT`, and `NEXT_ACTIONS` immediately with zero setup — click "Load sample document" on the Talk screen.

## Brand assets
The Qeloma mark ships as light/dark, animated/static SVGs plus a PNG icon set in `Qeloma-logos/`. The app's `public/` folder already has the ones it needs (`qeloma-mark*.svg`, `public/icons/*.png`, `site.webmanifest`). To regenerate or export new PNG sizes from the SVG master, open `Qeloma-logos/qeloma-logo.html` in a browser — it renders the animated master and can export PNGs directly.

## Suite fit
This is a **surface**, not an engine. The same pattern gives QelomaVerdict and QelomaLedger a voice later. The engine never depends on this app.
