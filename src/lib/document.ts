import {
  isDelivery,
  itemKind,
  kindLabels,
  mask,
  refLabel,
  relinkNotice,
  type Draft,
  type Item,
} from "./scope"

// A manually edited preview can remove more than the automatic contact masks.
// Keep those words out of authored text and derived checks as well.
const words = /[\p{L}\p{M}\p{N}_]+/gu
export function redact(value: string, hidden: string[]) {
  const privateWords = new Set(hidden)
  return mask(value).replace(words, (word) =>
    privateWords.has(word.toLowerCase()) ? "[Hidden]" : word
  )
}

export function withheld(original: string, preview: string) {
  const before = mask(original)
  if (before === preview) return []
  const visible = new Map<string, number>()
  for (const word of preview.toLowerCase().match(words) ?? []) {
    visible.set(word, (visible.get(word) ?? 0) + 1)
  }
  const hidden = new Set<string>()
  for (const word of before.toLowerCase().match(words) ?? []) {
    const remaining = visible.get(word) ?? 0
    if (!remaining) hidden.add(word)
    else visible.set(word, remaining - 1)
  }
  return [...hidden]
}

export function coverageText(total: number, uncovered: number) {
  if (total === 1)
    return uncovered
      ? "1 deliverable needs a check"
      : "1 deliverable has checks"
  return total - uncovered + " of " + total + " deliverables have checks"
}

const sections = [
  ["work", "Approved delivery commitments"],
  ["constraint", "Project constraints"],
  ["exclusion", "Explicit exclusions"],
  ["asset", "Existing assets"],
  ["dependency", "Outstanding dependencies"],
  ["future", "Future considerations"],
] as const

function heading(value: string) {
  // Capitalize ordinary sentence openings without changing mixed-case names or codes.
  return value.replace(/^[a-z](?=[a-z]+(?:['’][a-z]+)?(?:[.,!?\s]|$))/, (c) =>
    c.toUpperCase()
  )
}

export function documentView(draft: Draft, hidden: string[]) {
  function safe(value: string) {
    return redact(value, hidden)
  }
  const title = draft.renamed ? safe(draft.title) : heading(safe(draft.title))
  const checks = draft.checks.map(({ id, action, pass, done }) => ({
    id,
    action: safe(action),
    pass: safe(pass),
    done,
  }))
  function row(item: Item) {
    const open = item.status !== "confirmed"
    const text = safe((open && item.question) || item.text)
    const kind = itemKind(item)
    const prefix = open && kind !== "work" ? kindLabels[kind] + " — " : ""
    const note = item.note === relinkNotice ? "" : safe(item.note)
    return {
      id: item.id,
      text: prefix + heading(text),
      note: note === text ? "" : note,
      kind,
    }
  }
  const items = draft.approvedItems
  const groups = sections
    .map(([kind, label]) => ({
      kind,
      label,
      rows: items
        .filter((i) => i.status === "confirmed" && itemKind(i) === kind)
        .map(row),
    }))
    .filter((group) => group.rows.length)
  const open = items.filter((i) => i.status !== "confirmed").map(row)
  const delivery = items.filter(isDelivery)
  const coveredIds = new Set(checks.map((c) => c.id))
  const uncovered = delivery.filter((i) => !coveredIds.has(i.id)).map(row)
  const complete = checks.filter((c) => c.done).length
  const coverage = coverageText(delivery.length, uncovered.length)
  const progress =
    complete +
    " of " +
    checks.length +
    (checks.length === 1 ? " check" : " checks") +
    " completed"
  const summary =
    delivery.length +
    (delivery.length === 1 ? " delivery commitment" : " delivery commitments") +
    (open.length
      ? " and " +
        open.length +
        (open.length === 1 ? " open decision." : " open decisions.")
      : ". No open decisions.")
  const approval =
    "Scope approved by the preparer. Client sign-off is separate."
  const lines = (rows: ReturnType<typeof row>[]) =>
    rows
      .map(
        (r) =>
          refLabel(r.id) + " " + r.text + (r.note ? "\n     " + r.note : "")
      )
      .join("\n")
  const brief = [
    title,
    approval,
    summary,
    ...groups.map((g) => g.label + "\n" + lines(g.rows)),
    "Open decisions\n" + (lines(open) || "None"),
  ].join("\n\n")
  const checklist = [
    "Delivery checklist",
    coverage,
    progress,
    ...uncovered.map(
      (i) => refLabel(i.id) + " Needs a delivery check: " + i.text
    ),
    ...checks.map(
      (c) =>
        (c.done ? "[x] " : "[ ] ") +
        refLabel(c.id) +
        " " +
        c.action +
        " Pass when: " +
        c.pass
    ),
  ].join("\n")
  return {
    title,
    groups,
    open,
    checks,
    complete,
    coverage,
    progress,
    summary,
    approval,
    uncovered,
    total: delivery.length,
    copies: {
      "Copy brief": brief,
      "Copy checklist": title + "\n\n" + checklist,
      "Copy combined": brief + "\n\n" + checklist,
    },
  }
}

export type DocumentView = ReturnType<typeof documentView>
