# Implementation checklist

Follow the steps in order. Use the [product criteria](PRODUCT.md) and [API contract](ARCHITECTURE.md) as the test baseline. All tasks below are future work.

## P0 · Local workflow

- [ ] 1. Define the shared types, review transitions and synthetic fixture format. Start with one clear request, one ambiguous request and one conflicting reply.
- [ ] 2. Build intake, local mask suggestions, manual masking and payload preview. Test exact highlighting across masks, repeated text and emoji before enabling network calls.
- [ ] 3. Implement manual classification, evidence selection and priority questions. Use fixture results to exercise answer proposals and accept, edit or reject decisions.
- [ ] 4. Enforce revision-based approval. Generate editable outputs locally and retain all open decisions. Exercise the complete journey without AI.

## P0 · Protected analysis

- [ ] 5. In the integration phase, add Zod and the required Worker tooling. Define shared schemas, Worker type checks and a local same-origin API route. Test with a stub provider.
- [ ] 6. Implement Worker request limits, secret binding, structured Gemini adapter, evidence checks and safe errors. Verify no client content appears in logs or secrets in the browser bundle.
- [ ] 7. Connect intake and replies through the reviewed payload path. Exercise cancellation, retry, invalid results, offline operation and late responses using mocks.

## P1 · Submission checks

- [ ] 8. Expand to **30 synthetic requests** across websites, branding, video editing, copywriting, automation and data reporting. For each type cover clear scope, vague scope, sensitive details, conflicting constraints and a partial follow-up. Count each follow-up with its original request.
- [ ] 9. Annotate expected evidence, open gaps, forbidden assumptions, priority topics and acceptable checklist outcomes. Run all 30 with deterministic mocks. Record failures by fixture ID and rerun after fixes. Score actual model quality separately when live evaluation is authorized. Mock runs verify app behavior only.
- [ ] 10. Run Playwright against a running Vite server using an explicit URL. The existing config has no active web server or base URL. Cover Chromium, Firefox and WebKit, keyboard navigation, narrow screens, approval invalidation, outbound masking and the 12-second cutoff.
- [ ] 11. Run typecheck, lint, build and Worker checks. Resolve any privacy leak, unsupported confirmation, broken citation, approval bypass or lost manual edit before submission.

## Round 3 only

- [ ] Add side-by-side scope comparison after the review workflow is stable.
