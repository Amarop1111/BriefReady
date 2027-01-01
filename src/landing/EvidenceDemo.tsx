import { useEffect, useRef, useState } from "react"
import {
  Check,
  CircleCheck,
  CircleDashed,
  CircleHelp,
  FileCheck2,
  MessageCircle,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
  SquareCheck,
  UserRound,
} from "lucide-react"
import { useInView, useReducedMotion } from "motion/react"
import { decisions } from "@/lib/example"

export const phrases = ["restaurant website", "booking", "by Friday"]
const titles = ["Restaurant website", "Booking method", "Launch date"]
const details = [
  "The client asked for a site.",
  "Instant or staff callback?",
  "Which Friday?",
]
const labels = ["Extract", "Clarify", "Client reply", "Review", "Delivery"]
const durations = [4800, 3500, 4600, 3100, 0]
const last = labels.length - 1

export function Message({
  selected,
  choose,
}: {
  selected?: number
  choose: (index: number) => void
}) {
  const mark = (i: number) => (
    <button
      type="button"
      className="ink-word"
      aria-pressed={selected === i}
      onClick={() => choose(i)}
      aria-label={`Trace ${phrases[i]}, reference ${i + 1}`}
    >
      {phrases[i]}
      {i === 2 && "."}
      <sup>[{i + 1}]</sup>
      <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
        <path pathLength="1" d="M1 6 Q48 -1 99 4" />
      </svg>
    </button>
  )
  return (
    <div className="message-text">
      We need a {mark(0)}
      <br />
      with {mark(1)} {mark(2)}
    </div>
  )
}

function Clip() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 38 88"
      className="paper-clip"
      fill="none"
      strokeLinecap="round"
    >
      <defs>
        <linearGradient id="steel" x2="0.3" y2="1">
          <stop stopColor="var(--metal-dark)" />
          <stop offset=".14" stopColor="var(--metal-light)" />
          <stop offset=".4" stopColor="var(--metal-mid)" />
          <stop offset=".7" stopColor="var(--metal-light)" />
          <stop offset=".95" stopColor="var(--metal-dark)" />
          <stop offset="1" stopColor="var(--metal-mid)" />
        </linearGradient>
        <path
          id="clip-wire"
          d="M33 20V16C33 -2 5 -2 5 16V68C5 83 27 83 27 68V25C27 14 12 14 12 25V61"
        />
      </defs>
      <use href="#clip-wire" stroke="var(--metal-dark)" strokeWidth="4.6" />
      <use href="#clip-wire" stroke="url(#steel)" strokeWidth="3.5" />
      <use
        href="#clip-wire"
        stroke="var(--metal-light)"
        strokeOpacity=".85"
        strokeWidth=".85"
        transform="translate(-.7 -.55)"
      />
    </svg>
  )
}

function Lead({ index, lit }: { index: number; lit: boolean }) {
  const depth = 92 + 78 * index
  return (
    <span className="lead" aria-hidden="true" data-lit={lit}>
      <svg viewBox={`0 0 100 ${depth}`} preserveAspectRatio="none" fill="none">
        <path
          pathLength="1"
          d={`M68 0 C68 36 1 24 1 58 V${depth - 25} Q1 ${depth} 33 ${depth} H100`}
        />
      </svg>
    </span>
  )
}

function Finding({ index, expanded }: { index: number; expanded: boolean }) {
  const Status = [CircleCheck, CircleHelp, CircleDashed][index]
  return (
    <>
      <span className="reference">[{index + 1}]</span>
      <span>{titles[index]}</span>
      <span className="verdict">
        <Status />
        {expanded
          ? details[index]
          : ["Confirmed", "Unclear", "Date needed"][index]}
      </span>
    </>
  )
}

function Resolution({ step, index }: { step: number; index: number }) {
  if (step === 2)
    return [
      <>
        <CircleHelp />
        How should bookings work?
      </>,
      <>
        <MessageCircle />
        <q>{decisions["3"].quote}</q>
      </>,
      <>
        <FileCheck2 />
        Proposed<span>Confirm by phone</span>
      </>,
    ][index]
  if (step === 3)
    return [
      <>
        <MessageCircle />
        <q>{decisions["3"].quote}</q>
      </>,
      <>
        <Check />
        Change accepted<span>Staff callback</span>
      </>,
      <>
        <UserRound />
        Your review
        <span className="approve-sample">
          Approve scope
          <MousePointer2 />
        </span>
      </>,
    ][index]
  return [
    <>
      <CircleCheck />
      Staff confirm by phone<span>Approved</span>
    </>,
    <>
      <SquareCheck />
      Submit a request. Check for a callback notice.
    </>,
    <>
      <CircleDashed />
      Launch date<span>Still open</span>
    </>,
  ][index]
}

export function EvidenceDemo() {
  const reduce = useReducedMotion()
  const figure = useRef<HTMLElement>(null)
  const visible = useInView(figure, { amount: 0.15 })
  const [tabActive, setTabActive] = useState(!document.hidden)
  const [step, setStep] = useState(0)
  const [run, setRun] = useState(0)
  const [paused, setPaused] = useState(false)
  const [selected, setSelected] = useState<number>()
  const playing = !paused && step !== last && (!reduce || run > 0)
  const [reading, setReading] = useState(false)
  const [settled, setSettled] = useState(false)
  const moving = playing && visible && tabActive && !reading
  const elapsed = useRef(0)
  useEffect(() => {
    const change = () => setTabActive(!document.hidden)
    document.addEventListener("visibilitychange", change)
    return () => document.removeEventListener("visibilitychange", change)
  }, [])
  useEffect(() => {
    elapsed.current = 0
  }, [step, run])
  useEffect(() => {
    if (!moving) return
    const then = performance.now()
    const timer = setTimeout(() => {
      setStep(step + 1)
      setSettled(false)
    }, durations[step] - elapsed.current)
    return () => {
      clearTimeout(timer)
      elapsed.current += performance.now() - then
    }
  }, [step, moving, run])
  function jump(index: number, play = false) {
    setStep(index)
    setSettled(!play)
    setSelected(undefined)
    setPaused(!play)
    if (play) setRun((r) => r + 1)
  }
  function trace(index: number) {
    setPaused(true)
    setSettled(true)
    setStep(0)
    setSelected(selected === index ? undefined : index)
  }

  return (
    <figure
      ref={figure}
      className="trace-demo"
      aria-label="Example workflow"
      data-visible={visible && tabActive}
      data-still={settled}
    >
      <div
        className="scene"
        key={run}
        onMouseEnter={() => setReading(true)}
        onMouseLeave={() => setReading(false)}
        onFocus={() => setReading(true)}
        onBlur={() => setReading(false)}
      >
        <div className="letter">
          <div className="note">
            <div className="source-label">
              <span aria-hidden="true">“</span>Sample client message
            </div>
            <Message selected={selected} choose={trace} />
            <Clip />
          </div>
        </div>
        <div className="findings" data-step={step}>
          {[0, 1, 2].map((i) =>
            step < 2 ? (
              <button
                className="finding"
                key={i}
                aria-pressed={selected === i}
                onClick={() => trace(i)}
              >
                <Lead index={i} lit={selected === i} />
                <Finding
                  index={i}
                  expanded={selected === i || (step === 1 && i > 0)}
                />
              </button>
            ) : (
              <div className="finding" key={`${step}-${i}`}>
                <Lead index={i} lit={i === 1} />
                <Resolution index={i} step={step} />
              </div>
            )
          )}
        </div>
      </div>
      <figcaption>
        <button
          aria-label={playing ? "Pause example" : "Play example"}
          onClick={() => {
            if (playing) {
              setPaused(true)
              setSettled(true)
            } else if (step === last || (reduce && !run))
              jump(step === last ? 0 : step, true)
            else {
              setPaused(false)
              setSelected(undefined)
            }
          }}
        >
          {playing ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
        </button>
        {labels.map((name, i) => (
          <button
            key={name}
            aria-label={`Show ${name.toLowerCase()}`}
            className="segment"
            aria-current={step === i ? "step" : undefined}
            onClick={() => jump(i)}
          >
            <span />
          </button>
        ))}
        <button aria-label="Replay example" onClick={() => jump(0, true)}>
          <RotateCcw />
        </button>
      </figcaption>
    </figure>
  )
}
