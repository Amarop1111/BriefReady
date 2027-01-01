import {
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
  type MouseEventHandler,
} from "react"
import { motion, useReducedMotion } from "motion/react"
import {
  ArrowRight,
  BookOpen,
  CircleHelp,
  ClipboardList,
  FilePlus2,
  FlaskConical,
  ListChecks,
  LockKeyhole,
  MessagesSquare,
  Pencil,
  Plus,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Brief } from "@/components/Brief"
import { redact, withheld } from "@/lib/document"
import { useConfirmation } from "@/components/Confirmation"
import { CopyButton, Status } from "@/components/controls"
import { ItemEditor } from "@/components/ItemEditor"
import { Request } from "@/components/Request"
import { example, sample } from "@/lib/example"
import { AnswerDialog, Proposals } from "@/components/Clarify"
import {
  applied,
  compose,
  isDelivery,
  itemKind,
  kindLabels,
  refLabel,
  revise,
  type Item,
  type Reply,
} from "@/lib/scope"

export type SessionControls = {
  enter: (entry: "blank" | "example") => Promise<boolean>
}

export function App({
  initialDemo = true,
  home,
  ref,
}: {
  initialDemo?: boolean
  home?: MouseEventHandler<HTMLAnchorElement>
  ref?: Ref<SessionControls>
}) {
  const [overview, setOverview] = useState<{ title: string; summary: string }>()
  const [demo, setDemo] = useState(initialDemo)
  const [text, setText] = useState(initialDemo ? example : "")
  const [items, setItems] = useState(initialDemo ? sample : [])
  const [next, setNext] = useState(initialDemo ? sample.length + 1 : 1)
  const [active, setActive] = useState(initialDemo ? "1" : "")
  const [editing, setEditing] = useState("")
  const [error, setError] = useState(false)
  const [review, setReview] = useState(false)
  const [approved, setApproved] = useState(false)
  const [draft, setDraft] = useState<ReturnType<typeof compose>>()
  const [version, bump] = useState(0)
  const [answering, setAnswering] = useState("")
  const [replies, setReplies] = useState<Reply[]>([])
  const [customPreview, setCustomPreview] = useState<string>()
  const { ask, dialog } = useConfirmation()
  const [feedback, setFeedback] = useState("")
  const pending = replies.filter((r) => r.decision === "pending")
  const hidden = [
    ...(customPreview === undefined ? [] : withheld(text, customPreview)),
    ...replies.flatMap((r) => r.hidden ?? []),
  ]
  const busy = !!editing || !!pending.length
  const help = useRef<HTMLDialogElement>(null)
  const reduce = useReducedMotion()
  const selected = items.find((i) => i.id === active)
  const questions = items
    .filter((i) => i.question)
    .sort((a, b) =>
      demo ? ["3", "5", "4"].indexOf(a.id) - ["3", "5", "4"].indexOf(b.id) : 0
    )
  const confirmed = items.filter((i) => i.status === "confirmed").length
  const deliverables = items.filter(isDelivery).length
  const stage = review ? (approved ? 3 : 2) : items.length ? 1 : 0
  function decide(change: Reply) {
    const reply =
      change.additional && change.decision === "accepted"
        ? { ...change, addedId: String(next) }
        : change
    const affected = reply.addedId ?? reply.target
    const message =
      reply.decision === "pending"
        ? "Proposal saved. Review before accepting."
        : reply.decision === "rejected"
          ? "Change rejected."
          : reply.unresolved
            ? "Details saved. The question stays open."
            : "Change accepted. Review the scope before approval."
    setFeedback(refLabel(affected) + " " + message)
    setReplies(replies.map((r) => (r.id === reply.id ? reply : r)))
    if (reply.decision === "accepted") {
      const target = items.find((i) => i.id === reply.target)!
      const updated = applied(target, reply)
      if (reply.addedId) {
        setItems([...items, updated])
        setNext(next + 1)
      } else {
        setItems(items.map((i) => (i === target ? updated : i)))
      }
      setApproved(false)
    }
    if (reply.decision !== "pending") {
      setActive(affected)
      const remaining = pending.filter((r) => r.id !== reply.id)
      const next =
        remaining[pending.findIndex((r) => r.id === reply.id)] ??
        remaining.at(-1)
      focus(next ? "proposal-" + next.id : "item-" + affected)
    }
  }
  function focus(id: string) {
    requestAnimationFrame(() => document.getElementById(id)?.focus())
  }
  async function reset(load: boolean, pristine = false) {
    if (
      !pristine &&
      (text || items.length || draft || editing) &&
      !(await ask({
        title: load
          ? "Replace this session with the example?"
          : "Start a new request?",
        detail:
          "This clears the current request, requirements, answers and any draft.",
        action: load ? "Replace session" : "Clear session",
        cancel: "Keep session",
      }))
    )
      return false
    setOverview(undefined)
    setFeedback("")
    setReplies([])
    setCustomPreview(undefined)
    setAnswering("")
    setDemo(load)
    setText(load ? example : "")
    setItems(load ? sample : [])
    setNext(load ? sample.length + 1 : 1)
    setActive(load ? "1" : "")
    setEditing("")
    setError(false)
    setReview(false)
    setDraft(undefined)
    setApproved(false)
    bump(version + 1)
    if (!load) focus("source")
    return true
  }
  useImperativeHandle(ref, () => ({
    async enter(entry) {
      if (entry === "example") return demo || reset(true)
      // A fresh example can give way to intake. Never discard edited work.
      if (
        demo &&
        items === sample &&
        !busy &&
        !replies.length &&
        !draft &&
        !answering &&
        !review
      ) {
        return reset(false, true)
      }
      return true
    },
  }))
  async function change(value: string, custom: boolean) {
    const loseDemo = demo && (items !== sample || !!replies.length || !!draft)
    if (
      (loseDemo || custom) &&
      !(await ask({
        title: "Edit the original request?",
        detail:
          (loseDemo
            ? "This clears your example work and starts a manual request. "
            : "") + (custom ? "Your custom privacy preview will reset." : ""),
        action: "Edit request",
        cancel: "Keep original",
      }))
    )
      return false
    setFeedback("")
    if (demo) {
      setReplies([])
      setDraft(undefined)
      setDemo(false)
      setItems([])
      setNext(1)
      setActive("")
    } else setItems(revise(items, text, value))
    setApproved(false)
    setOverview(undefined)
    setText(value)
    setError(false)
    setReview(false)
    setEditing("")
    return true
  }
  function edit(id: string) {
    setFeedback("")
    if (!text.trim()) {
      setError(true)
      focus("source")
      return
    }
    setReview(false)
    setEditing(id)
    setActive(id)
  }
  function save(item: Item) {
    const exists = items.some((i) => i.id === item.id)
    setItems(
      exists
        ? items.map((i) => (i.id === item.id ? item : i))
        : [...items, item]
    )
    if (!exists) setNext(next + 1)
    setApproved(false)
    setEditing("")
    setActive(item.id)
    focus("item-" + item.id)
  }
  function showReview(value: boolean) {
    setReview(value)
    focus(value ? "brief-heading" : "scope")
  }
  const editor = (item?: Item) => (
    <ItemEditor
      key={editing}
      id={editing}
      source={text}
      item={item}
      full={questions.length >= 3 && !item?.question}
      save={save}
      cancel={() => {
        setEditing("")
        focus(item ? "item-" + item.id : "add")
      }}
      remove={async () => {
        if (
          await ask({
            title: "Remove this requirement?",
            detail:
              "This also removes its question and any delivery checks from the current scope.",
            action: "Remove requirement",
          })
        ) {
          setItems(items.filter((i) => i.id !== editing))
          setEditing("")
          setApproved(false)
          focus("add")
        }
      }}
    />
  )
  return (
    <>
      {dialog}
      <a className="skip" href="#scope">
        Skip to requirements
      </a>
      <header>
        <div className="container-main flex items-center justify-between">
          <a
            className="brand"
            href="/"
            onClick={home}
            aria-label="BriefReady home"
          >
            <img src="/brief.svg" alt="" width="34" height="34" />
            BriefReady
          </a>
          <div className="tools">
            <span>
              <LockKeyhole />
              {demo ? "Local only" : "AI optional"}
            </span>
            <Button
              variant="ghost"
              onClick={() => help.current?.showModal()}
              aria-label="How it works"
            >
              <CircleHelp />
              <span>How it works</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="container-main">
        <div className="intro">
          <div>
            <div className="title">
              <h1 tabIndex={-1}>Scope review</h1>
              <span className="mode">
                {demo ? (
                  <>
                    <FlaskConical />
                    Local demo
                  </>
                ) : (
                  <>
                    <Pencil />
                    {overview ? "AI review" : "Manual"}
                  </>
                )}
              </span>
            </div>
            <p>Clarify client requirements before you quote a project.</p>
          </div>
          {(!!text || !!items.length || !!draft) && (
            <Button variant="outline" onClick={() => reset(false)}>
              <FilePlus2 />
              New request
            </Button>
          )}
        </div>
        <ol className="steps" aria-label="Workflow">
          {["Request", "Clarify", "Approve", "Brief"].map((s, n) => (
            <li key={s} aria-current={stage === n ? "step" : undefined}>
              {s}
            </li>
          ))}
        </ol>
        {answering && (
          <AnswerDialog
            hidden={hidden}
            initial={answering}
            demo={demo}
            items={items.filter((i) => i.status !== "confirmed")}
            close={() => setAnswering("")}
            submit={(changes, preview) => {
              const hidden = withheld(changes[0].answer, preview)
              setFeedback("")
              setReplies([
                ...replies,
                ...changes.map((r) => ({ ...r, hidden })),
              ])
              setAnswering("")
              setReview(false)
              focus("pending-title")
            }}
          />
        )}
        <div className={"workspace" + (review ? " reviewing" : "")}>
          <Request
            key={version}
            custom={customPreview}
            setCustom={setCustomPreview}
            text={text}
            change={change}
            demo={demo}
            canAnalyse={!demo && !items.length && !draft && !busy}
            analysed={(result, findings) => {
              setOverview({ title: result.title, summary: result.summary })
              setItems(findings)
              setNext(findings.length + 1)
              setActive(findings[0].id)
              setError(false)
              focus("scope")
            }}
            active={
              review || pending.length || editing === active
                ? undefined
                : selected
            }
            editing={busy}
            error={error}
            reset={reset}
          />
          <div id="scope" tabIndex={-1}>
            <div role="status" className="decision-feedback">
              {!review && feedback}
            </div>
            {pending.length ? (
              <Proposals items={items} pending={pending} update={decide} />
            ) : review ? (
              <Brief
                items={items}
                hidden={hidden}
                answer={setAnswering}
                edit={edit}
                approved={approved}
                draft={draft}
                setDraft={setDraft}
                back={() => showReview(false)}
                approve={() => {
                  setApproved(true)
                  setDraft(compose(items, draft))
                  requestAnimationFrame(() => {
                    const heading = document.getElementById("brief-heading")
                    heading?.focus()
                    heading?.scrollIntoView({ block: "start" })
                  })
                }}
              />
            ) : (
              <section className="panel">
                <div className="section-head">
                  <h2>
                    <ClipboardList />
                    Requirements
                  </h2>
                  <Button
                    variant="ghost"
                    id="add"
                    disabled={!!editing}
                    onClick={() => edit(String(next))}
                  >
                    <Plus />
                    Add<span className="wide"> requirement</span>
                  </Button>
                </div>
                {overview && (
                  <div className="ai-overview">
                    <strong>{overview.title}</strong>
                    <p>{overview.summary}</p>
                    <p className="hint">
                      Gemini suggestions. Check each claim and delivery test
                      against the source before approval.
                    </p>
                  </div>
                )}
                {items.length > 0 && (
                  <p className="hint guide">
                    Select a reference to trace its source. Confirmed means
                    stated by the client. {deliverables} delivery{" "}
                    {deliverables === 1 ? "item" : "items"}{" "}
                    {approved ? "approved" : "ready to approve"}.
                  </p>
                )}
                {!items.length && !editing && (
                  <div className="empty">
                    <ListChecks />
                    <h3>Build your scope</h3>
                    <p>
                      Enter the client’s message, then add requirements and link
                      the exact wording. Or review a masked copy and send it to
                      Gemini before adding requirements.
                    </p>
                    <Button
                      variant="outline"
                      onClick={() =>
                        text.trim() ? edit(String(next)) : focus("source")
                      }
                    >
                      {text.trim()
                        ? "Add first requirement"
                        : "Enter a request"}
                    </Button>
                  </div>
                )}
                <ol>
                  {items.map((i) => (
                    <li key={i.id}>
                      {editing === i.id ? (
                        editor(i)
                      ) : (
                        <div
                          className={
                            "row" + (active === i.id ? " selected" : "")
                          }
                        >
                          <button
                            id={"item-" + i.id}
                            className="pick"
                            aria-pressed={active === i.id}
                            onClick={() => setActive(i.id)}
                          >
                            <span className="ref">{refLabel(i.id)}</span>
                            <span className="description">
                              <strong>{i.text}</strong>
                              {(i.kind || itemKind(i) !== "work") && (
                                <span>{kindLabels[itemKind(i)]}</span>
                              )}
                              {i.note && <span>{i.note}</span>}
                            </span>
                            <Status value={i.status} />
                          </button>
                          <Button
                            aria-label={"Edit " + i.text}
                            disabled={!!editing}
                            variant="ghost"
                            onClick={() => edit(i.id)}
                          >
                            <Pencil />
                          </Button>
                          {active === i.id && (
                            <motion.div
                              key={i.id}
                              role="status"
                              className={
                                "citation" +
                                (i.evidence[0]?.sourceId === "request"
                                  ? " linked"
                                  : "")
                              }
                              initial={reduce ? false : { opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.16 }}
                            >
                              {i.evidence[0]?.sourceId === "request" ? (
                                <>
                                  <q>{i.evidence[0].quote}</q>{" "}
                                  <a href="#source-title">View original</a>
                                </>
                              ) : i.evidence[0] ? (
                                <q>{i.evidence[0].quote}</q>
                              ) : (
                                "Not stated in the request."
                              )}
                            </motion.div>
                          )}
                          {active === i.id && (
                            <div className="row-more">
                              {i.status !== "confirmed" && (
                                <Button
                                  disabled={busy}
                                  variant="outline"
                                  onClick={() => setAnswering(i.id)}
                                >
                                  Add answer
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {replies.some(
                        (r) => (r.addedId ?? r.target) === i.id
                      ) && (
                        <details className="history">
                          <summary>Client answers {refLabel(i.id)}</summary>
                          {replies
                            .filter((r) => (r.addedId ?? r.target) === i.id)
                            .map((r) => (
                              <p key={r.id}>
                                <q>{r.answer}</q> ({r.decision})
                              </p>
                            ))}
                          {i.evidence
                            .filter((e) => e.sourceId === "request")
                            .map((e) => (
                              <p key={e.sourceId}>
                                Original <q>{e.quote}</q>
                              </p>
                            ))}
                        </details>
                      )}
                    </li>
                  ))}
                </ol>
                {editing === String(next) && editor()}
                {(!!items.length || !!draft) && (
                  <div className="panel-foot">
                    <span>
                      {confirmed} confirmed <span className="divider" />{" "}
                      {items.length - confirmed} open
                    </span>
                    <Button
                      disabled={!!editing || (!draft && !text.trim())}
                      onClick={() => showReview(true)}
                    >
                      {approved
                        ? "View brief"
                        : draft && !deliverables
                          ? "Previous draft"
                          : "Review brief"}
                      <ArrowRight />
                    </Button>
                    {!deliverables && (
                      <p className="hint">
                        Link confirmed delivery work to approve your scope.
                      </p>
                    )}
                    {draft && !approved && (
                      <p className="hint">
                        Draft out of date. Reapproval required before you can
                        copy or print the updated brief.
                      </p>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
          {!review && (
            <section className="panel questions" id="questions">
              <div className="section-head">
                <h2>
                  <MessagesSquare />
                  Priority questions
                </h2>
                {!!questions.length && (
                  <CopyButton
                    label="Copy questions"
                    text={redact(
                      questions.map((i) => i.question).join("\n"),
                      hidden
                    )}
                  />
                )}
              </div>
              {!questions.length ? (
                <p className="hint">
                  {items.length
                    ? "Select an open requirement to add an answer or edit its question."
                    : "Write up to three priority questions as you add requirements."}
                </p>
              ) : (
                <ol>
                  {questions.map((i) => (
                    <li key={i.id}>
                      <div className="question">
                        <span>{refLabel(i.id)}</span>
                        <div>
                          {i.question}
                          {i.reason && <p className="hint">{i.reason}</p>}
                        </div>
                        <Button
                          variant="ghost"
                          disabled={busy}
                          onClick={() => setAnswering(i.id)}
                        >
                          Add answer
                        </Button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
        </div>
        <footer>Session only. Refreshing clears your changes.</footer>
      </main>
      <dialog ref={help} aria-labelledby="help-title">
        <div className="section-head">
          <h2 id="help-title">
            <BookOpen />
            How it works
          </h2>
          <Button
            variant="ghost"
            aria-label="Close"
            onClick={() => help.current?.close()}
          >
            <X />
          </Button>
        </div>
        <ol className="help-steps">
          <li>
            <FilePlus2 />
            <span>
              <strong>Request</strong>Paste a message and check privacy masks.
            </span>
          </li>
          <li>
            <MessagesSquare />
            <span>
              <strong>Clarify</strong>Link answers and accept or reject each
              change.
            </span>
          </li>
          <li>
            <ListChecks />
            <span>
              <strong>Approve</strong>Check confirmed scope and leave gaps open.
            </span>
          </li>
          <li>
            <ClipboardList />
            <span>
              <strong>Brief</strong>Copy or print the brief and track delivery.
            </span>
          </li>
        </ol>
        <p className="hint">
          The example stays local. Gemini receives only previews you explicitly
          send. Refresh clears your session.
        </p>
      </dialog>
    </>
  )
}
export default App
