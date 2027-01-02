import { useLayoutEffect, useRef, useState } from "react"
import { LoaderCircle, Send } from "lucide-react"
import { Button } from "./ui/button"
import { analyse, AnalysisError } from "@/lib/ai"
import type { Input, Output } from "../../shared/analysis"

export function AIReview({
  input,
  receive,
  manual,
}: {
  input: Input
  receive: (data: Output) => void
  manual: () => void
}) {
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState("")
  const [waiting, setWaiting] = useState(false)
  const current = useRef<AbortController | null>(null)
  // A new preview remounts this control. Invalidate the old request before paint.
  useLayoutEffect(
    () => () => {
      current.current?.abort()
      current.current = null
    },
    []
  )
  function stop() {
    current.current?.abort()
    current.current = null
    setWaiting(false)
    setConfirmed(false)
    manual()
  }
  async function send() {
    if (!confirmed || current.current || !valid) return
    const controller = new AbortController()
    current.current = controller
    setWaiting(true)
    setError("")
    const timer = window.setTimeout(() => {
      if (current.current !== controller) return
      controller.abort()
      current.current = null
      setWaiting(false)
      setError("Analysis timed out after 12 seconds.")
      setConfirmed(false)
    }, 12000)
    try {
      const data = await analyse(input, controller.signal)
      if (current.current === controller) receive(data)
    } catch (e) {
      if (current.current === controller)
        setError(
          e instanceof AnalysisError ? e.message : "Could not reach the Worker."
        )
    } finally {
      clearTimeout(timer)
      if (current.current === controller) {
        current.current = null
        setWaiting(false)
        setConfirmed(false)
      }
    }
  }
  const valid =
    input.text.trim() &&
    (!("targets" in input) || input.targets.every((t) => t.topic.trim()))
  return (
    <div className="stack ai-review">
      <p className="hint">
        You send only the{" "}
        {"targets" in input
          ? "redacted answer and selected questions"
          : "redacted preview"}{" "}
        above to Google Gemini through BriefReady. Free-tier inputs and outputs
        may be reviewed by people and used to improve Google products. Remove
        personal and confidential data.
      </p>
      {!valid && (
        <p role="alert" className="error">
          Complete the preview before sending.
        </p>
      )}
      <label className="inline-choice">
        <input
          type="checkbox"
          checked={confirmed}
          disabled={waiting || !valid}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        I reviewed this preview and agree to send it to Gemini.
      </label>
      {error && (
        <div role="alert" className="error">
          {error} Your work is intact.
        </div>
      )}
      <div className="actions" aria-busy={waiting}>
        <Button type="button" variant="outline" onClick={stop}>
          <span className="action-label" data-size="Continue manually">
            <span>{waiting ? "Cancel" : "Continue manually"}</span>
          </span>
        </Button>
        <Button
          type="button"
          disabled={waiting || !confirmed || !valid}
          onClick={send}
        >
          {waiting ? (
            <LoaderCircle aria-hidden="true" className="analysing" />
          ) : (
            <Send aria-hidden="true" />
          )}
          <span className="action-label" data-size="Retry with Gemini">
            <span>
              {waiting
                ? "Analysing…"
                : error
                  ? "Retry with Gemini"
                  : "Send to Gemini"}
            </span>
          </span>
        </Button>
      </div>
      <span className="sr-only" role="status">
        {waiting &&
          ("targets" in input ? "Analysing answer…" : "Analysing request…")}
      </span>
    </div>
  )
}
