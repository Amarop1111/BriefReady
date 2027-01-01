# BriefReady architecture

Cloudflare Workers serves the [public application](https://briefready.amarop1111.workers.dev) from Vite’s `dist/` build and handles API requests before static routing. The React and TypeScript entry point renders the landing page and lazy-loads the workspace at `/workspace`. The manual workflow and restaurant example use local logic.

## Source layout

| Path | Responsibility |
| --- | --- |
| [src/Site.tsx](../src/Site.tsx), [src/landing/](../src/landing/) | Navigation, lazy loading and landing experience |
| [src/App.tsx](../src/App.tsx), [src/components/](../src/components/) | Session state, intake, proposals, approval and editable output |
| [src/lib/](../src/lib/) | Masking, evidence mapping, AI client, sample data, scope and delivery checks |
| [shared/analysis.ts](../shared/analysis.ts) | Zod contracts, evidence checks and semantic rules |
| [worker/src/main.ts](../worker/src/main.ts) | Worker entry and Durable Object export |
| [worker/src/index.ts](../worker/src/index.ts), [budget.ts](../worker/src/budget.ts) | API, Gemini adapter and quota ledger |
| [public/](../public/), [wrangler.jsonc](../wrangler.jsonc) | Static assets, security headers and production bindings |
| [scripts/dev-all.mjs](../scripts/dev-all.mjs), [vite.config.ts](../vite.config.ts) | Local startup and API proxy |
| [tests/](../tests/), [tests/fixtures/](../tests/fixtures/) | Playwright journeys, Worker tests and synthetic scenarios |

## Session and approval

The browser keeps source messages, masks, evidence offsets, decisions, approval and drafts in memory. Refreshing clears the session. Mask suggestions can miss sensitive information. Users review and explicitly consent to each outbound preview, including clarification topics. Unmasked details in that preview reach the Worker and Gemini.

Users review up to three priority questions at a time. A reply creates proposals for individual review. Partial or conflicting answers can leave decisions open. Approval requires confirmed delivery work with evidence and no pending proposals. It applies to the freelancer’s current revision and is separate from client sign-off.

The browser generates the brief and checklist locally. Confirmed delivery work is separate from exclusions, constraints and other context. The checklist flags deliverables without checks. Open decisions remain visible. Scope changes invalidate approval and mark the prior draft stale until reapproval.

## API and validation

Both endpoints accept JSON POST bodies up to 64 KiB. The browser and Worker use the shared Zod schemas for requests and results.

| Route | Reviewed input | Successful response |
| --- | --- | --- |
| `/api/analyze` | `text` up to 16,000 characters | Title, summary and 1–40 findings |
| `/api/clarify` | Reply `text` up to 8,000 characters and 1–10 unique targets with `id` and `topic` | Up to 10 proposed changes marked resolved, partial or conflicting |

The Worker requests structured output from Gemini 3.1 Flash-Lite. Validation checks quotes against the submitted text and screens for unsupported details, contradictions and unrelated checks. Invalid findings can be discarded and weak confirmations downgraded to unclear. Missing items carry no quote. The browser maps citations back to the original text. These rules are heuristic. Users still need to verify meaning.

API errors use an `error` object with a code and safe message. Rate limits return HTTP 429 with retry timing. The Worker deadline is 10 seconds and the browser deadline is 12 seconds. On failure users can continue manually or explicitly retry. Stale results cannot replace newer edits. Cancellation may leave provider work running.

## Production controls and storage

The Worker checks method, origin, content type and size. API responses disable caching. [Static headers](../public/_headers) restrict scripts and connections to the same origin and block framing. Wrangler observability is disabled. Only the Worker reads the `GEMINI_API_KEY` secret.

Both routes share an approximate edge limit of six requests per IP per location per minute. The SQLite-backed `AI_BUDGET` Durable Object admits up to eight attempts per rolling minute, 100 per rolling day and two concurrent reservations. Failed attempts count. These are deployment settings, not guaranteed provider capacity.

The persisted ledger contains admission timestamps, random reservation IDs, expiry times and a cooldown timestamp. It stores no client text, documents or session history. See [deployment](DEPLOYMENT.md) for configuration and quota limitations.

For development, `npm run dev:all` builds assets and starts Vite on port 5173 and local Wrangler on 8787. Vite proxies API calls. See [local setup](../README.md#run-locally).
