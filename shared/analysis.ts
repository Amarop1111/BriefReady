import { z } from "zod"

// Skip Zod's dynamic-code probe under the production script policy.
z.config({ jitless: true })

export const maxBytes = 65536
const nonblank = (max: number) =>
  z
    .string()
    .max(max)
    .refine((s) => !!s.trim())
const id = z.string().regex(/^[1-9]\d{0,7}$/)
export const analysisInput = z.strictObject({ text: nonblank(16000) })
export const clarifyInput = z
  .strictObject({
    text: nonblank(8000),
    targets: z
      .array(z.strictObject({ id, topic: nonblank(500) }))
      .min(1)
      .max(10),
  })
  .refine((x) => new Set(x.targets.map((t) => t.id)).size === x.targets.length)
export type Input = z.infer<typeof analysisInput> | z.infer<typeof clarifyInput>
const criterion = z.strictObject({ action: nonblank(240), pass: nonblank(240) })
const kind = z.enum([
  "work",
  "exclusion",
  "future",
  "constraint",
  "asset",
  "dependency",
])
export type Kind = z.infer<typeof kind>
const assertion = {
  kind: kind.default("work"),
  text: nonblank(300),
  quote: z.string().max(800),
  criteria: z.array(criterion).max(3),
}
const finding = z.strictObject({
  ...assertion,
  status: z.enum(["confirmed", "unclear", "missing"]),
  question: z.string().max(320),
  reason: z.string().max(300),
})
export const analysisOutput = z.strictObject({
  title: nonblank(100),
  summary: nonblank(450),
  findings: z.array(finding).min(1).max(40),
})
export const clarifyOutput = z.strictObject({
  changes: z
    .array(
      z.strictObject({
        ...assertion,
        target: id,
        status: z.enum(["resolved", "partial", "conflict"]),
      })
    )
    .max(10),
})
export type Analysis = z.infer<typeof analysisOutput>
export type Changes = z.infer<typeof clarifyOutput>
export type Output = Analysis | Changes

const negative =
  /\b(?:no|not|never|without|exclude\w*|omit\w*|avoid\w*|except|none|neither|cannot|skip\w*|forbid\w*|prevent\w*|disable\w*|remove\w*|prohibit\w*|out of scope)\b|n['’]t\b/i
const tentative =
  /\b(?:maybe|possibly|perhaps|might|optional|unsure|tbd|undecided|either|instead|conflict\w*|if possible|not sure|or|except|unless)\b|\?/i
const later =
  /\b(?:later|eventually|in (?:the )?future|future (?:phase|release)|next phase|phase (?:two|2))\b/i
const limit =
  /\b(?:hard cap|cap(?:ped)?|maximum|max|ceiling|up to|at most|not (?:more than|exceed))\b/i
const numbers = (s: string): string[] => s.match(/\d+(?:[.,:]\d+)*/g) ?? []
const invented = (s: string, source: string) =>
  numbers(s).some((n) => !numbers(source).includes(n))
const compact = (s: string) => s.trim().replace(/\s+/g, " ")
function topics(s: string) {
  return (s.toLowerCase().match(/[\p{L}\d]+/gu) ?? []).filter(
    (w) =>
      w.length > 2 &&
      !/^(the|and|for|our|with|need|want|will|must|should|please|allow|include|have|this|that|from|only|not|can|are|add|without|but)$/.test(
        w
      )
  )
}
function related(a: string, b: string) {
  const words = topics(b)
  return topics(a).some((w) => words.includes(w))
}

// Fold whitespace only to locate the span. Store the original UTF-16 slice.
// Even an exact occurrence is ambiguous if a second one differs only in spacing.
export function evidenceQuote(source: string, candidate: string) {
  const needle = compact(candidate)
  if (!needle || /\[(?:Email|Phone|Hidden)\]/i.test(needle)) return
  const flat = source.replace(/\s+/g, " ")
  const start = flat.indexOf(needle)
  if (start < 0 || flat.indexOf(needle, start + 1) >= 0) return
  const end = start + needle.length
  if (
    /[\p{L}\p{N}]{2}/u.test(flat.slice(start - 1, start + 1)) ||
    /[\p{L}\p{N}]{2}/u.test(flat.slice(end - 1, end + 1))
  )
    return
  let left = start,
    right = end,
    removed = 0
  for (const match of source.matchAll(/\s{2,}/g)) {
    const pos = match.index - removed
    if (pos >= end) break
    const extra = match[0].length - 1
    if (pos < start) left += extra
    right += extra
    removed += extra
  }
  if (right - left > 800) return
  for (const mask of source.matchAll(/\[(?:Email|Phone|Hidden)\]/gi)) {
    if (mask.index < right && mask.index + mask[0].length > left) return
  }
  return source.slice(left, right)
}

// Guard misclassified boundaries even when the model labels them as work.
export function factKind(quote: string, proposed: Kind = "work"): Kind {
  if (proposed !== "work") return proposed
  const s = compact(quote)
  if (
    (/^(?:(?:deliver|launch|ready|due|delivery|go live)\s+)?(?:by|on|before)\s+(?:(?:this|next|the|end of)\s+)*(?:\d|week\b|month\b|quarter\b|(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|tomorrow\b|today\b|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d)/i.test(
      s
    ) ||
      /\b(?:budget|deadline|due date|no later than)\b/i.test(s)) &&
    !/^(?:build|design|create|implement|add)\b/i.test(s)
  )
    return "constraint"
  if (later.test(s)) return "future"
  // A client's launch quantity describes scale, not who supplies the content.
  if (
    /^(?:we(?: will|['’]ll| plan to)|i(?: will|['’]ll| plan to)) (?:launch|start|go live) with \d[\d,.]*\s+\p{L}/iu.test(
      s
    )
  )
    return "constraint"
  if (/\b(?:already have|already own|already prepared)\b/i.test(s))
    return "asset"
  if (
    /\b(?:not yet|not ready|still need to provide|haven['’]t|hasn['’]t)\b/i.test(
      s
    )
  )
    return "dependency"
  if (
    /^(?:no\b|nope\b|without\b)|\b(?:exclude\w*|out of scope|not (?:required|needed|included|wanted)|do not|must not|never|omit\w*|skip|avoid)\b|n['’]t\b/i.test(
      s
    )
  )
    return "exclusion"
  return proposed
}

// Soft line wraps do not end a clause. Split contrasts and independent subjects,
// but retain negated lists such as "do not record audio or video".
const clauses = (s: string) =>
  compact(s).split(
    /(?<=[.!?;])\s+|,?\s+(?:but|however|whereas)\s+|,?\s+and\s+(?=(?:we|they|i|you|it)\b)|(?:,\s+|,?\s+and\s+)(?=(?:no|never|do not|don['’]t|not)\b)/i
  )
function conflict(a: string, b: string) {
  if (
    negative.test(a) === negative.test(b) &&
    !(numbers(a).length && invented(b, a))
  )
    return false
  const subject = (s: string) =>
    topics(s.replace(/\b\w+n['’]t\b/gi, "")).filter(
      (w) =>
        !negative.test(w) &&
        !/^(?:\d+|build|design|create|implement|provide|deliver|required|needed)$/.test(
          w
        )
    )
  const left = subject(a),
    right = subject(b)
  return (
    left.length > 0 &&
    right.length > 0 &&
    left.every((w) => right.includes(w)) &&
    right.every((w) => left.includes(w))
  )
}
// A final independent action can carry its own prerequisite. Keep the
// qualifier mandatory on that action and never split a negated list.
function mismatchedNegation(context: string, span: string) {
  if (/\bwithout\b/i.test(span))
    return (
      negative.test(context.replace(/\bwithout\b/gi, "")) !==
      negative.test(span.replace(/\bwithout\b/gi, ""))
    )
  if (negative.test(context) === negative.test(span)) return false
  const action =
    /(?:, | and )(?:place|submit|order|book|register|purchase|check out|subscribe|apply|download|export|sign in)\b[^,;]*? without /i.exec(
      context
    )
  return (
    !action ||
    negative.test(context.replace(/\bwithout\b/i, "")) ||
    !context.slice(0, action.index).includes(span)
  )
}

// Manual selections and earlier citations still need their surrounding context.
export function unsafeContext(source: string, quote: string) {
  const span = compact(quote)
  return clauses(source).some((s) =>
    s.includes(span)
      ? mismatchedNegation(s, span) || later.test(s) !== later.test(span)
      : conflict(span, s)
  )
}
export function support(
  source: string,
  quote: string,
  text: string,
  kind: Kind = "work"
) {
  const exact = evidenceQuote(source, quote)
  if (!exact) return "invalid"
  const span = compact(exact)
  const claim = compact(text)
  const parts = clauses(source)
  const context = parts.find((s) => s.includes(span))
  // In an explicit prohibition "or" can join two excluded actions. Require
  // the entire clause, and keep all other ambiguity checks in force.
  const prohibitedList =
    kind === "exclusion" &&
    claim === span &&
    context?.replace(/[.!]$/, "") === span.replace(/[.!]$/, "") &&
    /^(?:do not|must not|never)\s+.+\s+or\s+/i.test(span) &&
    !/\bor\s+(?:else|we|they|you|i|it|should|can|will|must)\b/i.test(span) &&
    !tentative.test(span.replace(/\bor\b/gi, ""))
  if (
    !context ||
    mismatchedNegation(context, span) ||
    negative.test(claim) !== negative.test(span) ||
    later.test(context) !== later.test(span) ||
    (tentative.test(context) &&
      !prohibitedList &&
      !(kind === "future" && tentative.test(span))) ||
    invented(claim, span) ||
    (limit.test(claim) && !limit.test(span))
  )
    return "unclear"
  // Do not let a rewording introduce new terms, reverse roles or drop qualifiers.
  if (
    (span !== claim &&
      !evidenceQuote(span.toLowerCase(), claim.toLowerCase())) ||
    (/\b(?:only|unless|except|if|approximately|about|roughly)\b/i.test(span) &&
      !/\b(?:only|unless|except|if|approximately|about|roughly)\b/i.test(
        claim
      )) ||
    parts.some((s) => s !== context && conflict(span, s))
  )
    return "unclear"
  return "supported"
}
// A capability alone does not establish how it will be implemented.
function addsMethod(value: string, evidence: string) {
  return [
    /\bintegrat(?:e[ds]?|ing|ions?)\b/i,
    /\b(?:hyper)?link(?:s|ed|ing)?\b/i,
    /\bautomat(?:ic(?:ally)?|e[ds]?|ion)\b/i,
    /\bcustom(?:-built)?\b/i,
  ].some((term) => term.test(value) && !term.test(evidence))
}
function safeChecks(row: z.infer<typeof finding> | Changes["changes"][number]) {
  return row.criteria.filter((c) => {
    const test = c.action + " " + c.pass
    const specific =
      test.match(
        /\b(?:[A-Z]{2,}|[A-Z][\w-]*[A-Z]\w*|Stripe|Shopify|PayPal|Google|Slack|Zapier|Salesforce|HubSpot|React|WordPress)\b/g
      ) ?? []
    if (
      specific.some(
        (term) => !row.quote.toLowerCase().includes(term.toLowerCase())
      )
    )
      return false
    return (
      !/verify delivery|against (the )?requirement/i.test(test) &&
      !invented(test, row.quote) &&
      !addsMethod(test, row.quote) &&
      related(c.pass, row.quote) &&
      negative.test(c.pass) === negative.test(row.quote) &&
      c.action.trim() !== c.pass.trim()
    )
  })
}
// Problems with an inferred detail must never change a stated fact.
function actionable(question: string, source: string) {
  const technical = question.match(
    /\b(?:api|architecture|framework|tech stack|database|backend|server|hosting)\b/gi
  )
  if (
    technical?.some(
      (term) => !source.toLowerCase().includes(term.toLowerCase())
    )
  )
    return false
  if (
    /\b(?:what|how much|specify|provide|share|confirm)\b.*\bbudget\b/i.test(
      question
    ) &&
    /\bbudget\b[^\d.!?\n]{0,24}\d/i.test(source)
  )
    return false
  return true
}
export function validateAnalysis(raw: unknown, text: string): Analysis {
  const result = analysisOutput.parse(raw)
  const questions = new Set<string>()
  const seen = new Set<string>()
  const findings: Analysis["findings"] = []
  for (const row of result.findings) {
    const missing = row.status === "missing"
    const quote = missing ? "" : (evidenceQuote(text, row.quote) ?? "")
    const kind = factKind(quote, row.kind)
    const proof = missing ? "invalid" : support(text, quote, row.text, kind)
    if (!missing && proof === "invalid") continue
    const status =
      row.status === "confirmed" && proof !== "supported"
        ? "unclear"
        : row.status
    const key = JSON.stringify([kind, compact(row.text).toLowerCase(), quote])
    if (seen.has(key)) continue
    seen.add(key)
    const question = compact(row.question)
      .toLowerCase()
      .replace(/[?!.]+$/, "")
    const ask =
      status !== "confirmed" &&
      kind !== "future" &&
      kind !== "exclusion" &&
      question &&
      !questions.has(question) &&
      actionable(question, text) &&
      row.reason.trim() &&
      questions.size < 3
    if (ask) questions.add(question)
    findings.push({
      ...row,
      kind,
      status,
      quote,
      criteria:
        status === "confirmed" && kind === "work" ? safeChecks(row) : [],
      question: ask ? row.question : "",
      reason: ask ? row.reason : "",
    })
  }
  if (!findings.length) throw Error("No valid findings")
  // Overview wording is also visible before approval.
  const unsupported = (s: string) =>
    invented(s, text) ||
    addsMethod(s, text) ||
    (/\bbudget\b/i.test(text) && !limit.test(text) && limit.test(s)) ||
    (
      s.match(
        /\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tomorrow|next (?:month|week|quarter))\b/gi
      ) ?? []
    ).some((term) => !text.toLowerCase().includes(term.toLowerCase()))
  return {
    title: unsupported(result.title) ? "Project scope" : result.title,
    summary: unsupported(result.summary)
      ? findings[0].quote || "Review the open decisions."
      : result.summary,
    findings,
  }
}
export function answerQuality(answer: string, question: string) {
  const words = answer.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
  if (
    words.every((word) => /^(?:ok(?:ay)?|hm+|fine|thanks)$/.test(word)) ||
    words.join(" ") === "thank you"
  )
    return "insufficient"

  const reply = words.join(" ")
  if (
    /^(?:yes|no|yeah|nope)$/.test(reply) &&
    (/^\s*(?:who|what|when|where|why|which|how)\b/i.test(question) ||
      /\bor\b/i.test(question))
  )
    return "insufficient"

  if (
    /^(?:yes (?:and |but )?no|no (?:and |but )?yes|tbd|undecided|not sure(?: yet)?|unsure|maybe|to be decided)$/.test(
      reply
    )
  )
    return "partial"
  if (
    /^(?:(?:this|next|on|by) )?(?:mon|tues|wednes|thurs|fri|satur|sun)day$/.test(
      reply
    ) &&
    /\b(?:exact(?:ly)?|date|and (?:what|which|how|who|where|in what))\b/i.test(
      question
    )
  )
    return "partial"
  return "informative"
}

export function validateChanges(
  raw: unknown,
  input: z.infer<typeof clarifyInput>
): Changes {
  const { changes } = clarifyOutput.parse(raw)
  const spans: { target: string; start: number; end: number }[] = []
  const result: Changes["changes"] = []
  for (const row of changes) {
    const target = input.targets.find((t) => t.id === row.target)
    if (!target) throw Error("Invalid reference")
    const quote = evidenceQuote(input.text, row.quote) ?? ""
    if (!quote) continue
    const start = input.text.indexOf(quote)
    const end = start + quote.length
    if (
      spans.some(
        (s) => s.target === row.target && start < s.end && end > s.start
      )
    )
      throw Error("Overlapping evidence")
    spans.push({ target: row.target, start, end })
    const quality = answerQuality(quote, target.topic)
    if (quality === "insufficient") continue
    const kind = factKind(quote, row.kind)
    const proof = support(input.text, quote, row.text, kind)
    if (proof === "invalid") continue
    const status =
      row.status === "resolved" &&
      (proof !== "supported" || quality === "partial")
        ? "partial"
        : row.status
    result.push({
      ...row,
      quote,
      kind,
      status,
      criteria: status === "resolved" && kind === "work" ? safeChecks(row) : [],
    })
  }
  if (!result.length) throw Error("No supported changes")
  // A conflict on a shared question must never be closed by its other rows.
  for (const row of result) {
    if (
      changes.some((r) => r.target === row.target && r.status === "conflict")
    ) {
      row.status = "conflict"
      row.criteria = []
    }
  }
  return { changes: result }
}
