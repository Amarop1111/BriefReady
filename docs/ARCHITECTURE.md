# Proposed architecture

The repository currently contains a Vite starter, theme provider, shadcn/ui button and Playwright example. The following layout and contracts are planned. Zod and Worker tooling are not direct dependencies yet.

## Layout

~~~text
src/
  App.tsx                Compose workflow and own session state
  components/ui/         Existing shared primitives
  features/
    intake/              Request, answers and masking preview
    review/              Evidence, questions, proposals and approval
    brief/               Editable brief and checklist
  lib/                   Mask mapping, API client and output formatting
shared/analysis.ts       Zod wire schemas and inferred types
worker/src/index.ts      API guardrails, Gemini adapter and validation
tests/fixtures/          Synthetic requests, replies and expected outcomes
tests/*.spec.ts          Playwright journeys and contract cases
~~~

Use React state with a reducer for review transitions. Keep the Worker stateless. Generate outputs locally from approved data so manual completion works offline once the app is loaded.

## TypeScript model

Use these shapes to define shared schemas. Keep local session types out of the wire schemas.

~~~ts
type Source = { id: string; kind: "request" | "answer"; text: string }
type Evidence = { sourceId: string; quote: string; start: number; end: number }
type Finding = { id: string; text: string } & (
  | { status: "confirmed" | "unclear"; evidence: [Evidence, ...Evidence[]] }
  | { status: "missing"; evidence: [] }
)
type Question = { findingId: string; text: string }
type AnalysisRequest = { sources: Source[]; current: Finding[] }
type AnalysisResult = { findings: Finding[]; questions: Question[] }

// Browser only
type LocalSource = { original: Source; masked: Source; masks: {
  originalStart: number; originalEnd: number; maskedStart: number; maskedEnd: number
}[] }
type Proposal = { before?: Finding; after: Finding }
type ChecklistItem = { findingId: string; action: string; passCondition: string }
type Draft = { revision: number; body: string; checklist: ChecklistItem[] }
type Session = {
  sources: LocalSource[]; findings: Finding[]; questions: Question[]
  pending: Proposal[]; revision: number; approvedRevision: number | null
  draft?: Draft
}
~~~

## Flow and invariants

1. Detect likely sensitive spans such as emails and phone numbers locally. Let users adjust or add masks. Replace spans with distinct placeholders and retain a range map. Freeze submitted sources so later answers cannot shift older citations.
2. On explicit submission send only reviewed masked sources and masked current findings. Preview the complete outbound content, including edited fields. Exclude local originals, maps and draft text. Use the same path for answers.
3. The Worker treats client text as untrusted data, requests structured analysis from Gemini 3.1 Flash-Lite and validates the result. Both ends check that each quote equals `source.text.slice(start, end)` on the masked source using zero-based UTF-16 offsets with exclusive ends. Reject invalid bounds, split placeholders and unknown IDs. Map offsets back locally for highlighting.
4. Exact matches prove location only. Review meaning separately. Keep inferences and contradictions open. Initial findings form an unapproved working set. For replies, match by stable ID and queue additions or edits. Never infer deletion from omission. Recheck question relevance after decisions.
5. Require valid evidence for manual confirmations too. Increment revision and clear approval on source or scope changes. Block generation while proposals remain or approval differs from the current revision. Ignore responses for superseded revisions or attempts.
6. Build the brief and checklist from approved confirmed findings. Derive open items from all remaining unclear and missing findings independently of the question limit. Keep wording edits local. Route new commitments through review and preserve edited drafts until the user chooses to regenerate.

## HTTP contract

**POST `/api/analyze`** accepts JSON `AnalysisRequest` with one request followed by zero or more answers. First analysis sends an empty `current`. Follow-ups include the reviewed working set. **200** returns `AnalysisResult` with the proposed full set and up to three ordered questions referencing open findings.

Use strict Zod objects, nonblank strings, unique IDs, valid references and bounded arrays. Start with a 64 KiB request cap and 100 findings. Reject malformed model output as a whole. Return safe JSON errors shaped as `{ error: { code: string; message: string } }`.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 / 413 | INVALID_INPUT / TOO_LARGE | Correct input or reduce payload |
| 429 | RATE_LIMITED | Wait before retrying |
| 502 / 503 | INVALID_RESULT / UNAVAILABLE | Invalid provider result or service failure |
| 504 | TIMEOUT | Worker deadline reached |

Serve same-origin only. Enforce method, JSON content type, origin, body limits and rate limits before provider calls. Keep the Gemini key in a Worker secret, never a `VITE_*` variable. Disable response caching. Omit bodies, prompts, provider errors and secrets from logs and telemetry. Render strings as text. Keep session data in memory only and warn that refresh clears it.

Start a 12-second browser deadline at submission and a shorter Worker deadline (initially 10 seconds). Abort on expiry. On any failure, including network or validation errors, preserve work, explain the issue and offer manual editing and explicit retry immediately. Never retry automatically.
