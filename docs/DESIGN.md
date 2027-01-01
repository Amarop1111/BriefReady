# BriefReady design specification

Phase 2 proposal for Team Unscripted. Follow the [product criteria](PRODUCT.md) and [privacy and approval rules](ARCHITECTURE.md).

## Identity

BriefReady should feel like a careful editor working alongside a freelancer. Before quoting, the freelancer needs to see what the client actually said, what could change the estimate and what they can safely promise.

Use a charcoal **BriefReady** wordmark, warm paper surfaces, fine rules and numbered references in the margin. Give client quotations generous leading. Keep decisions compact and aligned. Reserve indigo for actions, focus and the active reference. The client's words provide the visual interest. Omit illustration, gradients, glass, decorative cards and AI branding.

Write in plain, specific sentences. “Which Friday does the client mean?” beats a confidence score. **Confirmed** describes evidence. **Approved by you** describes the freelancer's decision about this revision. Neither label implies client sign-off on the brief.

## Colors

Proposed light theme. Use the existing shadcn token names and add semantic pairs at the theme level. Values below are opaque sRGB.

| Tokens | Values in order | Use |
| --- | --- | --- |
| `--background`, `--card`, `--popover` | `#F7F6F1`, `#FFFDF8`, `#FFFDF8` | Canvas, writing surface, floating surface |
| `--foreground`, `--muted-foreground` | `#242420`, `#605F59` | Text, supporting copy |
| `--muted`, `--border`, `--input` | `#EFEEE7`, `#DCDAD1`, `#827F75` | Quiet fill, decorative rule, control outline |
| `--primary`, `--primary-foreground` | `#4741A5`, `#FFFFFF` | Main action |
| `--primary-hover`, `--primary-pressed` | `#39338C`, `#2D2875` | Pointer feedback |
| `--accent`, `--accent-foreground`, `--ring` | `#E9E7FF`, `#4741A5`, `#4741A5` | Active quotation, reference, focus |
| `--confirmed`, `--confirmed-bg` | `#176047`, `#E4F3E9` | CircleCheck, Confirmed |
| `--unclear`, `--unclear-bg` | `#80500A`, `#FFF1CF` | CircleHelp, Unclear |
| `--missing`, `--missing-bg` | `#804562`, `#F7E7EF` | CircleDashed, Missing |
| `--destructive`, `--error-bg` | `#A12C28`, `#FDEBE8` | CircleAlert, error or destructive action |

Use foreground on neutral surfaces, including card and popover. Use white on primary and its darker states. Each status pairs its own ink with its own fill. Keep hidden text as a readable placeholder such as “[Email 1]” in foreground on muted, with a lock icon.

## Typography

Use the installed **Geist Variable**, then system-ui and sans-serif. Set sizes in rem. The scale below gives pixel equivalents at a 16px base.

| Role | Size / line height | Weight | Tracking |
| --- | --- | --- | --- |
| Screen title | 28 / 36, mobile 24 / 32 | 600 | −0.025em |
| Section title and wordmark | 20 / 28 | 600 | −0.015em |
| Client text and brief prose | 18 / 30, mobile 16 / 26 | 400 | normal |
| Rows, questions and input | 16 / 24 | 400, 500 for emphasis | normal |
| Buttons and field labels | 14 / 20 | 550 | normal |
| References, status and supporting text | 13 / 20 | 500 | normal |

Use sentence case, left alignment and tabular numerals for references and counts. Limit prose to 68ch. Preserve client line breaks and wrap long URLs.

## Components

### Geometry and controls

- Use a 4px unit. Allow 4px between label and hint, 8px between related controls, 12px field padding, 16px row padding, 24px between groups, 32px between sections and 48px above intake on desktop.
- Use 1px rules between rows, 1px control outlines and a 2px active reference rule. Corners measure 4px for status labels, 8px for controls and 12px for sheets. Keep the main reading surface flat. Only floating menus and sheets use `--shadow-overlay` of `0 8px 28px rgb(36 36 32 / 12%)`.
- Give each task one filled action. Use outlined secondary buttons and underlined text links. Keep controls at least 44px high with 16px horizontal button padding. Use Lucide at 16px beside text or 20px alone, stroke 1.75. Always name approval and destructive actions visibly.
- Keep an explicit **Edit** button on each requirement. Expand the editor in place with labelled text, status, evidence, **Save** and **Cancel**. Preserve list order during editing. Never make the entire editable row a button.

## Workspace layout

**A reading pane and a working column.** The most frequent check is whether the client's words support a proposed commitment. Keep both visible during review. Keep questions and approval in the working column so the next task stays in the same reading path. Side-by-side comparison of scope revisions belongs to Round 3.

The top bar holds the wordmark, current stage and session notice. Use **Request**, **Review** and **Brief** as stage names. Identify the current stage with text and an underline. Link back to available stages without losing work. Explain locked stages in plain text. Intake uses a single centered column up to 720px wide.

| Viewport | Review and handoff |
| --- | --- |
| Desktop, 1024px and up | 64px bar, 32px outer gutters, centered content up to 1280px. Split remaining width 40/60 after a 32px gap. Keep the left source pane sticky 16px below the bar, with internal scrolling only for long content. The right column scrolls with the page. At handoff put the brief and checklist in the wider column and open decisions plus selected evidence in the left. |
| Tablet, 768–1023px | 56px bar and 24px gutters. Use one column up to 760px. Put the expandable original above the list. Show selected evidence inline under the relevant row with **View in original** and a return link. Put open decisions above the brief. |
| Mobile, 320–767px | 56px bar with wordmark and stage, session notice below. Use 16px gutters. Stack status, text and controls. Show quotes inline as on tablet. Allow full-width primary buttons and wrapping actions. Keep the open count and source link within reach in a compact sticky strip. Move the strip into normal flow during text entry or in short viewports. |

On long reviews, provide jump links to **Requirements**, **Questions** and **Approval** with live open and pending counts. Keep one page scroll position per stage. Leave space for focus targets, safe areas and the on-screen keyboard.

## Screen walkthrough

1. **Request.** Open directly on “What did the client ask for?” Show a labelled multiline field, **Try an example**, **Review privacy** and **Work manually**. Explain “Nothing is sent until you choose Analyze. Refreshing clears this session.” The example loads the sample from PRODUCT.md and offers a clearly labelled local sample analysis and reply. It never sends data. Editing the sample switches to normal intake.
2. **Privacy.** Show local suggestions on the original, with **Hide selection**, **Undo** and a keyboard-friendly **Find text to hide**. Let users choose individual occurrences. Below, show the complete **What AI will receive** preview, including prior sources and edited findings on follow-ups. Update placeholders immediately. Allow corrections before **Analyze**. No automatic submission on paste or masking.
3. **Review.** Show the original and an ordered list of editable requirements. Lead with “Select a reference to check the client's words.” Show all statuses by default and allow filtering with a clear reset. Confirmed requires direct support, unclear requires a passage with unresolved meaning, missing says “Not stated” and carries no citation. Offer **Add requirement** and **Link source** for manual work.
4. **Questions.** Show up to three editable questions ordered by likely impact on cost, effort or deadline. Link each to its open requirement and give a short reason for asking. **Copy questions** copies only the reviewed questions for the freelancer to send. Keep every other gap in the requirements list. **Add client answer** repeats the privacy step or continues locally.
5. **Proposals.** Under each affected requirement, show proposed wording, status and the supporting reply. Additions get a separate pending row. **Accept**, **Edit proposal** and **Reject** apply individually. Saving a proposal edit still requires acceptance. Keep partial or conflicting answers open. Rejection leaves the working text intact.
6. **Approval.** Summarize commitments and list all open decisions, including any hidden by filters. Link to pending proposals and block approval until resolved. Explain “Only confirmed items go into the brief. Open questions stay visible.” Require **Approve scope** for the current revision, then offer **Generate brief** separately. Never preselect approval.
7. **Brief.** Show editable brief sections followed by checklist rows with an action, observable pass condition and source reference. Keep open decisions in their own visible section, outside the commitments. Wording edits stay local. Route changes to scope back through review. A new source or scope edit clears approval and labels the previous draft **Out of date**. Preserve edits until the user explicitly replaces the draft after reapproval.

## Signature interaction — margin references

Each requirement has a stable number in a narrow margin, like a footnote. The number follows the requirement through questions, proposed changes, approval and checklist items. Filtering or reordering never renumbers it.

- **Trace.** Activate **Show source [04]** on “Booking method unclear”. Underline the exact occurrence of “booking” on the left, tint it indigo and align a matching **[04]** in the margin. Mark the active row with a rule. Keep the trigger focused. Selecting the source marker returns to the row.
- **Resolve.** The reply “Link to our existing booking page” adds an **Answer 1** reference to the proposal. Let the reviewer switch between **Request** and **Answer 1**. Accepting the supported wording updates [04]. Only explicit scope approval adds **Approved by you** to its decision record. A checklist reference reopens this same record.
- **Handle ambiguity.** Use the stored source ID and exact offsets mapped through redactions. Never search for the first matching phrase. Offer a short list of linked requirements when ranges overlap. A missing item keeps its number and shows **Ask client** in place of a source link. Invalid citations block confirmation.
- **Respect privacy.** Keep hidden spans masked during review unless explicitly revealed locally. Use placeholders in excerpts and accessible announcements. On narrow screens expand the cited sentence in place. Opening the full original and returning restores the exact row and focus.

## Feedback and motion

| State | Treatment |
| --- | --- |
| Empty | Block blank submissions with a nearby explanation. If analysis yields no findings, offer **Add requirement**. With no priority questions, show any remaining gaps and a link to approval. |
| Loading | Keep input visible. Replace the action label with “Analyzing…” in the same footprint, disable duplicate submits and show static placeholder lines only for new content. Keep **Continue manually** available. |
| Error or timeout | Show a local explanation with **Continue manually** and **Retry**. On invalid input, focus the first field needing correction. On any analysis failure or by 12 seconds, unlock manual work, preserve edits and disregard late responses. Never retry silently. |
| Success | Show the result where it changed. Announce the new count, copied questions or approval status. Keep approval visible until invalidated. No transient message should carry essential information. |
| Disabled | Use muted fill, supporting text colour, disabled semantics and an adjacent reason. For example, “Review 2 proposed changes before approval.” |

On hover darken the primary button one step or underline a reference. Press uses the pressed token. Focus appears instantly. Fade the active highlight over 120ms. Reveal inline evidence with 160ms opacity and 4px vertical travel. Use 180ms for an overlay, easing `cubic-bezier(0.2, 0, 0, 1)`. Animate only opacity and transforms. Scroll only when the target is offscreen and the user requests it. Reduced motion uses instant changes and immediate scrolling.

## Accessibility and validation

- Target WCAG 2.2 AA. Require 4.5:1 for normal text, 3:1 for large text and meaningful UI boundaries. Use a 2px solid ring with a 2px surface gap. Keep icons and text alongside colour, plus an underline or border for selection. Preserve indicators in forced colours.
- Use landmarks, ordered headings, native controls, visible labels and a skip link to review. Give source controls descriptive names and expanded states. Provide a keyboard route to select a passage by text and occurrence. No hover-only actions or dragging requirements.
- Enter or Space activates buttons. Escape closes transient UI and returns focus. Keep multiline Enter for writing. Announce updates politely, associate errors with fields and move focus to the heading on stage changes. Never move focus for a background response.
- Test at 320px, 200% text size and 400% browser zoom with no horizontal page scroll or obscured controls. Include keyboard-only and screen-reader passes, repeated quotes, emoji, long replies, 100 rows and failure recovery across the 30 planned requests.
- In a first-use test, ask someone to load the example without coaching, identify why “by Friday” is unclear, trace a reply, approve only supported scope and locate an unresolved decision in the brief. They should be able to explain what left the browser and who approved the work.

## Reusable component hierarchy

~~~text
App                         owns session, revision and approval
  WorkspaceHeader          stage links, session notice
  RequestIntake             request editor, sample entry
  PrivacyReview             mask controls, outbound preview for request or reply
  ReviewWorkspace
    SourceReader            original, answers, margin references
    RequirementList         filters, RequirementRow, EvidenceLink, ProposalEditor
    QuestionList            QuestionEditor, AnswerInput
    ApprovalSummary         OpenDecisions, pending links, approval action
  BriefWorkspace
    BriefEditor             editable sections, EvidenceLink
    DeliveryChecklist       ChecklistItemEditor, EvidenceLink
    OpenDecisions           shared with approval
~~~

Reuse the existing shadcn Button and theme conventions. Share StatusLabel, InlineFeedback and EvidenceLink across stages. Keep one selected reference and one set of open decisions across breakpoints. Derive both views from the same session data.
