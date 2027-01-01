import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import {
  Check,
  ChevronDown,
  CircleCheck,
  FileText,
  RotateCcw,
} from "lucide-react"
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react"
import { Button } from "@/components/ui/button"
import { decisions } from "@/lib/example"
import { Message } from "./EvidenceDemo"

const chapters = [
  [
    "Extract",
    "Trace each requirement to the exact words in the client’s message.",
  ],
  ["Clarify", "Ask the questions that change the price or the deadline."],
  ["Approve", "Review each proposed change. Only you can approve the scope."],
  [
    "Deliver",
    "Turn approved work into an editable brief and checks you can run.",
  ],
]
const questions = [
  [
    "Should bookings be instant, or should staff call to confirm?",
    "Instant reservations need a way to hold a table as soon as someone books.",
  ],
  [
    "Should diners see which tables are free?",
    "Live availability needs a current source of booking data.",
  ],
  [
    "Which Friday do you mean, and what needs to be live by then?",
    "A preview and a public launch take different amounts of work.",
  ],
]
const query = "(min-width: 951px) and (min-height: 730px)"
function subscribe(notify: () => void) {
  const mq = matchMedia(query)
  mq.addEventListener("change", notify)
  return () => mq.removeEventListener("change", notify)
}
function canPin() {
  return matchMedia(query).matches
}

function Extract() {
  const [active, select] = useState(1)
  return (
    <>
      <Message selected={active} choose={select} />
      <div className="matches">
        {[
          "A website for the restaurant",
          "A way to book a table",
          "A Friday deadline",
        ].map((match, i) => (
          <button
            key={match}
            aria-pressed={active === i}
            onClick={() => select(i)}
          >
            <span className="folio">[{i + 1}]</span>
            {match}
            {active === i && <Check />}
          </button>
        ))}
      </div>
      <p className="sheet-note">
        Select a reference to highlight the client’s words.
      </p>
    </>
  )
}

function Clarify() {
  const [active, select] = useState<number | null>(0)
  return (
    <div className="ask">
      {questions.map(([question, reason], i) => (
        <div key={question}>
          <button
            aria-expanded={active === i}
            onClick={() => select(active === i ? null : i)}
          >
            <span className="folio">{["[2]", "[2]", "[3]"][i]}</span> {question}{" "}
            <ChevronDown />
          </button>
          {active === i && <p>{reason}</p>}
        </div>
      ))}
    </div>
  )
}

function Review({
  stage,
  setStage,
}: {
  stage: number
  setStage: (n: number) => void
}) {
  return (
    <>
      <blockquote>“{decisions["3"].quote}”</blockquote>
      <div className="sample-change" aria-live="polite">
        <strong>
          <span className="folio">[2]</span>
          {
            ["Proposed change", "Change accepted", "Scope approved by you"][
              stage
            ]
          }
        </strong>
        <p>{decisions["3"].proposal}</p>
      </div>
      <p className="sheet-note">
        Still open · Live availability and launch date
      </p>
      <div className="review-buttons">
        {stage === 2 ? (
          <CircleCheck />
        ) : (
          <Button onClick={() => setStage(stage + 1)}>
            {stage === 0 ? "Accept change" : "Approve scope"}
          </Button>
        )}
        {stage > 0 && (
          <Button variant="ghost" onClick={() => setStage(0)}>
            <RotateCcw /> Reset example
          </Button>
        )}
      </div>
    </>
  )
}

const checks = [
  "Submit a booking request. Verify that staff receive it.",
  "Check that the diner sees a callback notice.",
]
function Deliver({
  done,
  checkItem,
}: {
  done: number[]
  checkItem: (n: number) => void
}) {
  return (
    <>
      <p className="deliverable">
        Build a restaurant website where diners request a table. Staff call to
        confirm.
      </p>
      <div className="checks">
        <strong>Delivery checklist</strong>
        {checks.map((check, i) => (
          <label key={check}>
            <input
              type="checkbox"
              checked={done.includes(i)}
              onChange={() => checkItem(i)}
            />{" "}
            {check}
          </label>
        ))}
      </div>
      <p className="sheet-note">
        Still open · Live availability and launch date
      </p>
    </>
  )
}

export function Walkthrough() {
  const pinned = useSyncExternalStore(subscribe, canPin)
  const reduce = useReducedMotion()
  const story = useRef<HTMLElement>(null)
  const [index, setIndex] = useState(0)
  const [review, setReview] = useState(0)
  const [done, setDone] = useState<number[]>([])
  const { scrollYProgress } = useScroll({
    target: story,
    offset: ["start start", "end end"],
  })
  useMotionValueEvent(scrollYProgress, "change", (value) => {
    if (pinned) setIndex(Math.max(0, Math.min(3, Math.floor(value * 4))))
  })
  useEffect(() => {
    if (location.hash === "#how-it-works")
      story.current?.scrollIntoView({ behavior: "instant" })
  }, [])
  function seek(i: number) {
    const section = story.current!
    const distance = section.offsetHeight - window.innerHeight
    window.scrollTo({
      top:
        window.scrollY +
        section.getBoundingClientRect().top +
        (distance * (i + 0.5)) / 4,
      behavior: "instant",
    })
    setIndex(i)
  }
  function checkItem(i: number) {
    setDone(done.includes(i) ? done.filter((n) => n !== i) : [...done, i])
  }
  const pages = [
    <Extract />,
    <Clarify />,
    <Review stage={review} setStage={setReview} />,
    <Deliver done={done} checkItem={checkItem} />,
  ]
  const sheets = [
    "Client message",
    "Priority questions",
    "Client reply",
    review === 2 ? "Approved brief" : "Brief preview",
  ]
  function sheet(i: number) {
    return (
      <div
        className="specimen"
        key={i}
        role="group"
        aria-label={sheets[i] + " example"}
      >
        <div className="sheet-head">
          <FileText />
          {sheets[i]}
          <span>Example</span>
        </div>
        {pages[i]}
      </div>
    )
  }
  return (
    <section
      ref={story}
      className="walk"
      id="how-it-works"
      aria-labelledby="how-title"
      tabIndex={-1}
    >
      <div className="spread pin">
        <div className="chapter-list">
          <h2 id="how-title">How it works</h2>
          {chapters.map(([name, copy], i) => {
            const label = (
              <>
                <span className="ordinal">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {name}
              </>
            )
            return (
              <div
                key={name}
                className="chapter"
                data-current={!pinned || index === i}
              >
                <h3>
                  {pinned ? (
                    <button
                      onClick={() => seek(i)}
                      aria-current={index === i ? "step" : undefined}
                    >
                      {label}
                    </button>
                  ) : (
                    label
                  )}
                </h3>
                {(!pinned || index === i) && <p>{copy}</p>}
                {!pinned && sheet(i)}
              </div>
            )
          })}
        </div>
        {pinned && (
          <div className="paper-stack">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                key={index}
                initial={reduce ? false : { opacity: 0.2, y: 16, rotate: 1.4 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
                transition={{
                  duration: reduce ? 0 : 0.38,
                  ease: [0.2, 0.76, 0.28, 1],
                }}
              >
                {sheet(index)}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </div>
    </section>
  )
}
