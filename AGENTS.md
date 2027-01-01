# BriefReady · Team Unscripted

Help freelancers verify scope before quoting. Read [Product](docs/PRODUCT.md) for acceptance criteria, [Architecture](docs/ARCHITECTURE.md) for contracts and [Implementation](docs/IMPLEMENTATION.md) for sequencing.

- Work within the requested phase. Preserve existing tools, configuration and unrelated edits. Ask before adding dependencies. Commit or push only on request.
- Use strict TypeScript, React and Vite. Reuse Tailwind, shadcn/ui components under `@/components/ui`, Lucide and Motion. Prefer local state and small pure functions.
- Keep project types generic. Separate confirmed, unclear and missing information. Require exact client evidence for confirmed claims. AI guesses never qualify.
- Preview masking before sending requests or answers. Keep originals in browser memory and Gemini credentials in Worker secrets. Never log client content.
- Validate both API boundaries with Zod. Offer manual editing immediately on failure and by 12 seconds. Preserve edits and ignore stale responses.
- Ask at most three priority questions at once. Review answer changes individually and require explicit human approval before brief generation. Keep unresolved items visible.
- Reserve side-by-side scope comparison for post-hackathon development.
- For code changes run `npm run typecheck`, `npm run lint` and `npm run build`. Test affected journeys with Playwright using synthetic data and mocked AI. Report checks skipped and why.
