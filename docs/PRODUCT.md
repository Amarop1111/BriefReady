# Product
<!-- impeccable:product-schema 1 -->

## Platform

[Web application](https://briefready.amarop1111.workers.dev) · MeetAndHack Round 2

## Stack

React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Motion and Lucide React. Optional AI analysis uses a Cloudflare Worker, Gemini 3.1 Flash-Lite and Zod. Playwright covers end-to-end journeys.

## Users

Freelancers reviewing client messages before estimating work across project types.

## Product Purpose

Team Unscripted’s hackathon product helps freelancers turn client messages into a working scope before estimating a price. It produces an editable brief, a delivery checklist and a visible record of open decisions. The freelancer controls approval. Approval does not imply client sign-off.

## Positioning

BriefReady connects each proposed commitment to client wording so freelancers can explain what their estimates cover.

## Operating Context

Freelancers paste messages and later replies from external conversations on desktop, tablet or mobile. Work stays in browser memory and clears on refresh.

## Capabilities and Constraints

Manual review and the local example work without Gemini. Mask suggestions can miss sensitive details. Users review the preview and consent before each AI submission. The Worker holds the Gemini key. Analysis failures allow manual continuation immediately, with a 12-second browser cutoff.

## Brand Commitments

Use precise, professional language, warm off-white surfaces, charcoal typography and restrained indigo accents. See [the design specification](DESIGN.md).

## Evidence on Hand

[Phase 7A verification](../README.md#verification) included 30 synthetic scenarios with mocked AI. Selected live Gemini cases were checked separately. A matching quotation alone cannot establish that the interpretation is correct.

## Product Principles

- Ground confirmations in exact client evidence. Keep assumptions open.
- Separate acceptance of individual changes from human approval of the current scope.
- Keep unresolved decisions visible through handoff.

## Accessibility & Inclusion

Target WCAG 2.2 AA with keyboard and screen-reader access, text and icons for status, responsive reflow and reduced motion.

## User journeys

1. **First review.** Paste a message, inspect sensitive text, adjust what will be hidden and preview exactly what will be sent. Consent to send the reviewed copy or work manually. Select a finding to see the supporting passage in the original.
2. **Clarification.** Ask the client the highest-impact questions outside the app. Paste answers, review masking again and accept, edit or reject each proposed update. Repeat as needed.
3. **Handoff.** Review the current scope and explicitly approve it, even if some decisions remain open. Approval generates the editable brief and checklist. Review flagged deliverables that still need checks. Leave open decisions visible beside the deliverables.
4. **Manual recovery.** Skip AI or continue after failure with the same source, answers and accepted work. Select evidence, classify requirements and write questions manually. Use the same approval and output steps.

## Worked example

“We need a restaurant website with booking by Friday.”

The client requested a “restaurant website” and “booking”. The booking method and exact meaning of “by Friday” are unclear. Page count is missing. A custom reservation system, payment processing and a specific calendar date would all require further evidence.

The built-in reply specifies staff callbacks, no live availability and a launch date of 8 January 2027. Pages and form fields remain open.

In an alternative conversation, if the client replies “Link to our existing booking page”, propose that narrower requirement with the reply as evidence. After acceptance and approval, a checklist item could read “Select Book on the website and verify that the supplied booking page opens.”

## Acceptance criteria

These are evaluation targets. See [implementation status](IMPLEMENTATION.md) for verified coverage and remaining gaps.

| Area | Observable result |
| --- | --- |
| Intake | Blank input is blocked. A logo design, video edit or automation request works without website-specific fields. |
| Privacy | No analysis runs on paste. The user can hide arbitrary spans and review suggested masks. Hidden values are absent from every outgoing payload, including follow-ups. |
| Classification | Confirmed means explicitly stated. Unclear means ambiguous or conflicting. Missing means relevant information was absent. Missing items have no fabricated quote. |
| Evidence | Selecting a supported claim highlights the exact occurrence in the original request or answer, including repeated phrases and text after a mask. Unsupported interpretations stay open. |
| Questions | Show zero to three distinct questions ranked by impact on effort, cost or deadline. Avoid questions already answered. Keep lower-priority gaps visible. |
| Updates | A reply alone changes no accepted scope. Rejection preserves prior wording. Partial or conflicting answers leave affected decisions open until resolved. |
| Approval | No preselected approval or automatic generation. Resolve pending proposals before approval. Scope changes invalidate approval and mark earlier output stale. |
| Output | Each committed deliverable traces to approved evidence. Each checklist item has an action and observable pass condition. Both outputs are editable. Unresolved items remain separate from commitments. |
| Recovery | Errors immediately unlock manual work. At 12 seconds a pending call stops blocking work. Late results cannot overwrite edits. |

Automatic pricing and sending messages to clients are outside this workflow. The current workflow uses individual change proposals. Side-by-side revision comparison is reserved for post-hackathon development.
