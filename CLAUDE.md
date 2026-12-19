# CLAUDE.md — Higgy

Guidance for Claude (and any coding agent) working in this repo. Read this first, then `PROGRESS.md` and `AGENTS.md`.

@AGENTS.md

## What Higgy is

Higgy is a free, open-source cinematic AI image studio inspired by the Higgsfield *workflow*: type an idea, pick a look and a camera shot, generate. Everything runs on **free AI tiers** and the app shows every token it uses.

Higgy is not a copy of Higgsfield's brand. Never use Higgsfield's name, logo, copy, preset names or visual assets in the product.

## Hard rules

- **$0 to run.** Only free models and free tiers. Never add a paid provider or a paid model default without asking.
- **No keys in the repo.** Keys come from the user's browser (Settings, `localStorage`) or the server's `.env.local` (gitignored). Before every commit, scan the diff for `sk-or-`, `sk_`, tokens and account IDs.
- **AI calls with keys run server-side** in `src/app/api/*`. The server never logs, stores or returns a key.
- **Show usage.** Every text or image call logs a `UsageEvent` (`logUsage` in `src/lib/store.ts`) so the Usage page stays truthful. Mark estimated token counts `estimated: true`.

## Stack

Next.js 16 App Router (Cache Components on) · React 19 · TypeScript · Tailwind CSS 4. Node 22+.
Next.js 16 differs from older versions: read `node_modules/next/dist/docs/` before writing Next.js code.

## Providers

| Job | Provider | Where | Notes |
|---|---|---|---|
| Prompt enhance | OpenRouter `:free` models | `src/lib/llm.ts` | Live list from `/api/v1/models`, preferred order in `src/config/models.ts`. Tries up to 3 models, then Pollinations. Key from `x-openrouter-key` header or `OPENROUTER_API_KEY`. |
| Prompt enhance (no key) | Pollinations text GET | `src/lib/llm.ts` | 1 reply / 45 s / IP, 100 a day. Reports no usage, so tokens are estimated. |
| Images (default) | Pollinations classic | `src/lib/image.ts`, `Studio.tsx` | Loaded by `<img>` in the browser (a cross-origin `fetch` is blocked by a Turnstile check). Over the limit it returns a fixed-size notice card, detected by comparing natural size to the requested size, then retried after the 45 s cooldown. |
| Images (fast) | Cloudflare Workers AI `flux-1-schnell` | `src/app/api/image/route.ts` | Square output only. Returns base64, stored in IndexedDB (`src/lib/imagedb.ts`). Creds from `x-cf-account`/`x-cf-token` headers or env. |

Provider limits and endpoints change. Check them live before changing provider code.

## Layout

```
src/app/page.tsx            app shell, tabs (Studio stays mounted while hidden)
src/app/api/enhance         POST idea -> cinematic prompt + usage
src/app/api/models          GET live free OpenRouter models (cached 1h)
src/app/api/key             GET OpenRouter key spend/limit (never echoes the key)
src/app/api/image           POST Cloudflare image generation
src/components/             Studio, ImageCard, Gallery, Usage, SettingsPanel, icons
src/lib/                    llm.ts (server), image.ts, presets.ts, store.ts, imagedb.ts, format.ts, types.ts
src/config/models.ts        provider URLs, preferred free models
```

## Working rules

- Update `PROGRESS.md` at the end of every session: done, next, blockers.
- Small commits, one feature each.
- Before calling something done: `npm run lint`, `npm run build`, and try it in a browser.
- Keep the dark design tokens in `src/app/globals.css`; don't hardcode new colors in components.
