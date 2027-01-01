# Implementation checklist

The deployed Round 2 application implements the local review workflow and optional Gemini analysis. The numbered plan below preserves the original sequence and targets. Checked items have implementation and test evidence. **Partial** identifies a remaining verification gap within an implemented task.

See the [product criteria](PRODUCT.md), [API contract](ARCHITECTURE.md) and [recorded Phase 7A results](../README.md#verification).

## P0 · Local workflow

- [x] 1. Define the shared types, review transitions and synthetic fixture format. Start with one clear request, one ambiguous request and one conflicting reply.
- [ ] 2. **Partial.** Build intake, local mask suggestions, manual masking and payload preview. Test exact highlighting across masks, repeated text and emoji before enabling network calls.
- [x] 3. Implement manual classification, evidence selection and priority questions. Use fixture results to exercise answer proposals and accept, edit or reject decisions.
- [x] 4. Enforce revision-based approval. Generate editable outputs locally and retain all open decisions. Exercise the complete journey without AI.

## P0 · Protected analysis

- [x] 5. In the integration phase, add Zod and the required Worker tooling. Define shared schemas, Worker type checks and a local same-origin API route. Test with a stub provider.
- [ ] 6. **Partial.** Implement Worker request limits, secret binding, structured Gemini adapter, evidence checks and safe errors. Verify no client content appears in logs or secrets in the browser bundle.
- [ ] 7. **Partial.** Connect intake and replies through the reviewed payload path. Exercise cancellation, retry, invalid results, offline operation and late responses using mocks.

## P1 · Submission checks

- [x] 8. Expand to **30 synthetic requests** across websites, branding, video editing, copywriting, automation and data reporting. For each type cover clear scope, vague scope, sensitive details, conflicting constraints and a partial follow-up. Count each follow-up with its original request.
- [ ] 9. **Partial.** Annotate expected evidence, open gaps, forbidden assumptions, priority topics and acceptable checklist outcomes. Run all 30 with deterministic mocks. Record failures by fixture ID and rerun after fixes. Score actual model quality separately when live evaluation is authorized. Mock runs verify app behavior only.
- [x] 10. Run Playwright against a running Vite server using an explicit URL. The existing config has no active web server or base URL. Cover Chromium, Firefox and WebKit, keyboard navigation, narrow screens, approval invalidation, outbound masking and the 12-second cutoff.
- [x] 11. Run typecheck, lint, build and Worker checks. Resolve any privacy leak, unsupported confirmation, broken citation, approval bypass or lost manual edit before submission.

## Synthetic scenarios

[Thirty fixtures](../tests/fixtures/requests.ts) cover websites, branding, video editing, copywriting, automation and data reporting. Each family has five cases covering clear scope, ambiguity, sensitive details, conflicting constraints and a partial follow-up. The six replies count within the original 30 cases.

[Worker tests](../tests/worker.spec.ts) supply deterministic provider responses, including invented claims. They check masking where applicable, evidence offsets, classification, open questions, excluded assumptions, delivery selection, checklist coverage and copied output. Follow-up cases also exercise clarification. These are Worker and application logic tests. Separate browser journeys cover the interactive workflow.

## Remaining limitations

- **2.** Masking, manual evidence selection and repeated citations have test coverage. Dedicated emoji highlighting coverage remains unverified.
- **6.** Worker guards, secret binding and validation are implemented. The recorded checks do not establish that every deployed log and bundle is free of sensitive data.
- **7.** [AI tests](../tests/ai.spec.ts) and [recovery tests](../tests/quality.spec.ts) simulate network failures, cancellation, retries and stale responses. A full offline browser pass remains unverified.
- **9.** The mocked scenarios verify application behavior. Selected live extraction and clarification checks provide limited evidence. A complete live evaluation and fixture-by-fixture failure history are undocumented.
- Automated checks cannot establish accessibility conformance, semantic accuracy or production capacity. Review masking, evidence and uncovered deliverables before sharing.

## Post-hackathon enhancements

- [ ] Extend live evaluation with synthetic requests and record results by fixture ID.
- [ ] Expand screen-reader, keyboard and zoom validation against the [design targets](DESIGN.md#accessibility-and-validation).
- [ ] Add side-by-side scope comparison after the review workflow is stable.
