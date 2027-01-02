import { factKind, unsafeContext, type Kind } from "../../shared/analysis"
import { suggestCheck } from "./checks"

export const kindLabels: Record<Kind, string> = {
  work: "Delivery work",
  exclusion: "Exclusion",
  future: "Future consideration",
  constraint: "Constraint",
  asset: "Existing asset",
  dependency: "Outstanding dependency",
}

export type Source = { id: string; kind: "request" | "answer"; text: string }
export type Evidence = {
  sourceId: string
  start: number
  end: number
  quote: string
}
export type Finding = { id: string; text: string } & (
  | { status: "missing"; evidence: [] }
  | { status: "confirmed" | "unclear"; evidence: [Evidence, ...Evidence[]] }
)
export type Criterion = { action: string; pass: string }
export type Item = Finding & {
  kind?: Kind
  reason?: string
  omitSuggestion?: boolean
  note: string
  question: string
  criteria?: Criterion[]
}
export type Reply = {
  hidden?: string[]
  kind?: Kind
  unresolved?: "partial" | "conflict"
  id: string
  answer: string
  target: string
  additional?: boolean
  addedId?: string
  quote: string
  proposal: string
  decision: "pending" | "accepted" | "rejected"
  criteria?: Criterion[]
}
export function itemKind(item: Item) {
  if (
    item.status === "unclear" &&
    item.kind &&
    item.evidence[0].sourceId !== "request" &&
    /[.!?]\s+\S/.test(item.evidence[0].quote)
  )
    return item.kind
  return factKind(item.evidence[0]?.quote ?? "", item.kind)
}
export function isDelivery(item: Item) {
  return item.status === "confirmed" && itemKind(item) === "work"
}
export function deliveryChecks(item: Item): Criterion[] {
  if (!isDelivery(item)) return []
  return checksForEvidence(item.evidence[0]?.quote ?? "", item)
}
export function checksForEvidence(quote: string, item?: Item): Criterion[] {
  const seen = new Set<string>()
  const checks = (item?.criteria ?? []).filter(({ action, pass }) => {
    const key = JSON.stringify([action.trim(), pass.trim()])
    if (!action.trim() || !pass.trim() || seen.has(key)) return false
    seen.add(key)
    return true
  })
  if (checks.length || item?.omitSuggestion) return checks
  const suggestion = suggestCheck(quote)
  return suggestion ? [suggestion] : []
}
export function replyKind(item: Item, reply: Reply) {
  // A partial answer can include both requested work and its exclusions.
  // Keep the open topic's category until the decision is resolved.
  if (reply.unresolved && /[.!?]\s+\S/.test(reply.quote)) return itemKind(item)
  if (reply.additional !== undefined) return factKind(reply.quote, reply.kind)
  return factKind(
    reply.quote,
    reply.kind === "work" || !reply.kind ? item.kind : reply.kind
  )
}
export function applied(item: Item, reply: Reply): Item {
  const kind = replyKind(item, reply)
  const evidence = {
    ...matches(reply.answer, reply.quote)[0],
    sourceId: reply.id,
  }
  if (reply.additional && reply.addedId) {
    return {
      id: reply.addedId,
      text: reply.proposal,
      kind,
      note: "",
      status: reply.unresolved ? "unclear" : "confirmed",
      evidence: [evidence],
      question: "",
      criteria:
        reply.unresolved || kind !== "work" ? undefined : reply.criteria,
    }
  }
  return {
    ...item,
    kind,
    note: reply.proposal,
    status: reply.unresolved ? "unclear" : "confirmed",
    evidence: [evidence, ...item.evidence],
    question: reply.unresolved ? item.question : "",
    criteria: reply.unresolved || kind !== "work" ? undefined : reply.criteria,
  }
}
export function sourceEvidence(item?: Item) {
  return item?.evidence.find((e) => e.sourceId === "request")
}

export function matches(source: string, quote: string): Evidence[] {
  if (!quote.trim()) return []
  const result: Evidence[] = []
  for (
    let start = source.indexOf(quote);
    start !== -1;
    start = source.indexOf(quote, start + 1)
  ) {
    result.push({
      sourceId: "request",
      quote,
      start,
      end: start + quote.length,
    })
  }
  return result
}

export const refLabel = (id: string) => "[" + id.padStart(2, "0") + "]"

export function mask(text: string) {
  return text
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[Email]")
    .replace(
      /(?<![\w$€£₹.,])(?:\+\d(?:[ .-]?\d){8,14}|\+?\d{1,3}[ .-]?\(\d{2,4}\)[ .-]?\d{3,4}[ .-]?\d{4}|(?:91[ .-]?)?\d{5}[ .-]?\d{5}|(?:\(\d{3}\)|\d{3,5})[ .-]?\d{3,5}[ .-]?\d{4})\b/g,
      (value, offset: number, masked: string) => {
        const context = masked.slice(0, offset).trimEnd()
        return /(?:[$€£₹]|price|budget|USD|INR|EUR|GBP)[:\s]*$/i.test(
          context
        ) || value.replace(/\D/g, "").length > 15
          ? value
          : "[Phone]"
      }
    )
}

export const relinkNotice = "Source changed. Check and relink the wording."

// Remap a unique citation only when the edit was in an earlier sentence.
function shiftedEvidence(before: string, after: string, ev: Evidence) {
  const start = ev.start + after.length - before.length
  if (start < 0 || !after.endsWith(before.slice(ev.start))) return
  const lead = (prefix: string) => prefix.split(/[.!?;]\s+/).at(-1)
  if (
    lead(before.slice(0, ev.start)) !== lead(after.slice(0, start)) ||
    before.indexOf(ev.quote) !== before.lastIndexOf(ev.quote) ||
    after.indexOf(ev.quote) !== after.lastIndexOf(ev.quote)
  )
    return
  return { ...ev, start, end: start + ev.quote.length }
}

export function revise(items: Item[], before: string, after: string): Item[] {
  return items.map((item) => {
    const ev = sourceEvidence(item)
    if (!ev || item.status === "missing") return item
    const next =
      before.slice(0, ev.end) === after.slice(0, ev.end)
        ? ev
        : shiftedEvidence(before, after, ev)
    if (next) {
      const remap = (e: Evidence) => (e === ev ? next : e)
      const evidence: [Evidence, ...Evidence[]] = [
        remap(item.evidence[0]),
        ...item.evidence.slice(1).map(remap),
      ]
      if (item.status === "confirmed" && unsafeContext(after, ev.quote))
        return { ...item, evidence, status: "unclear", criteria: undefined }
      return next === ev ? item : { ...item, evidence }
    }
    return {
      ...item,
      status: "missing",
      evidence: [],
      criteria: undefined,
      note: item.note || relinkNotice,
    }
  })
}

export type Check = Criterion & { id: string; done: boolean; signature: string }
export type Draft = {
  approvedItems: Item[]
  title: string
  renamed?: boolean
  body: string
  checks: Check[]
}

export function compose(
  items: Item[],
  previous?: Draft,
  projectTitle?: string
): Draft {
  const confirmed = items.filter(isDelivery)
  // Use the reviewed wording, never an unverified overview as a commitment.
  const normalize = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase()
  const project =
    projectTitle &&
    confirmed.find(
      (item) =>
        normalize(item.text) === normalize(projectTitle) &&
        normalize(item.evidence[0]?.quote ?? "") === normalize(projectTitle)
    )
  const checks = confirmed.flatMap((item) =>
    deliveryChecks(item).map((criterion) => {
      const signature = JSON.stringify([
        item.id,
        item.text,
        item.note,
        // An unrelated edit can move the same evidence within the request.
        item.evidence.map((e) => [e.sourceId, e.quote]),
        criterion,
      ])
      const done =
        previous?.checks.some((c) => c.signature === signature && c.done) ??
        false
      return { ...criterion, id: item.id, signature, done }
    })
  )
  return {
    approvedItems: items,
    title:
      previous?.renamed && previous.title.trim()
        ? previous.title
        : (project && project.text) || confirmed[0]?.text || "Project brief",
    renamed: previous?.renamed,
    body: confirmed
      .map(
        (i) => refLabel(i.id) + " " + i.text + (i.note ? " / " + i.note : "")
      )
      .join("\n"),
    checks,
  }
}
