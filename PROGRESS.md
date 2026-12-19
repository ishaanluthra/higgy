# PROGRESS.md — Higgy

Living status log. Newest session on top. Tick boxes as things land.

## Roadmap

### Phase 0 — Setup
- [x] Repo, git, `CLAUDE.md`, `PROGRESS.md`, `.gitignore`, `.env.example`
- [x] Next.js 16 + TypeScript + Tailwind 4 scaffold
- [x] Public GitHub repo, MIT license, README with free-key guide

### Phase 1 — Prompt studio
- [x] Studio: idea, final prompt, looks (10 presets), shots (8), aspect, count, seed lock
- [x] Live free OpenRouter model list (`/api/models`)
- [x] Prompt enhancer with model fallback, then keyless Pollinations fallback
- [x] Bring-your-own key in browser, server `.env` fallback

### Phase 2 — Image generation
- [x] Pollinations (no account) with 45 s cooldown timer and limit-card detection
- [x] Cloudflare Workers AI FLUX schnell (free account), images kept in IndexedDB
- [x] Download, sequential generation

### Phase 3 — Gallery and usage
- [x] Gallery with preset filters, lightbox, copy prompt, reuse, delete
- [x] Usage dashboard: tokens in/out, requests, failures, latency, cost, per-model table, 14-day chart, activity log
- [x] OpenRouter key status (spend, limit, tier)

### Phase 4 — Next
- [x] Verify Cloudflare flow end to end with a real free account
- [x] Verify OpenRouter enhance end to end with a real free key
- [ ] Deploy a live demo (Vercel or Cloudflare Pages) with no server keys
- [ ] Aspect ratios for Cloudflare (crop or another free model)
- [ ] Image-to-image / reference image
- [ ] Video (stretch): look for a free image-to-video tier

## Session log

### 2026-12-19 (3)
- Fixed Cloudflare: flux-1-schnell's input schema now rejects `seed`; removed it. Image generated end to end in the UI (about 2.5 s).
- Fixed OpenRouter: free models are often rate-limited upstream, and reasoning models replied empty at 300 max tokens. Raised to 1500 with `reasoning: {effort: low, exclude: true}`, try up to 5 free models, and skip models that failed in the last 2 minutes. Enhance verified with a real key.
- Added server-side error logging with keys masked.

### 2026-12-19 (2)
- Built the app: studio, gallery, usage, settings, 4 API routes.
- Found that Pollinations' keyless tier is now 1 image / 45 s and 1 text reply / 45 s (100 a day) per IP, and cross-origin `fetch` needs a Turnstile token. Images load through `<img>`; the limit card is detected by size and retried after the cooldown.
- Added Cloudflare Workers AI as the fast free image option.
- Lint and production build pass. In the browser: studio, settings, usage and gallery render; the Pollinations cooldown countdown and limit-card retry work.
- **Blocker:** Pollinations keyless text currently fails upstream ("Invalid model or alias"), and the dev IP kept getting the image limit card after many test calls, so no keyless image was confirmed end to end in this session.
- **Not yet tested with real keys:** OpenRouter enhance and Cloudflare images. Code paths only, built against their documented APIs.

### 2026-12-19 (1)
- Created project, git repo, `CLAUDE.md` and `PROGRESS.md`. Picked the stack.
