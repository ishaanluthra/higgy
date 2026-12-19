# CLAUDE.md — Higgy

Guidance for Claude (and any coding agent) working in this repo. Read this first, then `PROGRESS.md`.

## What Higgy is

Higgy is a Higgsfield-style AI creative studio: type a prompt, pick a cinematic preset / camera move / style, get images (and later short videos). The twist: it runs on **free AI tokens** — OpenRouter `:free` models plus other free-tier providers — so it costs nothing to run for personal use.

Higgy is inspired by Higgsfield's *workflow*, not a copy of its brand. Do not use Higgsfield's name, logo, copy, preset names or visual assets in the product.

## Core features (target)

1. **Prompt studio** — text box, aspect ratio, style preset, "enhance prompt" button.
2. **Prompt enhancer** — free LLM on OpenRouter rewrites a short idea into a detailed cinematic prompt (lighting, lens, camera move, mood).
3. **Image generation** — via a free image provider (see Providers).
4. **Presets** — our own named presets (e.g. "Neon Noir", "Golden Hour", "Dolly Zoom") that inject prompt fragments.
5. **Gallery / history** — every generation saved with prompt, preset, model, seed.
6. **Video (stretch)** — image-to-video or text-to-video when a free/cheap provider is wired.

## Stack

- **Next.js (App Router) + TypeScript**, Node 22+ (local: Node 26).
- **Tailwind CSS** for styling. Dark, cinematic UI.
- **AI calls happen server-side only** (route handlers / server actions). API keys never reach the browser.
- Storage: start with local (SQLite or JSON + `public/generations/`); move to hosted DB/blob later.
- Package manager: `npm` unless changed here.

Before writing code against any library (Next.js, OpenRouter SDK, AI SDK, etc.), check current docs — APIs drift. For Next.js, read `node_modules/next/dist/docs/` after install.

## Providers (free-first)

All provider code lives behind one interface in `src/lib/providers/` so providers can be swapped without touching UI.

| Job | Primary | Fallback | Notes |
|---|---|---|---|
| Prompt enhance (text) | OpenRouter, a `:free` model | another `:free` model | OpenAI-compatible API at `https://openrouter.ai/api/v1`. Free models are rate-limited and the list changes — keep model IDs in config, not hardcoded. |
| Image gen | Free image provider (candidates: Pollinations, Hugging Face Inference free tier, Cloudflare Workers AI free tier, OpenRouter image models if any are free) | next provider in list | Verify current free availability before wiring. |
| Video gen | TBD | — | Free video is rare; design the interface now, wire later. |

Rules:
- Model IDs and provider order come from `src/config/models.ts` (or env), never scattered through code.
- Every provider call: timeout, clear error, automatic fallback to next provider on 429/5xx.
- Log which provider + model produced each generation (store it with the result).

## Env vars

Defined in `.env.example`; real values in `.env.local` (gitignored). Never commit keys.

```
OPENROUTER_API_KEY=
HF_TOKEN=
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=
```

## Project layout (planned)

```
src/
  app/                 # Next.js routes (studio, gallery, api/)
  components/          # UI
  lib/providers/       # one file per provider + shared interface
  lib/presets.ts       # preset definitions
  config/models.ts     # model IDs + provider order
PROGRESS.md            # living status log
```

## Working rules

- **Update `PROGRESS.md`** at the end of every work session: what got done, what's next, blockers. Tick boxes, don't delete history.
- Small commits, one feature each, clear messages.
- Keep it runnable: `npm run dev` must work on `main` after every commit.
- Run `npm run lint` and `npm run build` before calling a feature done.
- Don't add paid services or paid model defaults without asking.
