import { useLayoutEffect, useRef, useState } from "react"
import {
  MessageSquareText,
  ShieldCheck,
  ChevronDown,
  RotateCcw,
  Link2,
  FileInput,
} from "lucide-react"
import { AIReview } from "./AIReview"
import { useConfirmation } from "./Confirmation"
import type { Analysis } from "../../shared/analysis"
import { workingSet } from "@/lib/ai"
import { Button } from "@/components/ui/button"
import { mask, refLabel, sourceEvidence, type Item } from "@/lib/scope"

type Props = {
  custom?: string
  setCustom: (value: string | undefined) => void
  text: string
  active?: Item
  change: (value: string, custom: boolean) => Promise<boolean>
  reset: (demo: boolean) => void
  demo: boolean
  error: boolean
  canAnalyse: boolean
  analysed: (data: Analysis, items: Item[]) => void
  editing: boolean
}

export function Request({
  custom,
  setCustom,
  text,
  active,
  change,
  reset,
  demo,
  error,
  editing,
  canAnalyse,
  analysed,
}: Props) {
  const [review, setReview] = useState(false)
  const { ask, dialog } = useConfirmation()
  const field = useRef<HTMLTextAreaElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [selection, setSelection] = useState("")
  const ev = sourceEvidence(active)
  const preview = mask(custom ?? text)
  const count = preview.match(/\[(?:Email|Phone|Hidden)\]/g)?.length ?? 0
  useLayoutEffect(() => {
    const input = field.current
    if (!input) return
    const resize = () => {
      input.style.height = "auto"
      input.style.height = Math.min(input.scrollHeight, 320) + "px"
    }
    resize()
    window.addEventListener("resize", resize)
    return () => window.removeEventListener("resize", resize)
  }, [text])
  useLayoutEffect(() => {
    const mark = layer.current?.querySelector("mark")
    if (mark && field.current && layer.current) {
      field.current.scrollTop = mark.offsetTop - field.current.clientHeight / 2
      layer.current.scrollTop = field.current.scrollTop
    }
  }, [active])
  return (
    <section className="panel request" aria-labelledby="source-title">
      {dialog}
      <div className="section-head">
        <h2 id="source-title">
          <MessageSquareText />
          Client request
        </h2>
        {demo ? (
          <Button variant="ghost" onClick={() => reset(false)}>
            Clear
          </Button>
        ) : (
          <Button
            variant={text ? "outline" : "default"}
            onClick={() => reset(true)}
          >
            <FileInput />
            Load example
          </Button>
        )}
      </div>
      <div className="writing">
        {open && <strong className="original-label">Original message</strong>}
        <div className="paper">
          <div className="mirror" ref={layer} aria-hidden="true">
            {ev ? (
              <>
                {text.slice(0, ev.start)}
                <mark key={active?.id}>{ev.quote}</mark>
                {text.slice(ev.end)}
              </>
            ) : (
              text
            )}
            {"\u200b"}
          </div>
          <textarea
            id="source"
            aria-label="Client request"
            ref={field}
            value={text}
            readOnly={editing}
            aria-invalid={error}
            aria-describedby={error ? "blank" : undefined}
            placeholder="Paste your client’s message here…"
            onScroll={(e) => {
              if (layer.current)
                layer.current.scrollTop = e.currentTarget.scrollTop
            }}
            onSelect={(e) => {
              const t = e.currentTarget
              setSelection(t.value.slice(t.selectionStart, t.selectionEnd))
            }}
            onChange={async (e) => {
              if (!(await change(e.target.value, custom !== undefined))) return
              setCustom(undefined)
              setSelection("")
            }}
          />
        </div>
        <div className="counter">
          {ev && active ? (
            <a href={"#item-" + active.id}>
              <Link2 />
              {refLabel(active.id)} Linked source
            </a>
          ) : !demo && text && !editing ? (
            <Button variant="ghost" onClick={() => reset(false)}>
              Clear
            </Button>
          ) : (
            <span />
          )}
          <span>{Array.from(text).length} characters</span>
        </div>
      </div>
      {editing && (
        <p className="hint">
          Finish reviewing changes before editing the original.
        </p>
      )}
      {error && (
        <p className="error" id="blank" role="alert">
          Enter a client request to start.
        </p>
      )}
      {demo && !editing && (
        <p className="hint">
          This example stays local. Start a new request to try Gemini or work
          manually.
        </p>
      )}
      <button
        type="button"
        className="privacy"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open)
          setReview(false)
        }}
      >
        <ShieldCheck />
        Privacy preview
        <span>
          {count} {count === 1 ? "mask" : "masks"}
        </span>
        <ChevronDown />
      </button>
      {open && (
        <div className="privacy-body">
          <p className="hint">
            Local preview. Email and phone suggestions can miss sensitive
            details. Select original text to hide every matching phrase, or edit
            the preview directly. Request edits reset this preview.
          </p>
          <label>
            Redacted preview
            <textarea
              rows={4}
              value={preview}
              onChange={(e) => setCustom(e.target.value)}
            />
          </label>
          <div className="actions">
            <Button
              variant="outline"
              disabled={!selection.trim() || !preview.includes(selection)}
              onClick={() =>
                setCustom(preview.replaceAll(selection, "[Hidden]"))
              }
            >
              Hide selection
            </Button>
            <Button
              variant="ghost"
              onClick={async () => {
                if (
                  custom === undefined ||
                  (await ask({
                    title: "Reset your edited preview?",
                    detail:
                      "Your manual redactions will be replaced by the suggested masks.",
                    action: "Reset masks",
                  }))
                )
                  setCustom(undefined)
              }}
            >
              <RotateCcw />
              Reset preview
            </Button>
          </div>
          {canAnalyse && review && (
            <AIReview
              key={JSON.stringify([text, preview])}
              input={{ text: preview }}
              manual={() => {
                setReview(false)
                setOpen(false)
              }}
              receive={(result) => {
                if ("findings" in result) {
                  analysed(result, workingSet(result, text))
                  setReview(false)
                  setOpen(false)
                }
              }}
            />
          )}
        </div>
      )}
      {canAnalyse && (!review || !open) && (
        <Button
          className="analyse"
          disabled={!text.trim()}
          onClick={() => {
            setOpen(true)
            setReview(true)
            requestAnimationFrame(() =>
              field.current
                ?.closest("section")
                ?.querySelector<HTMLTextAreaElement>(".privacy-body textarea")
                ?.focus()
            )
          }}
        >
          Analyse request
        </Button>
      )}
    </section>
  )
}
