# Deployment guide (Vercel)

MediVox AI is a standard Next.js 16 app: pages and `/api/*` routes run as Vercel serverless functions, `proxy.ts` adds the security policy, and everything personal stays in the user's browser.

## 1. Before you start

- A GitHub repository with this project.
- A Google Gemini API key: https://aistudio.google.com/apikey. In Google AI Studio / Google Cloud, **set a budget or quota limit** for the key.
- Optional but recommended: a free Upstash Redis database (https://upstash.com) for rate limits shared across serverless instances.

## 2. Deploy

1. Sign in to https://vercel.com with GitHub and choose **Add New → Project**, then import the repository.
2. Framework preset: **Next.js** (detected). Build command `npm run build`, output default. Node.js 20 or newer (Project Settings → General → Node.js Version; 22.x recommended).
3. **Environment Variables** (Project Settings → Environment Variables), for Production and Preview:

   | Name | Value | Notes |
   |---|---|---|
   | `GEMINI_API_KEY` | your key | Server-only. Never prefix with `NEXT_PUBLIC_`. |
   | `GEMINI_MODEL` | `gemini-2.5-flash` | optional (this is the default; leave unset); or `gemini-2.5-flash-lite` (cheaper). `gemini-3.8-flash` timed out in testing |
   | `GEMINI_TTS_MODEL` | a Gemini text-to-speech model name | optional: spoken replies for Noor in Urdu/Arabic |
   | `GEMINI_TTS_VOICE` | e.g. `Kore` | optional |
   | `UPSTASH_REDIS_REST_URL` | from Upstash | optional |
   | `UPSTASH_REDIS_REST_TOKEN` | from Upstash | optional, secret |

   Do **not** set `GEMINI_BASE_URL`, `OPENFDA_BASE_URL` or `RATE_LIMIT_SCALE` in production; they exist only for automated tests.
4. Click **Deploy**. Vercel serves the site over HTTPS, which the microphone, service worker and PWA install require.

## 3. After the first deploy

- Open `https://YOUR-APP.vercel.app/api/health`: it should return `{"configured":true}`. Environment variables only apply to deployments made after they were added, so redeploy after changing them.
- Run one medicine check (for example Panadol + Warfarin) and one voice screening with a real microphone.
- Check the headers: `curl -sI https://YOUR-APP.vercel.app/ | grep -iE "content-security|strict-transport"`.
- Install the PWA on a phone (Chrome: menu → Install app; Safari: Share → Add to Home Screen), open it once online, then try it in airplane mode.
- Run Lighthouse: `npx lighthouse https://YOUR-APP.vercel.app --form-factor=mobile --view`.

## 4. Function limits

`/api/check` may call Gemini once per pair plus once per label (up to 21 pairs). It sets `maxDuration = 60` seconds, which works on Vercel's Hobby plan with Fluid compute (the default for new projects). If you see timeouts on very long lists, check fewer medicines at a time or raise the limit on a paid plan.

## 5. Custom domain

Project Settings → Domains → add your domain and follow the DNS steps. HSTS is sent with `preload`; only submit the domain to the HSTS preload list once you are sure every subdomain uses HTTPS.

## 6. CI

`.github/workflows/ci.yml` runs lint, type-check, unit tests, build, the client-bundle key check and the Playwright end-to-end tests (with mocked Gemini and openFDA) on every push and pull request. It needs no secrets. Vercel's own preview deployments run in parallel.

## 7. Updating

Push to the main branch; Vercel deploys automatically. The service worker uses network-first for pages and versioned caches, so users get the new version on their next online visit. Change `VERSION` in `public/sw.js` if you change what the offline shell should contain.

## 8. Rotating the key

Create a new key, update `GEMINI_API_KEY` in Vercel, redeploy, then delete the old key in Google AI Studio.
