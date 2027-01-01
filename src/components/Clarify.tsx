import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { MessageSquareText, ShieldCheck, X } from "lucide-react"
import { AIReview } from "./AIReview"
import { useConfirmation } from "./Confirmation"
import { Status } from "./controls"
import { proposals } from "@/lib/ai"
import { redact, withheld } from "@/lib/document"
import { answerQuality } from "../../shared/analysis"
import { Button } from "@/components/ui/button"
import { decisions, sample, sampleReply } from "@/lib/example"
import {
  replyKind,
  kindLabels,
  refLabel,
  type Item,
  type Reply,
} from "@/lib/scope"

type Props = {
  hidden: string[]
  items: Item[]
  initial: string
  demo: boolean
  close: () => void
  submit: (changes: Reply[], preview: string) => void
}

export function AnswerDialog({
  items,
  initial,
  demo,
  close,
  submit,
  hidden,
}: Props) {
  const [review, setReview] = useState(false)
  const [extra, setExtra] = useState<string[]>([])
  const [topics, setTopics] = useState<Record<string, string>>({})
  const dialog = useRef<HTMLDialogElement>(null)
  const { ask, dialog: confirmation } = useConfirmation()
  const [target, setTarget] = useState(initial)
  const [answer, setAnswer] = useState("")
  const [preview, setPreview] = useState<string>()
  const [wording, setWording] = useState<Record<string, string>>({})
  const proposal = wording[target] ?? ""
  const redacted = redact(preview ?? answer, hidden)
  const topicMasks = [...hidden, ...withheld(answer, redacted)]
  const selected = items.find((i) => i.id === target)!
  const question = selected.question || selected.note || selected.text
  const quality = answerQuality(answer, question)
  const insufficient = quality === "insufficient"
  const targets = [target, ...extra].map((id) => {
    const item = items.find((i) => i.id === id)!
    return {
      id,
      topic: redact(topics[id] ?? (item.question || item.text), topicMasks),
    }
  })
  const eligible = items.filter((i) => decisions[i.id] && sample.includes(i))
  const fixture = demo && eligible.includes(selected)
  const useSample =
    fixture && answer.trim().replace(/\s+/g, " ") === sampleReply
  const [all, setAll] = useState(true)
  const dirty =
    !!answer.trim() ||
    preview !== undefined ||
    Object.values(wording).some(Boolean) ||
    Object.keys(topics).length > 0
  useLayoutEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  useLayoutEffect(() => {
    dialog.current
      ?.querySelector<HTMLTextAreaElement>("textarea")
      ?.focus({ preventScroll: true })
    dialog.current?.scrollTo(0, 0)
  }, [review])
  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])
  function update(value: string) {
    setAnswer(value)
    setPreview(undefined)
  }
  async function dismiss() {
    if (
      !dirty ||
      (await ask({
        title: "Discard this answer?",
        detail:
          "Your answer and any edits to this preview or proposal will be lost.",
        action: "Discard answer",
      }))
    )
      close()
  }
  function manual() {
    if (insufficient) return
    const affected = useSample && all ? eligible : [selected]
    submit(
      affected.map((item) => {
        const preset = useSample ? decisions[item.id] : undefined
        // Preserve original whitespace even when a sample is pasted across lines.
        const quote = preset
          ? answer
              .split(/(?<=\.)\s+/)
              .map((s) => s.trim())
              .find((s) => s.replace(/\s+/g, " ") === preset.quote)!
          : answer.trim()
        return {
          id: crypto.randomUUID(),
          target: item.id,
          answer,
          quote,
          proposal: preset?.proposal || proposal.trim() || redacted.trim(),
          decision: "pending",
          unresolved: quality === "partial" ? "partial" : undefined,
          criteria: preset?.criteria,
        }
      }),
      redacted
    )
  }
  const previewField = (
    <label>
      Redacted answer
      <textarea
        rows={3}
        value={redacted}
        onChange={(e) => setPreview(e.target.value)}
      />
    </label>
  )
  return (
    <dialog
      ref={dialog}
      className="answer-box"
      aria-labelledby="answer-title"
      onCancel={(e) => {
        e.preventDefault()
        void dismiss()
      }}
    >
      {confirmation}
      <div className="answer-header">
        <h2 id="answer-title">
          {review ? (
            <>
              <ShieldCheck />
              Review before sending
            </>
          ) : (
            <>
              <MessageSquareText />
              Add answer
            </>
          )}
        </h2>
        <Button variant="ghost" aria-label="Close answer" onClick={dismiss}>
          <X />
        </Button>
      </div>
      {review ? (
        <>
          <div className="answer-content stack">
            <p className="hint">
              Mask any missed details below. The original stays in this session.
            </p>
            {previewField}
            <fieldset className="stack">
              <legend>Questions to send</legend>
              {targets.map(({ id, topic }) => (
                <label key={id} className="topic">
                  <span className="ref">[{id}]</span>
                  <textarea
                    aria-label={"Question " + id}
                    rows={topic.length > 52 ? 3 : 1}
                    value={topic}
                    onChange={(e) =>
                      setTopics({ ...topics, [id]: e.target.value })
                    }
                  />
                </label>
              ))}
            </fieldset>
            {items.length > 1 && (
              <details>
                <summary>
                  Include other open questions
                  {extra.length ? " (" + extra.length + " selected)" : ""}
                </summary>
                {items
                  .filter((i) => i.id !== target)
                  .map((i) => (
                    <label key={i.id} className="inline-choice">
                      <input
                        type="checkbox"
                        disabled={extra.length >= 9 && !extra.includes(i.id)}
                        checked={extra.includes(i.id)}
                        onChange={(e) =>
                          setExtra(
                            e.target.checked
                              ? [...extra, i.id]
                              : extra.filter((v) => v !== i.id)
                          )
                        }
                      />
                      {refLabel(i.id)} {i.text}
                    </label>
                  ))}
              </details>
            )}
          </div>
          <AIReview
            key={JSON.stringify([answer, redacted, targets, !!confirmation])}
            input={{ text: redacted, targets }}
            manual={() => setReview(false)}
            receive={(result) => {
              if ("changes" in result)
                submit(proposals(result, answer, items), redacted)
            }}
          />
        </>
      ) : (
        <>
          <div className="answer-content stack">
            <div>
              <div className="answer-link">
                <span className="ref">
                  {refLabel(target)} {selected.text}
                </span>
                {items.length > 1 && (
                  <details>
                    <summary aria-label="Change linked requirement">
                      Change
                    </summary>
                    <label>
                      Link to requirement
                      <select
                        value={target}
                        onChange={(e) => {
                          setExtra([])
                          setTarget(e.target.value)
                          e.currentTarget.closest("details")!.open = false
                          dialog.current?.querySelector("textarea")?.focus()
                        }}
                      >
                        {items.map((i) => (
                          <option key={i.id} value={i.id}>
                            {refLabel(i.id)} {i.text}
                          </option>
                        ))}
                      </select>
                    </label>
                  </details>
                )}
              </div>
              <h3 id="answer-question">{question}</h3>
              {selected.reason && <p className="hint">{selected.reason}</p>}
            </div>
            <div>
              <label>
                Client answer
                <textarea
                  required
                  rows={4}
                  placeholder="Paste the client’s exact reply"
                  value={answer}
                  aria-invalid={!!answer.trim() && insufficient}
                  aria-describedby={"answer-question answer-hint"}
                  onChange={(e) => update(e.target.value)}
                />
              </label>
              <p id="answer-hint" className="hint" role="status">
                {answer.trim() && insufficient
                  ? "This reply doesn’t answer the question. Add the client’s specific details."
                  : quality === "partial"
                    ? "Partial answer. You can save these details and keep the question open."
                    : preview !== undefined
                      ? "Editing the original answer resets your custom masks."
                      : ""}
              </p>
              {fixture && !answer && (
                <Button variant="ghost" onClick={() => update(sampleReply)}>
                  Use sample answer
                </Button>
              )}
            </div>
            {useSample ? (
              <div className="hint">
                Local example with predefined changes.
                {eligible.length > 1 && (
                  <label className="inline-choice">
                    <input
                      type="checkbox"
                      checked={all}
                      onChange={(e) => setAll(e.target.checked)}
                    />
                    Review all {eligible.length} linked decisions
                  </label>
                )}
              </div>
            ) : (
              <details className="manual-options">
                <summary>
                  Manual wording and privacy masks
                  {proposal.trim() ? " (edited)" : ""}
                </summary>
                <div className="stack">
                  <p className="hint">
                    Manual review uses the masked answer unless you write a
                    proposal. Check for sensitive details the masks missed.
                  </p>
                  {previewField}
                  <label>
                    Manual wording (optional)
                    <textarea
                      rows={2}
                      placeholder="Describe the change in your own words"
                      value={proposal}
                      onChange={(e) =>
                        setWording({ ...wording, [target]: e.target.value })
                      }
                    />
                  </label>
                </div>
              </details>
            )}
            <p className="hint">
              {demo
                ? "Review locally before accepting."
                : "Manual review stays local. For AI suggestions, check a masked preview before sending anything."}
            </p>
          </div>
          <div className="actions answer-actions">
            {demo && (
              <Button variant="ghost" onClick={dismiss}>
                Cancel
              </Button>
            )}
            {!demo && (
              <Button
                variant="outline"
                disabled={insufficient}
                onClick={() => setReview(true)}
              >
                <ShieldCheck />
                Preview for AI
              </Button>
            )}
            <Button
              disabled={
                insufficient ||
                (!useSample && !proposal.trim() && !redacted.trim())
              }
              onClick={manual}
            >
              {demo ? "Review changes" : "Review manually"}
            </Button>
          </div>
        </>
      )}
    </dialog>
  )
}

export function Proposals({
  pending,
  items,
  update,
}: {
  pending: Reply[]
  items: Item[]
  update: (r: Reply) => void
}) {
  const [edit, setEdit] = useState("")
  const [wording, setWording] = useState("")
  const [partial, setPartial] = useState(false)
  function finish() {
    setEdit("")
    requestAnimationFrame(() =>
      document.getElementById("edit-" + edit)?.focus()
    )
  }
  return (
    <section
      className="panel proposals stack"
      id="pending"
      aria-labelledby="pending-title"
    >
      <h2 id="pending-title" tabIndex={-1}>
        Proposed changes ({pending.length})
      </h2>
      <p className="hint">
        Review each change separately. Accept only what the client stated. Scope
        approval comes later.
      </p>
      <blockquote>
        <strong>Client answer</strong>
        <q>{pending[0].answer}</q>
      </blockquote>
      {pending.map((r) => {
        const item = items.find((i) => i.id === r.target)!
        const open = r.unresolved
        return (
          <article
            className="stack"
            key={r.id}
            aria-labelledby={"proposal-" + r.id}
          >
            <h3 id={"proposal-" + r.id} tabIndex={-1}>
              <span className="ref">{refLabel(item.id)}</span>{" "}
              {item.question || item.text}
            </h3>
            <div className="comparison">
              <div className="proposal-label">
                Current <Status value={item.status} />
              </div>
              <div>
                {item.text}
                {item.note && <p className="hint">{item.note}</p>}
              </div>
              <div className="proposal-label">
                {r.additional ? "Add separate item" : "If accepted"}{" "}
                <Status value={open ? "unclear" : "confirmed"} />
              </div>
              <div>
                <strong>{r.proposal}</strong>
                <p className="hint">{kindLabels[replyKind(item, r)]}</p>
              </div>
            </div>
            {open && (
              <p className="unresolved">
                <strong>
                  {open === "partial" ? "Partial answer" : "Conflicting answer"}
                </strong>
                . Accepting saves the details and keeps this decision open.
              </p>
            )}
            <div className="hint">
              {r.answer === r.quote ? (
                "Evidence is the full client answer above."
              ) : (
                <>
                  Supporting evidence<q>{r.quote}</q>
                </>
              )}
            </div>
            {edit === r.id ? (
              <>
                <label>
                  Proposed change
                  <textarea
                    autoFocus
                    value={wording}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") finish()
                    }}
                    onChange={(e) => setWording(e.target.value)}
                  />
                </label>
                {!open && (
                  <label className="inline-choice">
                    <input
                      type="checkbox"
                      checked={partial}
                      onChange={(e) => setPartial(e.target.checked)}
                    />
                    Keep this decision open as partially answered
                  </label>
                )}
                <div className="actions">
                  <Button
                    disabled={!wording.trim()}
                    onClick={() => {
                      update({
                        ...r,
                        proposal: wording.trim(),
                        unresolved: open || (partial ? "partial" : undefined),
                        criteria:
                          wording.trim() === r.proposal && !partial
                            ? r.criteria
                            : undefined,
                      })
                      finish()
                    }}
                  >
                    Save proposal
                  </Button>
                  <Button variant="ghost" onClick={finish}>
                    Cancel
                  </Button>
                </div>
              </>
            ) : (
              <div className="actions">
                <Button
                  disabled={!!edit}
                  onClick={() => update({ ...r, decision: "accepted" })}
                >
                  Accept change
                </Button>
                <Button
                  disabled={!!edit}
                  id={"edit-" + r.id}
                  variant="outline"
                  onClick={() => {
                    setWording(r.proposal)
                    setPartial(false)
                    setEdit(r.id)
                  }}
                >
                  Edit proposal
                </Button>
                <Button
                  disabled={!!edit}
                  variant="ghost"
                  onClick={() => update({ ...r, decision: "rejected" })}
                >
                  Reject
                </Button>
              </div>
            )}
          </article>
        )
      })}
    </section>
  )
}
