# PROGRESS.md — Higgy

Living status log. Newest session on top. Tick boxes as things land.

## Roadmap

### Phase 0 — Setup
- [x] Repo created, git initialised
- [x] `CLAUDE.md`, `PROGRESS.md`, `README.md`, `.gitignore`, `.env.example`
- [ ] Scaffold Next.js + TypeScript + Tailwind
- [ ] Get OpenRouter API key, put in `.env.local`

### Phase 1 — Prompt studio (text only)
- [ ] Studio page: prompt box, aspect ratio, preset picker
- [ ] `src/config/models.ts` with free model IDs
- [ ] Provider interface in `src/lib/providers/`
- [ ] OpenRouter provider + "Enhance prompt" API route
- [ ] Fallback to second free model on 429/5xx

### Phase 2 — Image generation
- [ ] Pick + verify a free image provider
- [ ] Image provider implementation + `/api/generate` route
- [ ] Show result, download button
- [ ] Presets inject prompt fragments (our own preset names)

### Phase 3 — Gallery
- [ ] Save generations (prompt, preset, provider, model, seed, file)
- [ ] Gallery page with history, re-run, delete

### Phase 4 — Polish
- [ ] Cinematic dark UI pass
- [ ] Loading states, errors, rate-limit messages
- [ ] Deploy (Vercel or similar)

### Phase 5 — Video (stretch)
- [ ] Research free/cheap video providers
- [ ] Image-to-video flow

## Session log

### 2026-12-19
- Created project, git repo, `CLAUDE.md` and `PROGRESS.md`.
- Decided stack: Next.js App Router + TS + Tailwind, server-side AI calls, free-first providers behind one interface.
- **Next:** scaffold Next.js app, then Phase 1.
- **Open questions:** which free image provider works best right now; local vs hosted storage.
