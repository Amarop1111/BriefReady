# BriefReady deployment guide

The [public application](https://briefready.amarop1111.workers.dev) runs on Cloudflare Workers. Use `npm run dev:all` for the [local stack](../README.md#run-locally).

Run Vite and Wrangler on loopback for development. Put only the local
`GEMINI_API_KEY` in the ignored root `.dev.vars`. Keep production secrets
outside the repository. Never put keys in Vite variables, Wrangler `vars`,
public files, screenshots, traces or command arguments. Vite exposes no
environment prefix and checks the public file list at startup and build.
Review that list when adding assets. Publish only the built `dist` directory
through Wrangler alongside the Worker.

## What consumes AI capacity

Both endpoints share all limits. Change the following in `wrangler.jsonc`.

| Setting | Initial value | Scope |
| --- | ---: | --- |
| `ANALYSIS_LIMIT` | 6 per 60 seconds | Approximate per connecting IP per Cloudflare location. Missing IPs share a fallback key. |
| `AI_PER_MINUTE` | 8 | Admitted attempts in the last 60 seconds |
| `AI_PER_DAY` | 100 | Admitted attempts in the last 24 hours |
| `AI_CONCURRENT` | 2 | Outstanding reservations |

The [edge limiter](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
can overshoot. Shared networks can hit it together and rotating IPs can evade
it. If you use a 10-second period, also update the edge retry hint. Same-origin
checks protect browser submissions. Automated clients can still spend the budget.

After validation and the edge check, both routes reserve from one named
`gemini` instance of `AI_BUDGET`. Its [SQLite-backed storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)
records only timestamps and random slot IDs. A synchronous operation checks
and charges the rolling windows before a call can start. Keep the namespace
and object name stable. Failed attempts count. A release frees only its own
slot. Abandoned slots expire after 15 seconds. The Worker stops waiting at
10 seconds and the browser at 12. Provider work might outlive cancellation.

Use integers from 1 to 1000 for each window and 1 to 20 for concurrency.
Invalid configuration or unavailable budget storage prevents new calls.
HTTP 429 includes a retry delay in seconds. Provider quota errors also pause
admissions for 60 seconds or the provider's longer numeric retry delay, capped
at one day. If the release fails, the cooldown may be lost. No automatic retry.
Manual editing, the sample and document generation work offline once loaded.

These limits cover this deployment's admissions. They cannot reserve capacity
for other Workers or callers of the [Gemini project](https://ai.google.dev/gemini-api/docs/rate-limits/).
Check project requests, tokens, daily limits and other users before choosing
values. Gemini daily resets use Pacific time. A retry hint cannot guarantee
availability. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/)
and [Durable Objects Free](https://developers.cloudflare.com/durable-objects/platform/pricing/)
also have account limits. A request flood can exhaust them. Local runs cannot
verify production CPU headroom or distributed behavior.

## Release checklist for the operator

1. Review the Git diff and untracked paths. Include application code, public
   assets and `_headers`, Worker, shared types, scripts, tests, fixtures,
   docs, configuration and lockfile. Review agent hooks and design tools
   separately. Exclude private files, runtime state, logs and test reports.
2. Confirm Workers Free, the intended hostname and account, SQLite Durable
   Object availability and an unused rate-limit namespace ID (currently
   `4101`). Verify Gemini free access and set limits below available capacity.
   Keep billing, request logging and body capture off. Use synthetic data.
3. Run `npm audit`, `npm audit --omit=dev`, `npm run typecheck`, `npm run lint`,
   `npm run build` and `npx wrangler deploy --dry-run`. Run
   `npx playwright test` with `BRIEFREADY_URL` set to a local test server.
   Use a keyless local Wrangler session for production routing and header
   tests. Keep provider mocks in place.
4. Only when launch is authorized, configure the [Worker secret](https://developers.cloudflare.com/workers/configuration/secrets/)
   `GEMINI_API_KEY`. For a new Worker, supply a trusted JSON file outside
   the repo containing only that binding via Wrangler's `deploy --secrets-file`
   option. Check for conflicting shell variables first. For an existing
   Worker verify the secret is present. Use a full Wrangler deployment for the
   [SQLite class export](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/).
   Wrangler provisions the namespace and binding. No separate database setup.
5. Before sharing the URL verify HTTPS, direct navigation to `/workspace`,
   static security headers, uncached API 405s, no debug headers, manual review,
   copy and print. Keep API cache overrides and third-party script injection
   disabled. Monitor aggregate usage and 429s without capturing payloads.
