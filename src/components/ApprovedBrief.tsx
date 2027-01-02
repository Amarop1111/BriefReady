import { useEffect, useState, useImperativeHandle, type Ref } from "react"
import {
  ArrowLeft,
  Check,
  ChevronDown,
  CircleCheck,
  Copy,
  Pencil,
  Printer,
  Share2,
} from "lucide-react"
import { Button } from "./ui/button"
import { useConfirmation } from "./Confirmation"
import { documentView, type DocumentView } from "@/lib/document"
import { kindLabels, refLabel, type Draft, type Item } from "@/lib/scope"

type Props = {
  leaveBrief: Ref<(next: () => void) => void>
  draft: Draft
  hidden: string[]
  setDraft: (draft: Draft) => void
  back: () => void
  edit: (id: string) => void
  answer: (id: string) => void
}

function Share({ view }: { view: DocumentView }) {
  const [copied, setCopied] = useState("")
  const [fallback, setFallback] = useState<keyof DocumentView["copies"]>()
  const [printError, setPrintError] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(""), 2800)
    return () => window.clearTimeout(timer)
  }, [copied])
  async function copy(label: keyof DocumentView["copies"]) {
    setCopied("")
    setFallback(undefined)
    try {
      await navigator.clipboard.writeText(view.copies[label])
      setCopied(label)
    } catch {
      setFallback(label)
    }
  }
  return (
    <aside className="share screen" aria-labelledby="share-heading">
      <nav aria-label="Brief sections">
        <strong>In this brief</strong>
        {view.groups.map((g) => (
          <a href={"#group-" + g.kind} key={g.kind}>
            {g.kind === "work" ? "Delivery commitments" : g.label}
          </a>
        ))}
        <a href="#open-decisions">Open decisions ({view.open.length})</a>
        <a href="#checklist">Delivery checklist</a>
      </nav>
      <h3 id="share-heading" tabIndex={-1}>
        Share document
      </h3>
      <div className="share-actions">
        {(Object.keys(view.copies) as (keyof DocumentView["copies"])[]).map(
          (label) => (
            <Button key={label} variant="ghost" onClick={() => copy(label)}>
              {copied === label ? <Check /> : <Copy />}
              {label}
            </Button>
          )
        )}
        <Button
          onClick={() => {
            setPrintError(false)
            try {
              window.print()
            } catch {
              setPrintError(true)
            }
          }}
        >
          <Printer />
          Print / Save PDF
        </Button>
      </div>
      <p className="hint">
        Review the wording before sharing. Source quotes are excluded.
      </p>
      <p role="status" className="copy-status">
        {copied === "Copy combined"
          ? "Brief and checklist copied."
          : copied === "Copy brief"
            ? "Brief copied."
            : copied && "Checklist copied."}
      </p>
      {fallback && (
        <div>
          <p role="alert">
            Clipboard unavailable. Select and copy the text below.
          </p>
          <textarea
            aria-label="Text to copy"
            rows={5}
            readOnly
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            value={view.copies[fallback]}
          />
          <Button variant="ghost" onClick={() => setFallback(undefined)}>
            Close text
          </Button>
        </div>
      )}
      {printError && (
        <p role="alert">Use your browser’s Print command to save a PDF.</p>
      )}
    </aside>
  )
}

function Reference({ item }: { item: Item }) {
  if (!item.evidence.length)
    return <span className="ref">{refLabel(item.id)}</span>
  return (
    <details className="doc-source">
      <summary
        aria-label={"Source evidence " + refLabel(item.id)}
        title="Show source evidence"
      >
        <span className="ref">{refLabel(item.id)}</span>
        <ChevronDown />
      </summary>
      <div className="screen">
        {item.evidence.map((e) => (
          <p key={e.sourceId}>
            <strong>
              {e.sourceId === "request" ? "Original request" : "Client answer"}
            </strong>
            <q>{e.quote}</q>
          </p>
        ))}
      </div>
    </details>
  )
}

function Checklist({
  view,
  draft,
  setDraft,
  edit,
}: Pick<Props, "draft" | "setDraft" | "edit"> & { view: DocumentView }) {
  const { checks, uncovered, complete, total } = view
  return (
    <section className="doc-checklist" aria-labelledby="checklist">
      <h3 id="checklist" tabIndex={-1}>
        Delivery checklist
      </h3>
      <div className="check-totals">
        <div>
          <strong>Coverage</strong>
          <p>{view.coverage}</p>
          <progress
            aria-label="Deliverable coverage"
            max={total}
            value={total - uncovered.length}
          />
        </div>
        <div>
          <strong>Completion</strong>
          <p aria-live="polite">{view.progress}</p>
          {checks.length > 0 && (
            <progress
              aria-label="Completed checks"
              max={checks.length}
              value={complete}
            />
          )}
        </div>
      </div>
      {uncovered.length > 0 && (
        <div className="uncovered">
          <h4>Checks still needed</h4>
          {uncovered.map((i) => (
            <div className="gap-line" key={i.id}>
              <span>
                <span className="ref">{refLabel(i.id)}</span> {i.text}
              </span>
              <Button
                className="screen"
                variant="ghost"
                onClick={() => edit(i.id)}
              >
                Add delivery check
              </Button>
            </div>
          ))}
        </div>
      )}
      {checks.map((c, n) => (
        <div className="check-line" key={draft.checks[n].signature}>
          <a
            href={"#record-" + c.id}
            className="ref"
            aria-label={"Show evidence for requirement " + refLabel(c.id)}
            onClick={() => {
              const source = document.querySelector<HTMLDetailsElement>(
                "#record-" + c.id + " details"
              )
              if (source) source.open = true
            }}
          >
            {refLabel(c.id)}
          </a>{" "}
          <label>
            <input
              className="screen"
              type="checkbox"
              checked={c.done}
              onChange={() =>
                setDraft({
                  ...draft,
                  checks: draft.checks.map((check, index) =>
                    n === index ? { ...check, done: !check.done } : check
                  ),
                })
              }
            />
            <span className="print-only check-mark" aria-hidden="true">
              {c.done ? "X" : ""}
            </span>
            <span>
              <strong>{c.action}</strong>
              <span className="pass-label">Pass condition</span> — {c.pass}
            </span>
          </label>
        </div>
      ))}
    </section>
  )
}

export function ApprovedBrief({
  leaveBrief,
  draft,
  hidden,
  setDraft,
  answer,
  edit,
  back,
}: Props) {
  const view = documentView(draft, hidden)
  const [title, setTitle] = useState<string>()
  const editing = title !== undefined
  const dirty = editing && title !== draft.title
  const { ask, dialog } = useConfirmation()
  const records = new Map(draft.approvedItems.map((i) => [i.id, i]))
  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])
  async function leave(next?: () => void) {
    if (
      dirty &&
      !(await ask({
        title: "Discard title changes?",
        detail: "Your saved project title will stay in the brief.",
        action: "Discard changes",
      }))
    )
      return
    setTitle(undefined)
    if (next) next()
    else
      requestAnimationFrame(() =>
        document.getElementById("edit-brief")?.focus()
      )
  }
  useImperativeHandle(leaveBrief, () => leave)
  const change = (id: string) => void leave(() => edit(id))
  return (
    <section className="brief publication" data-approved="true">
      {dialog}
      <div className="document-tools screen">
        <Button variant="ghost" onClick={() => leave(back)}>
          <ArrowLeft />
          Requirements
        </Button>
        <a href="#share-heading">
          <Share2 />
          Share
        </a>
        {!editing && (
          <Button
            variant="outline"
            id="edit-brief"
            onClick={() => setTitle(draft.title)}
          >
            <Pencil />
            Edit brief
          </Button>
        )}
      </div>
      <article className="paper-document" aria-labelledby="brief-heading">
        <div className="print-only imprint">BriefReady</div>
        <div className="approval-note">
          <CircleCheck />
          <span className="screen">
            Approved by you. Client sign-off is separate.
          </span>
          <span className="print-only">{view.approval}</span>
        </div>
        <h2 id="brief-heading" tabIndex={-1}>
          {view.title}
        </h2>
        <p className="document-summary">{view.summary}</p>
        {editing && (
          <form
            className="title-editor stack screen"
            onSubmit={(e) => {
              e.preventDefault()
              if (!title.trim()) return
              if (dirty)
                setDraft({ ...draft, title: title.trim(), renamed: true })
              setTitle(undefined)
              requestAnimationFrame(() =>
                document.getElementById("brief-heading")?.focus()
              )
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault()
                void leave()
              }
            }}
          >
            <label>
              Document title
              <input
                aria-label="Project brief"
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <p className="hint">
              Saving changes the title only. Editing commitments or checks
              requires reapproval.
            </p>
            <div className="actions">
              <Button type="submit" disabled={!title.trim()}>
                Save title
              </Button>
              <Button type="button" variant="outline" onClick={() => leave()}>
                Cancel
              </Button>
            </div>
          </form>
        )}
        <p className="source-hint screen">
          Select a reference to read the exact client wording.
        </p>
        {view.groups.map((g) => (
          <section key={g.kind} className="doc-group">
            <h3 id={"group-" + g.kind} tabIndex={-1}>
              {g.label}
            </h3>
            {g.rows.map((i) => (
              <article
                className={
                  "doc-row " +
                  (g.kind === "work" ? "commitment" : "context-item")
                }
                id={"record-" + i.id}
                key={i.id}
                tabIndex={-1}
              >
                <Reference item={records.get(i.id)!} />
                <div className="doc-wording">
                  {g.kind !== "work" && (
                    <span className="screen sr-only">
                      {kindLabels[i.kind]}{" "}
                    </span>
                  )}
                  <strong>{i.text}</strong>
                  {i.note && <p>{i.note}</p>}
                  {view.uncovered.some((v) => v.id === i.id) && (
                    <p className="needs-check">Needs a delivery check.</p>
                  )}
                  {editing && (
                    <Button
                      className="screen"
                      variant="ghost"
                      onClick={() => change(i.id)}
                    >
                      <Pencil />
                      {g.kind === "work"
                        ? "Edit commitment"
                        : "Edit " + kindLabels[g.kind].toLowerCase()}
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </section>
        ))}
        <section
          className={view.open.length ? "doc-group" : "doc-group screen"}
        >
          <h3 id="open-decisions" tabIndex={-1}>
            Open decisions ({view.open.length})
          </h3>
          {view.open.length ? (
            <p className="decision-note">
              These items remain outside the approved commitments.
              <span className="screen">
                {" "}
                Accepting a change requires reapproval.
              </span>
            </p>
          ) : (
            <p>No open decisions.</p>
          )}
          {view.open.map((i) => (
            <div className="doc-row open-line" id={"record-" + i.id} key={i.id}>
              <Reference item={records.get(i.id)!} />
              <div className="doc-wording">
                <strong>{i.text}</strong>
                {i.note && <p>{i.note}</p>}
                <Button
                  className="screen"
                  variant="ghost"
                  onClick={() => leave(() => answer(i.id))}
                >
                  Add answer
                </Button>
              </div>
            </div>
          ))}
        </section>
        <Checklist
          view={view}
          draft={draft}
          setDraft={setDraft}
          edit={change}
        />
      </article>
      <Share view={view} />
    </section>
  )
}
