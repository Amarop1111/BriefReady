# BriefReady

**[Open BriefReady](https://briefready.amarop1111.workers.dev)** · MeetAndHack Round 2 · Team Unscripted

BriefReady helps freelancers check what a client actually asked for before quoting. Turn a message into a project brief and delivery checklist, with the client’s words behind each commitment.

> We need a restaurant website with booking by Friday.

A form that asks staff to call back and a system that reserves tables instantly could both satisfy “booking.” They take different amounts of work. And which Friday is launch day?

## Try it in 60 seconds

1. Open the [live app](https://briefready.amarop1111.workers.dev) and select **Try example**. The restaurant demo runs locally without Gemini.
2. Find **Booking method** under unclear items. Compare “booking” with the missing detail about live table availability.
3. Select **Add answer** → **Use sample answer** → **Review changes**.
4. Check the three proposals against the reply. Choose **Accept change** for each to record staff callbacks, no live availability and a launch date of 8 January 2027.
5. Select **Review brief** → **Approve scope**. Inspect the delivery checks and the remaining open decisions, including which pages the restaurant needs.

## How scope review works

| Status | What it means | Restaurant example |
| --- | --- | --- |
| Confirmed | The request or reply contains exact supporting text. | “restaurant website” |
| Unclear | The client mentioned it, but the meaning is open. | “booking” |
| Missing | The client supplied no evidence for this detail. | Required reservation form fields |

- **Trace the evidence.** Select a citation to locate the original wording. Check that the quote supports the whole claim.
- **Ask up to three priority questions at once.** Copy them for the client. Review each proposed change individually and accept, edit or reject it. Other gaps stay visible.
- **Approve a revision.** Resolve pending proposals before generating an editable brief and checklist. Each check pairs an action with an observable pass condition. Deliverables without checks are flagged for review. Scope changes require fresh approval.
- **Share the result.** Copy or print the output after reviewing it. Your approval is separate from client sign-off.

## Privacy and limitations

- Manual review and the example work without Gemini. Pasting text never starts AI analysis. Each request or reply requires a preview and explicit consent before sending it through the Worker to Gemini.
- Automated masking can miss sensitive details. Review the entire preview and hide additional text manually. Use synthetic data for demonstrations.
- Originals stay in browser memory. **Refreshing clears the session.** Copy or print anything you need to keep.
- Gemini can misinterpret a genuine quote or miss a requirement. Evidence checks verify the text match. You decide whether the interpretation is justified.
- Quotas, network errors and timeouts can interrupt analysis. Continue manually on failure or when the browser’s 12-second deadline expires.

## Architecture

React and TypeScript run in Vite with Tailwind CSS, shadcn/ui, Lucide and Motion. The browser and Cloudflare Worker validate API data with Zod. The Worker keeps the Gemini key server-side and enforces request limits.

```mermaid
flowchart TD
    A["Request or client reply"] --> B["Browser workspace"]
    B -->|Manual or example| C["Evidence and scope review"]
    B -->|Optional AI| D["Mask, preview and consent"]
    D --> E["Worker: /api/analyze or /api/clarify"]
    E -->|Check capacity| F["Durable Object: shared AI budget"]
    F -->|Admitted| E
    E -->|Reviewed payload| G["Gemini"]
    G -->|Suggestions| E
    E -->|Validated proposals| C
    C -->|Human approval| H["Local brief and delivery checklist"]
```

## Run locally

Use Node.js 24 and npm. From a checkout of [BriefReady](https://github.com/Amarop1111/BriefReady), install the locked dependencies with `npm ci`.

For AI analysis, create an ignored `.dev.vars` in the project root with the Worker secret below. Replace the placeholder locally. Keep the key out of `VITE_*` variables and Git.

```dotenv
GEMINI_API_KEY=your_gemini_api_key_here
```

Start the full stack with one command.

```sh
npm run dev:all
```

This builds the assets and starts Wrangler on port 8787 and Vite on port 5173. Keep both ports free. Wait for the ready message, then open `http://127.0.0.1:5173`. Press Ctrl+C to stop both servers. For a keyless manual or example session, run `npm run dev` on its own.

## Verification

```sh
npm run typecheck
npm run lint
npm run build
npx playwright install
```

With Vite running locally, run the browser tests in a second terminal. Set `BRIEFREADY_URL` to the local server if its address differs from the default.

```sh
npx playwright test
```

**Recorded Phase 7A results**

- 378 automated regression checks passed across a suite covering Chromium, Firefox and WebKit. AI responses were mocked for automation, including [30 deterministic synthetic request scenarios](docs/IMPLEMENTATION.md#synthetic-scenarios).
- Selected live Gemini extraction and clarification scenarios were verified separately. These checks do not establish general model accuracy.
- TypeScript checks, ESLint and the production build passed. Dependency audits reported zero vulnerabilities at verification time.

## Deployment and roadmap

Cloudflare Workers serves the built app and API. Follow the [deployment guide](docs/DEPLOYMENT.md) to configure the production secret, review rate limits and Durable Object bindings, run a dry run and verify the deployed routes.

**Post-hackathon priorities**

- Compare scope revisions side by side before reapproval.
- Expand live evaluation of ambiguous requests and partial replies using synthetic data.
- Extend keyboard, screen-reader and high-zoom checks across the review workflow.

## Credits

Developed by **Amar Maruti Kate** for **Team Unscripted** · MeetAndHack — Round 2

Copyright © 2027 Amar Maruti Kate. All rights reserved.

Third-party components remain subject to their respective licenses.
