import {
  analysisInput,
  answerQuality,
  clarifyInput,
  evidenceQuote,
  maxBytes,
  support,
  validateAnalysis,
  validateChanges,
  type Analysis,
  type Changes,
  type Input,
} from "../../shared/analysis"
import { matches, type Item, type Reply } from "./scope"

const errors: Record<string, string> = {
  NOT_CONFIGURED: "Gemini is not configured on the Worker.",
  RATE_LIMITED: "Rate limit or Gemini quota reached. Wait before retrying.",
  TIMEOUT: "Analysis timed out.",
  TOO_LARGE: "Shorten the preview before trying again.",
  INVALID_INPUT: "Check the preview and selected topics.",
  INVALID_RESULT:
    "The reply was blocked, incomplete or lacked verifiable evidence.",
  UNAVAILABLE: "The analysis service is unavailable.",
}
export class AnalysisError extends Error {
  constructor(code: unknown, seconds = 0) {
    super(
      code === "RATE_LIMITED" &&
        Number.isInteger(seconds) &&
        seconds > 0 &&
        seconds <= 86400
        ? `AI quota reached. Continue manually or retry in ${seconds < 60 ? seconds + "s" : Math.ceil(seconds / 60) + " min"}.`
        : typeof code === "string" && Object.hasOwn(errors, code)
          ? errors[code]
          : errors.UNAVAILABLE
    )
  }
}
export async function analyse(input: Input, signal: AbortSignal) {
  const followup = "targets" in input
  const schema = followup ? clarifyInput : analysisInput
  if (!schema.safeParse(input).success) throw new AnalysisError("INVALID_INPUT")
  const body = JSON.stringify(input)
  if (new TextEncoder().encode(body).byteLength > maxBytes)
    throw new AnalysisError("TOO_LARGE")
  const res = await fetch(followup ? "/api/clarify" : "/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal,
    cache: "no-store",
    redirect: "error",
    credentials: "omit",
  })
  const data = await res.json().catch(() => null)
  if (!res.ok)
    throw new AnalysisError(
      res.status === 429 ? "RATE_LIMITED" : data?.error?.code,
      Number(res.headers.get("Retry-After"))
    )
  try {
    return followup
      ? validateChanges(data, input)
      : validateAnalysis(data, input.text)
  } catch {
    throw new AnalysisError("INVALID_RESULT")
  }
}

export function workingSet(result: Analysis, original: string): Item[] {
  const items: Item[] = []
  for (const row of result.findings) {
    const base = {
      id: String(items.length + 1),
      text: row.text,
      kind: row.kind,
      note: "",
      question: row.question,
      reason: row.reason,
    }
    if (row.status === "missing") {
      items.push({ ...base, status: "missing", evidence: [] })
      continue
    }
    const quote = evidenceQuote(original, row.quote)
    if (!quote) continue
    const proof = support(original, quote, row.text, row.kind)
    if (proof === "invalid") continue
    const status = proof === "unclear" ? "unclear" : row.status
    items.push({
      ...base,
      status,
      evidence: [matches(original, quote)[0]],
      criteria:
        status === "confirmed" && row.kind === "work" ? row.criteria : [],
    })
  }
  if (!items.length) throw new AnalysisError("INVALID_RESULT")
  return items
}

export function proposals(
  result: Changes,
  original: string,
  items: Item[]
): Reply[] {
  const changes: Reply[] = []
  for (const row of result.changes) {
    const quote = evidenceQuote(original, row.quote)
    if (!quote) continue
    // Redacting a topic must not relax the original question's quality check.
    const item = items.find((i) => i.id === row.target)
    if (!item) continue
    const quality = answerQuality(
      quote,
      item.question || item.note || item.text
    )
    if (quality === "insufficient") continue
    const proof = support(original, quote, row.text, row.kind)
    if (proof === "invalid") continue
    const status =
      row.status === "resolved" &&
      (proof === "unclear" || quality === "partial")
        ? "partial"
        : row.status
    changes.push({
      id: crypto.randomUUID(),
      answer: original,
      target: row.target,
      quote,
      kind: row.kind,
      proposal: row.text,
      decision: "pending",
      unresolved: status === "resolved" ? undefined : status,
      criteria: status === "resolved" ? row.criteria : [],
    })
  }
  if (!changes.length) throw new AnalysisError("INVALID_RESULT")
  // Only one decision may update the selected item. Keep an open answer
  // there first, then prefer the requested work over its restrictions.
  for (const target of new Set(changes.map((r) => r.target))) {
    const group = changes.filter((r) => r.target === target)
    if (group.length < 2) continue
    const primary =
      group.find((r) => r.unresolved) ??
      group.find((r) => r.kind === "work") ??
      group[0]
    for (const row of group) row.additional = row !== primary
  }
  return changes
}
