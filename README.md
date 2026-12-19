# Higgy

**A free, open-source cinematic AI image studio.** Write an idea, pick a look and a camera shot, and generate. Higgy runs entirely on free AI tiers, shows every token it uses, and ships with no API keys.

- 🎬 **Cinematic presets**: Neon Noir, Golden Hour, Blockbuster, 35mm Film, Dreamcore and more
- 🎥 **Shot types**: close-up, wide, low angle, aerial, dutch tilt, macro, over-the-shoulder
- ✨ **AI prompt enhancer**: turns a short idea into a detailed prompt using free LLMs
- 📊 **Usage dashboard**: tokens (input/output), requests, latency, cost and key spend per model
- 🖼️ **Gallery**: history with filters, details, download, copy prompt and reuse
- 🔑 **Bring your own free keys**: stored only in your browser, never in this repo
- 💸 **$0**: uses only free models and free tiers

## How it stays free

| Job | Provider | Account needed? | Free limit |
|---|---|---|---|
| Images (default) | [Pollinations](https://pollinations.ai) | No | 1 image every 45 s per network |
| Images (fast) | [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/), FLUX.1 schnell | Free account | Daily free allowance (10,000 neurons) |
| Prompt enhance | [OpenRouter](https://openrouter.ai) `:free` models | Free account | Rate-limited per key |
| Prompt enhance (no key) | Pollinations text | No | 1 reply every 45 s, 100 a day |

Higgy works with **zero setup**. The free keys below make it faster and more reliable.

## Quick start

Needs [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/ishaanluthra/higgy.git
cd higgy
npm install
npm run dev
```

Open http://localhost:3000. That's it.

## Getting free keys (optional)

You can paste keys into **Settings** in the app (saved only in your browser), or put them in `.env.local` on your server (see below).

### OpenRouter (free text models for the prompt enhancer)

1. Go to [openrouter.ai](https://openrouter.ai) and sign in with Google or GitHub.
2. Open [Settings → Keys](https://openrouter.ai/settings/keys) and click **Create API Key**.
3. Name it `higgy` and create it. You don't need to add a card or credits.
4. Copy the key (it starts with `sk-or-v1-`) and paste it into Higgy's Settings.

Higgy only calls models whose id ends in `:free`, so the key costs nothing. Free models are rate-limited, and Higgy falls back to another free model when one is busy.

### Cloudflare Workers AI (fast free images)

1. Sign up free at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up). No card needed.
2. In the dashboard open **AI → Workers AI** and choose **Use REST API**.
3. Click **Create a Workers AI API Token** and copy the token.
4. Copy the **Account ID** shown on the same page (32 characters).
5. In Higgy open **Settings → Image engine**, pick **Cloudflare Workers AI**, and paste both.

The free plan includes a daily Workers AI allowance. When it runs out, Higgy shows the error. Switch back to Pollinations or wait until the next day.

## Server keys (self-hosting)

Copy `.env.example` to `.env.local` and fill in whatever you have:

```bash
cp .env.example .env.local
```

```env
OPENROUTER_API_KEY=sk-or-v1-...
CLOUDFLARE_ACCOUNT_ID=...
CLOUDFLARE_API_TOKEN=...
```

A key typed in the browser always wins over the server key.

> **Warning:** If you deploy Higgy publicly with server keys set, every visitor uses your free quota. Leave `.env.local` empty on public deployments and let visitors bring their own keys.

`.env.local` is gitignored. Never commit real keys.

## Where your data lives

Everything Higgy remembers stays in your browser: settings and keys in `localStorage`, images from Cloudflare in IndexedDB, and history and usage in `localStorage`. There is no database and no account. Clear it any time from **Settings → Local data**.

Keys you enter go only to this app's own server routes (`/api/enhance`, `/api/key`, `/api/image`), which forward them to OpenRouter or Cloudflare. They are never logged or stored on the server.

## Tech

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4. No paid services, no AI SDK lock-in.

```
src/
  app/            page + API routes (enhance, models, key, image)
  components/     Studio, Gallery, Usage, Settings
  config/models.ts  provider URLs and preferred free models
  lib/            providers (llm.ts, image.ts), presets, browser stores
```

## Scripts

```bash
npm run dev     # start dev server
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint
```

## License

MIT. See [LICENSE](LICENSE).

Higgy is an independent project. It is not affiliated with Higgsfield, Pollinations, OpenRouter or Cloudflare.
