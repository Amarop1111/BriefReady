import "./workspace.css"
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
  type MouseEventHandler,
} from "react"
import { EvidenceTrace } from "@/components/EvidenceTrace"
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
import {
  Workflow,
  RequirementList,
  ScopeSummary,
  type Stage,
  type Filter,
  type Grouping,
} from "@/components/WorkspaceTools"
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
  const [stage, setStage] = useState<Stage>(initialDemo ? "Clarify" : "Request")
  const [filter, setFilter] = useState<Filter>("all")
  const [grouping, setGrouping] = useState<Grouping>("none")
  const leaveBrief = useRef<((next: () => void) => void) | null>(null)
  const review = stage === "Approve" || stage === "Brief"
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
  const focusFrame = useRef(0)
  const followSource = useRef<() => void>(null)
  const anchor = useRef<{ button: HTMLButtonElement; top: number } | null>(null)
  useLayoutEffect(() => {
    const previous = anchor.current
    anchor.current = null
    if (!previous?.button.isConnected) return
    // A citation above the activated row may have folded away. Keep the
    // button under the pointer, accounting for native scroll anchoring.
    const delta = previous.button.getBoundingClientRect().top - previous.top
    if (delta) window.scrollBy({ top: delta, behavior: "instant" })
  }, [active])
  // Tag only the original result nodes. Filtering, regrouping and navigating
  // back can remount rows but must never replay the analysis sequence.
  useLayoutEffect(() => {
    if (
      !overview ||
      !matchMedia("(prefers-reduced-motion: no-preference)").matches
    )
      return
    const rows = document.querySelectorAll(
      "#scope .ai-overview ~ ol:first-of-type > li:nth-child(-n+4)"
    )
    for (const row of rows) {
      row.setAttribute("data-finding", "")
      const finish = (event: Event) => {
        if (event.target !== row) return
        row.removeAttribute("data-finding")
        row.removeEventListener("animationend", finish)
        row.removeEventListener("animationcancel", finish)
      }
      row.addEventListener("animationend", finish)
      row.addEventListener("animationcancel", finish)
    }
  }, [overview])
  const selected = items.find((i) => i.id === active)
  const questions = items
    .filter((i) => i.question)
    .sort((a, b) =>
      demo ? ["3", "5", "4"].indexOf(a.id) - ["3", "5", "4"].indexOf(b.id) : 0
    )
  const deliverables = items.filter(isDelivery).length
  const intake = !items.length && !draft && !editing
  const canReview = !!draft || (!!items.length && !!text.trim())
  function navigate(step: Stage) {
    const proceed = () => {
      setStage(step)
      focus(
        step === "Request"
          ? "source"
          : step === "Clarify"
            ? "scope"
            : "brief-heading"
      )
    }
    if (step !== "Brief" && leaveBrief.current) leaveBrief.current(proceed)
    else proceed()
  }
  function reveal(item: Item) {
    if (filter !== "all" && filter !== item.status) setFilter("all")
    setActive(item.id)
    setStage("Clarify")
    focus("item-" + item.id)
  }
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
      if (filter !== "all") setFilter("all")
      const remaining = pending.filter((r) => r.id !== reply.id)
      const next =
        remaining[pending.findIndex((r) => r.id === reply.id)] ??
        remaining.at(-1)
      focus(next ? "proposal-" + next.id : "item-" + affected)
    }
  }
  function focus(id: string) {
    cancelAnimationFrame(focusFrame.current)
    focusFrame.current = requestAnimationFrame(() => {
      const target = document.getElementById(id)
      if (!target?.getClientRects().length) return
      target.focus({ preventScroll: true })
      target.scrollIntoView({
        block: id === "scope" || id === "brief-heading" ? "start" : "nearest",
      })
    })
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
    setStage(load ? "Clarify" : "Request")
    setFilter("all")
    setGrouping("none")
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
      setFilter("all")
      setGrouping("none")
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
    setStage("Request")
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
    const item = items.find((i) => i.id === id)
    if (item && filter !== "all" && item.status !== filter) setFilter("all")
    setStage("Clarify")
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
    reveal(item)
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
        if (!items.length) setStage("Request")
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
          if (items.length === 1) setStage("Request")
          setActive("")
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
      <a className="skip" href={intake ? "#source" : "#scope"}>
        {intake ? "Skip to client request" : "Skip to requirements"}
      </a>
      <header className="workspace-bar">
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
          <Workflow
            current={stage}
            approved={approved}
            hasItems={!!items.length}
            canReview={canReview}
            editing={!!editing}
            pending={pending.length}
            go={navigate}
          />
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
      <main className={"container-main" + (intake ? " intake" : "")}>
        <div className="intro">
          <div>
            <div className="title">
              <h1 tabIndex={-1}>{intake ? "Start a brief" : "Scope review"}</h1>
              {!intake && (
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
              )}
            </div>
            {intake && (
              <p>
                Paste the client’s message to check the scope before you quote.
              </p>
            )}
          </div>
          {!intake && (
            <Button variant="outline" onClick={() => reset(false)}>
              <FilePlus2 />
              New request
            </Button>
          )}
        </div>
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
              setStage("Clarify")
              focus("pending-title")
            }}
          />
        )}
        <div
          data-stage={stage}
          className={"workspace" + (review ? " reviewing" : "")}
        >
          <div className="source-rail">
            <Request
              followSourceRef={followSource}
              reveal={reveal}
              add={() => edit(String(next))}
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
                setStage("Clarify")
                setFilter("all")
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
            {!review && !!items.length && !pending.length && (
              <ScopeSummary
                items={items}
                approved={approved}
                questions={questions.length}
              />
            )}
          </div>
          {!intake && (
            <div id="scope" tabIndex={-1}>
              <div role="status" className="decision-feedback">
                {!review && feedback && <span key={feedback}>{feedback}</span>}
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
                  back={() => {
                    setStage("Clarify")
                    focus("scope")
                  }}
                  leaveBrief={leaveBrief}
                  showBrief={stage === "Brief"}
                  viewBrief={() => navigate("Brief")}
                  approve={() => {
                    setApproved(true)
                    setStage("Brief")
                    setDraft(compose(items, draft, overview?.title))
                    focus("brief-heading")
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
                      aria-label="Add requirement"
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
                  {!!items.length && (
                    <p className="hint guide">
                      Select a requirement to check the client’s exact wording.
                    </p>
                  )}
                  {!!items.length && (
                    <RequirementList
                      items={items}
                      filter={filter}
                      grouping={grouping}
                      editing={!!editing}
                      onFilter={setFilter}
                      onGroup={setGrouping}
                    >
                      {(i) => (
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
                                onClick={({ currentTarget: button }) => {
                                  if (active === i.id) {
                                    followSource.current?.()
                                  } else {
                                    anchor.current = {
                                      button,
                                      top: button.getBoundingClientRect().top,
                                    }
                                  }
                                  setActive(i.id)
                                  setStage("Clarify")
                                }}
                              >
                                <span className="ref">{refLabel(i.id)}</span>
                                <span className="description">
                                  <strong>{i.text}</strong>
                                  {grouping !== "category" &&
                                    itemKind(i) !== "work" && (
                                      <span className="category">
                                        {kindLabels[itemKind(i)]}
                                      </span>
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
                                <div
                                  role="status"
                                  className={
                                    "citation" +
                                    (i.evidence[0]?.sourceId === "request"
                                      ? " linked"
                                      : "")
                                  }
                                >
                                  {i.evidence[0]?.sourceId === "request" ? (
                                    <>
                                      <q>{i.evidence[0].quote}</q>{" "}
                                      <a
                                        href="#source-title"
                                        onClick={() => followSource.current?.()}
                                      >
                                        View original
                                      </a>
                                    </>
                                  ) : i.evidence[0] ? (
                                    <q>{i.evidence[0].quote}</q>
                                  ) : (
                                    "Not stated in the request."
                                  )}
                                </div>
                              )}
                              {active === i.id &&
                                i.evidence[0]?.sourceId === "request" && (
                                  <EvidenceTrace />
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
                      )}
                    </RequirementList>
                  )}
                  {editing === String(next) && editor()}
                  {(!!items.length || !!draft) && (
                    <div className="panel-foot">
                      {filter === "all" ? (
                        <a href="#scope">Back to requirements</a>
                      ) : (
                        <span>Review includes all requirements.</span>
                      )}
                      <Button
                        disabled={!!editing || !canReview}
                        onClick={() => navigate(approved ? "Brief" : "Approve")}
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
              {!review && !!items.length && (
                <section
                  className="panel questions"
                  id="questions"
                  tabIndex={-1}
                >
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
                      Select an open requirement to add an answer or edit its
                      question.
                    </p>
                  ) : (
                    <ol>
                      {questions.map((i) => (
                        <li key={i.id}>
                          <div className="question">
                            {busy ? (
                              <span>{refLabel(i.id)}</span>
                            ) : (
                              <a
                                href={"#item-" + i.id}
                                aria-label={
                                  "Show requirement " + refLabel(i.id)
                                }
                                onClick={(event) => {
                                  event.preventDefault()
                                  reveal(i)
                                }}
                              >
                                {refLabel(i.id)}
                              </a>
                            )}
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
