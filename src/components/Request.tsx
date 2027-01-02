import { useLayoutEffect, useRef, useState, type RefObject } from "react"
import { cubicBezier } from "motion/react"
import {
  MessageSquareText,
  ShieldCheck,
  ChevronDown,
  RotateCcw,
  Link2,
  FileInput,
  Plus,
  ArrowRight,
} from "lucide-react"
import { AIReview } from "./AIReview"
import { useConfirmation } from "./Confirmation"
import type { Analysis } from "../../shared/analysis"
import { workingSet } from "@/lib/ai"
import { Button } from "@/components/ui/button"
import { mask, refLabel, sourceEvidence, type Item } from "@/lib/scope"

const ease = cubicBezier(0.2, 0, 0, 1)

type Props = {
  followSourceRef: RefObject<(() => void) | null>
  reveal: (item: Item) => void
  add: () => void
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
  followSourceRef,
  reveal,
  add,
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
    const mirror = layer.current
    if (!input || !mirror) return
    let frame = 0
    const stop = () => cancelAnimationFrame(frame)
    const motion = matchMedia(
      "screen and (prefers-reduced-motion: no-preference)"
    )
    const sync = (position: number) => {
      input.scrollTop = position
      mirror.scrollTop = input.scrollTop
    }
    const follow = (smooth = true) => {
      stop()
      const mark = mirror.querySelector("mark")
      if (!mark || document.activeElement === input) return
      const height = input.clientHeight
      const top = mark.offsetTop
      const bottom = top + Math.min(mark.offsetHeight, height)
      if (top >= input.scrollTop && bottom <= input.scrollTop + height) return
      const destination = Math.min(
        input.scrollHeight - height,
        Math.max(0, (top + bottom - height) / 2)
      )
      // Do not sweep through pages of unrelated text for a distant citation.
      if (
        !smooth ||
        !motion.matches ||
        Math.abs(destination - input.scrollTop) >= height * 2
      ) {
        sync(destination)
        return
      }
      const start = input.scrollTop
      const at = performance.now()
      function step(now: number) {
        const t = Math.max(0, Math.min(1, (now - at) / 180))
        sync(start + (destination - start) * ease(t))
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    const resize = (smooth = false) => {
      if (!input.clientWidth) return
      const previous = input.scrollTop
      input.style.height = "auto"
      input.style.height = Math.min(input.scrollHeight, 320) + "px"
      // Preserve fractional widths so repeated long lines wrap at the same character.
      const scrollbar =
        input.offsetWidth - input.clientWidth - 2 * input.clientLeft
      mirror.style.width =
        input.getBoundingClientRect().width - scrollbar + "px"
      sync(previous)
      follow(smooth)
    }
    resize(true)
    let width = input.clientWidth
    let height = input.clientHeight
    const observer = new ResizeObserver(() => {
      if (input.clientWidth === width && input.clientHeight === height) return
      resize()
      width = input.clientWidth
      height = input.clientHeight
    })
    observer.observe(input)
    if (!ev) return () => observer.disconnect()
    followSourceRef.current = follow
    const settle = () => follow(false)
    motion.addEventListener("change", settle)
    input.addEventListener("focus", stop)
    input.addEventListener("wheel", stop, { passive: true })
    input.addEventListener("pointerdown", stop)
    return () => {
      stop()
      observer.disconnect()
      motion.removeEventListener("change", settle)
      input.removeEventListener("focus", stop)
      input.removeEventListener("wheel", stop)
      input.removeEventListener("pointerdown", stop)
      followSourceRef.current = null
    }
  }, [text, ev, followSourceRef])
  return (
    <section className="panel request" aria-labelledby="source-title">
      {dialog}
      <div className="section-head">
        <h2 id="source-title" tabIndex={-1}>
          <MessageSquareText />
          Client request
        </h2>
        {demo ? (
          <Button variant="ghost" onClick={() => reset(false)}>
            Clear
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => reset(true)}>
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
            <a
              href={"#item-" + active.id}
              onClick={(event) => {
                event.preventDefault()
                reveal(active)
              }}
            >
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
        <p className="hint">This example runs locally without Gemini.</p>
      )}
      <button
        type="button"
        className="privacy"
        aria-expanded={open}
        onClick={(event) => {
          const toggle = event.currentTarget
          setOpen(!open)
          setReview(false)
          // Expanding a pinned request returns it to normal document flow.
          if (!open) {
            requestAnimationFrame(() => {
              if (toggle.getBoundingClientRect().top < 0)
                toggle.scrollIntoView({ block: "start" })
            })
          }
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
                requestAnimationFrame(() =>
                  document.getElementById("add")?.focus()
                )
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
      {canAnalyse && (
        <div className="intake-actions">
          {(!review || !open) && (
            <p className="hint">
              Work manually or preview a masked copy before sending it to
              Gemini.
            </p>
          )}
          <Button variant="outline" id="add" onClick={add}>
            <Plus />
            Add manually
          </Button>
          {(!review || !open) && (
            <Button
              className="analyse"
              disabled={!text.trim()}
              onClick={() => {
                setOpen(true)
                setReview(true)
                requestAnimationFrame(() =>
                  field.current
                    ?.closest("section")
                    ?.querySelector<HTMLTextAreaElement>(
                      ".privacy-body textarea"
                    )
                    ?.focus()
                )
              }}
            >
              Analyse request <ArrowRight />
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
