import { Fragment, useState, type ReactNode } from "react"
import {
  Check,
  ChevronDown,
  ListFilter,
  ListChecks,
  MessagesSquare,
} from "lucide-react"
import {
  deliveryChecks,
  isDelivery,
  itemKind,
  kindLabels,
  type Item,
} from "@/lib/scope"

const steps = ["Request", "Clarify", "Approve", "Brief"] as const
export type Stage = (typeof steps)[number]

export function Workflow({
  current,
  approved,
  hasItems,
  canReview,
  editing,
  pending,
  go,
}: {
  current: Stage
  approved: boolean
  hasItems: boolean
  canReview: boolean
  editing: boolean
  pending: number
  go: (step: Stage) => void
}) {
  const [notice, setNotice] = useState<Stage>()
  const blocked = editing
    ? "Save or cancel the requirement edit first."
    : pending
      ? "Review each proposed change before leaving clarification."
      : ""
  const reasons = {
    Request: blocked,
    Clarify:
      blocked ||
      (hasItems
        ? ""
        : "Add a requirement manually or analyse the request first."),
    Approve:
      blocked ||
      (canReview
        ? ""
        : "Add requirements with a client request to review the scope."),
    Brief:
      blocked ||
      (approved ? "" : "Approve the current scope to open the brief."),
  }

  return (
    <nav aria-label="Workflow">
      <ol className="steps">
        {steps.map((step, index) => {
          const active = current === step
          const done =
            !active &&
            (approved ||
              (step === "Request" && hasItems) ||
              (step === "Clarify" && current === "Approve"))
          const reason = reasons[step]
          return (
            <li key={step}>
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                aria-disabled={!!reason}
                aria-label={step}
                aria-description={reason || (done ? "Completed" : undefined)}
                onFocus={() => setNotice(step)}
                onBlur={() => setNotice(undefined)}
                onMouseEnter={() => setNotice(step)}
                onMouseLeave={() => setNotice(undefined)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setNotice(undefined)
                }}
                onClick={(event) => {
                  if (reason) {
                    event.currentTarget.focus()
                    setNotice(step)
                  } else {
                    setNotice(undefined)
                    go(step)
                  }
                }}
              >
                <span aria-hidden="true">{done ? <Check /> : index + 1}</span>
                {step}
              </button>
              {reason && notice === step && (
                <span className="step-hint" role="tooltip">
                  {reason}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

// Replace just the changed numeral. The accessible value is always final.
function Count({ value }: { value: number }) {
  return (
    <span className="metric-value" key={value}>
      {value}
    </span>
  )
}

export function ScopeSummary({
  items,
  approved,
  questions,
}: {
  items: Item[]
  approved: boolean
  questions: number
}) {
  const [expanded, setExpanded] = useState(false)
  const delivery = items.filter(isDelivery)
  const covered = delivery.filter((i) => deliveryChecks(i).length).length
  const facts = items.filter((i) => i.status === "confirmed")
  const constraints = facts.filter((i) => itemKind(i) === "constraint").length
  const exclusions = facts.filter((i) => itemKind(i) === "exclusion").length
  const count = delivery.length
  return (
    <section className="scope-summary" aria-label="Scope summary">
      <h2>
        <ListChecks />
        Scope summary
      </h2>
      <button
        className="summary-toggle"
        aria-expanded={expanded}
        aria-controls="summary-details"
        onClick={() => setExpanded(!expanded)}
      >
        <ListChecks />
        Scope summary
        <ChevronDown />
      </button>
      <div id="summary-details">
        <dl aria-live="polite" aria-atomic="true">
          <div>
            <dt>
              {approved ? "Approved commitments" : "Confirmed delivery items"}
            </dt>
            <dd>
              <Count value={count} />
            </dd>
          </div>
          <div>
            <dt>Unresolved items</dt>
            <dd>
              <Count value={items.length - facts.length} />
            </dd>
          </div>
          {!!constraints && (
            <div>
              <dt>Confirmed constraints</dt>
              <dd>
                <Count value={constraints} />
              </dd>
            </div>
          )}
          {!!exclusions && (
            <div>
              <dt>Confirmed exclusions</dt>
              <dd>
                <Count value={exclusions} />
              </dd>
            </div>
          )}
          {!!count && (
            <div>
              <dt>Delivery items with checks</dt>
              <dd>
                <Count value={covered} /> of <Count value={count} />
              </dd>
            </div>
          )}
        </dl>
        <p className="hint">
          {approved
            ? "Approved by you. Client sign-off is separate."
            : "Confirmed means stated by the client. You approve delivery commitments separately."}
        </p>
      </div>
      {!!questions && (
        <a href="#questions">
          <MessagesSquare />
          <span>
            Priority questions (<Count value={questions} />)
          </span>
        </a>
      )}
    </section>
  )
}

const statuses = {
  all: "All",
  confirmed: "Confirmed",
  unclear: "Unclear",
  missing: "Missing",
}
export type Filter = keyof typeof statuses
export type Grouping = "none" | "status" | "category"

export function RequirementList({
  items,
  filter,
  grouping,
  onFilter,
  onGroup,
  editing,
  children,
}: {
  items: Item[]
  filter: Filter
  grouping: Grouping
  onFilter: (filter: Filter) => void
  onGroup: (grouping: Grouping) => void
  editing: boolean
  children: (item: Item) => ReactNode
}) {
  const rows = (value: Filter) =>
    items.filter((i) => value === "all" || i.status === value)
  const visible = rows(filter)
  const groups = new Map<string, Item[]>()
  for (const item of visible) {
    const label =
      grouping === "status"
        ? statuses[item.status]
        : grouping === "category"
          ? kindLabels[itemKind(item)]
          : ""
    const group = groups.get(label)
    if (group) group.push(item)
    else groups.set(label, [item])
  }

  return (
    <>
      <div className="list-tools">
        <div role="group" aria-label="Filter requirements">
          {(Object.keys(statuses) as Filter[]).map((key) => (
            <button
              type="button"
              key={key}
              disabled={editing}
              aria-pressed={filter === key}
              onClick={() => onFilter(key)}
            >
              {statuses[key]} <Count value={rows(key).length} />
            </button>
          ))}
        </div>
        <label>
          <span>Group by</span>
          <ListFilter />
          <select
            aria-label="Group requirements"
            value={grouping}
            disabled={editing}
            onChange={(e) => onGroup(e.target.value as Grouping)}
          >
            <option value="none">No grouping</option>
            <option value="status">By status</option>
            <option value="category">By category</option>
          </select>
          <ChevronDown />
        </label>
      </div>
      <span className="sr-only" role="status">
        Showing {visible.length} of {items.length} requirements
      </span>
      {!visible.length && (
        <p className="no-results">
          No {statuses[filter].toLowerCase()} requirements.{" "}
          <button disabled={editing} onClick={() => onFilter("all")}>
            Show all
          </button>
        </p>
      )}
      {Array.from(groups, ([label, group]) => (
        <Fragment key={label}>
          {label && (
            <h3 className="group-title">
              {label} <span>({group.length})</span>
            </h3>
          )}
          <ol aria-label={label || "Requirements"}>{group.map(children)}</ol>
        </Fragment>
      ))}
    </>
  )
}
