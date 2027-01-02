import type { Ref } from "react"
import { ArrowLeft, FileCheck2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  deliveryChecks,
  compose,
  isDelivery,
  itemKind,
  kindLabels,
  refLabel,
  type Item,
  type Draft,
} from "@/lib/scope"
import { ApprovedBrief } from "./ApprovedBrief"
import { coverageText } from "@/lib/document"

function Evidence({ item }: { item: Item }) {
  if (!item.evidence.length) return null
  return (
    <details className="screen">
      <summary>
        Source evidence <span className="ref">{refLabel(item.id)}</span>
      </summary>
      {item.evidence.map((e) => (
        <p key={e.sourceId}>
          {e.sourceId === "request" ? "Request" : "Client answer"}{" "}
          <q>{e.quote}</q>
        </p>
      ))}
    </details>
  )
}

function Reapproval({ draft, items }: { draft: Draft; items: Item[] }) {
  const previous = draft.approvedItems
  const changed = items.filter((i) => !previous.includes(i))
  const removed = previous.filter((i) => !items.some((v) => v.id === i.id))
  const completed = draft.checks.filter((c) => c.done).length
  const retained = compose(items, draft).checks.filter((c) => c.done).length
  return (
    <div className="reapproval">
      <strong>Reapproval required</strong>
      <p>
        The previous draft is out of date. Review the current scope before
        replacing it.
      </p>
      {!!changed.length && (
        <p>Review {changed.map((i) => refLabel(i.id)).join(", ")}</p>
      )}
      {!!removed.length && (
        <p>Removed {removed.map((i) => refLabel(i.id)).join(", ")}</p>
      )}
      {!!completed && (
        <p>
          {retained} of {completed} completed checks will stay checked. Changed
          or removed checks lose their completion.
        </p>
      )}
    </div>
  )
}

type Props = {
  leaveBrief: Ref<(next: () => void) => void>
  showBrief: boolean
  viewBrief: () => void
  hidden: string[]
  items: Item[]
  draft?: Draft
  setDraft: (draft: Draft) => void
  back: () => void
  approved: boolean
  approve: () => void
  answer: (id: string) => void
  edit: (id: string) => void
}

export function Brief({
  leaveBrief,
  showBrief,
  viewBrief,
  hidden,
  items,
  draft,
  setDraft,
  back,
  approved,
  approve,
  answer,
  edit,
}: Props) {
  if (showBrief && approved && draft)
    return (
      <ApprovedBrief
        leaveBrief={leaveBrief}
        draft={draft}
        hidden={hidden}
        setDraft={setDraft}
        back={back}
        answer={answer}
        edit={edit}
      />
    )
  const open = items.filter((i) => i.status !== "confirmed")
  const ready = items.filter(isDelivery).map((item) => ({
    ...item,
    suggested: !item.criteria?.length,
    criteria: deliveryChecks(item),
  }))
  const context = items.filter(
    (i) => i.status === "confirmed" && !isDelivery(i)
  )
  const groups = [
    {
      title: "Project constraints and context",
      rows: context.filter((i) =>
        ["constraint", "asset"].includes(itemKind(i))
      ),
    },
    {
      title: "Explicit exclusions",
      rows: context.filter((i) => itemKind(i) === "exclusion"),
    },
    {
      title: "Future considerations",
      rows: context.filter((i) => itemKind(i) === "future"),
    },
    {
      title: "Outstanding dependencies",
      rows: context.filter((i) => itemKind(i) === "dependency"),
    },
  ]
  const coverage = coverageText(
    ready.length,
    ready.filter((i) => !i.criteria.length).length
  )
  return (
    <section className="panel brief">
      <div className="actions screen">
        <Button variant="ghost" onClick={back}>
          <ArrowLeft />
          Requirements
        </Button>
      </div>
      <h2 id="brief-heading" tabIndex={-1}>
        <FileCheck2 />
        Review scope
      </h2>
      {draft && !approved && <Reapproval draft={draft} items={items} />}
      <p className="hint">
        Only confirmed delivery work becomes a commitment. Other facts and open
        decisions appear separately in the brief.
      </p>
      <div className="review-summary">
        <strong>{coverage}</strong>
        <span>
          Delivery checks (
          {ready.reduce((count, i) => count + i.criteria.length, 0)})
        </span>
        <a href="#open-decisions">Open decisions ({open.length})</a>
      </div>
      <h3>Confirmed delivery commitments ({ready.length})</h3>
      {ready.map((i) => (
        <article className="commitment" key={i.id}>
          <strong>
            <span className="ref">{refLabel(i.id)}</span> {i.text}
          </strong>
          {i.note && <p>{i.note}</p>}
          <Evidence item={i} />
          {i.criteria?.map((c, n) => (
            <div className="hint test-preview" key={n}>
              <strong>
                {i.suggested ? "Suggested check" : "Delivery check"} {n + 1}
              </strong>
              <p>{c.action}</p>
              <p>{c.pass}</p>
            </div>
          ))}
          {!i.criteria.length && <p>Needs a delivery check.</p>}

          <Button
            className="screen"
            variant="outline"
            onClick={() => edit(i.id)}
          >
            {i.criteria?.length ? "Edit commitment" : "Add delivery check"}
          </Button>
        </article>
      ))}
      {groups.map(
        ({ title, rows }) =>
          rows.length > 0 && (
            <section key={title} className="context-group">
              <h3>
                {title} ({rows.length})
              </h3>
              {rows.map((i) => (
                <article key={i.id} className="context-item">
                  <strong>
                    <span className="ref">{refLabel(i.id)}</span>{" "}
                    {kindLabels[itemKind(i)]}
                  </strong>
                  <p>
                    {i.text}
                    {i.note && " · " + i.note}
                  </p>
                  <Evidence item={i} />

                  <Button
                    className="screen"
                    variant="ghost"
                    onClick={() => edit(i.id)}
                  >
                    Edit {kindLabels[itemKind(i)].toLowerCase()}
                  </Button>
                </article>
              ))}
            </section>
          )
      )}
      <h3 id="open-decisions" tabIndex={-1}>
        Open decisions ({open.length})
      </h3>
      {!!open.length && (
        <p className="unresolved">
          These decisions may affect scope, cost or delivery. They stay open
          after approval.
        </p>
      )}
      {!open.length && <p>No open decisions.</p>}
      {open.map((i) => (
        <div key={i.id} className="open-line">
          <div>
            <span className="ref">{refLabel(i.id)}</span>{" "}
            {itemKind(i) !== "work" && kindLabels[itemKind(i)] + " · "}
            {i.question || i.text}
            {i.note && <p className="hint">{i.note}</p>}
            {i.reason && <p className="hint screen">{i.reason}</p>}
            <Evidence item={i} />
          </div>
          <Button
            variant="ghost"
            className="screen"
            onClick={() => answer(i.id)}
          >
            Add answer
          </Button>
        </div>
      ))}

      {!ready.length && (
        <p>Confirm at least one delivery item with evidence before approval.</p>
      )}
      {draft && !approved && (
        <details>
          <summary>Previous draft (out of date)</summary>
          <strong>{draft.title}</strong>
          <p className="whitespace-pre-wrap">{draft.body}</p>
        </details>
      )}
      <div className="approval-action">
        <p className="hint">
          {approved
            ? "Approved by you. Client sign-off is separate."
            : "You approve this revision for your brief and checklist. This does not imply client sign-off."}
        </p>
        {approved ? (
          <Button onClick={viewBrief}>View brief</Button>
        ) : (
          <Button disabled={!ready.length} onClick={approve}>
            Approve scope
          </Button>
        )}
      </div>
    </section>
  )
}
