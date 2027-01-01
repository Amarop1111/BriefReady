import {
  ArrowRight,
  CircleCheck,
  CircleHelp,
  Link2,
  LockKeyhole,
  PencilLine,
  UserRoundCheck,
} from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import type { Navigate } from "../Site"
import { Booking } from "./Booking"
import { Walkthrough } from "./Walkthrough"
import "./story.css"

function Trust() {
  return (
    <section className="trust spread" aria-labelledby="control">
      <h2 id="control">You decide what goes in.</h2>
      <ul>
        <li>
          <Link2 />
          Trace each confirmed requirement to a client message or reply.
        </li>
        <li>
          <LockKeyhole />
          Mask sensitive details and review the exact text before sending it to
          Gemini.
        </li>
        <li>
          <UserRoundCheck />
          AI suggestions need your approval. Open decisions stay visible
          alongside the brief.
        </li>
        <li>
          <PencilLine />
          Work manually from the start, or switch if analysis fails.
        </li>
      </ul>
    </section>
  )
}

function FinalBrief() {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className="final-brief"
      initial={reduce ? false : "apart"}
      whileInView="ready"
      viewport={{ once: true, amount: 0.36 }}
    >
      <div className="sheet-head">
        <img width="28" height="28" src="/brief.svg" alt="" />
        Project brief<span>Example</span>
      </div>
      {["restaurant website", "Staff will call to confirm.", "by Friday"].map(
        (phrase, i) => (
          <motion.div
            key={phrase}
            className="final-entry"
            variants={{
              apart: {
                x: i % 2 === 0 ? -34 : 48,
                y: -45 + i * 25,
                rotate: [-6, 5, -3][i],
              },
              ready: { x: 0, y: 0, rotate: 0 },
            }}
            transition={{
              delay: i * 0.12,
              duration: 0.85,
              ease: [0.18, 0.85, 0.27, 1],
            }}
          >
            <span className="folio">[{i + 1}]</span>
            <div>
              <strong>
                {["Restaurant website", "Staff confirmation", "Launch date"][i]}
              </strong>
              <q>{phrase}</q>
            </div>
            {i === 2 ? (
              <CircleHelp aria-label="Open" />
            ) : (
              <CircleCheck aria-label="Approved" />
            )}
          </motion.div>
        )
      )}
    </motion.div>
  )
}

export default function Story({ navigate }: { navigate: Navigate }) {
  return (
    <>
      <Booking />
      <Walkthrough />
      <Trust />
      <section className="close" aria-labelledby="closing">
        <div className="spread close-layout">
          <div className="final-stack">
            <FinalBrief />
          </div>
          <div>
            <h2 id="closing">Know what you’re agreeing to.</h2>
            <div className="actions-land">
              <a
                className="primary-link"
                href="/workspace"
                onClick={(event) => navigate(event, "blank")}
              >
                Create your first brief <ArrowRight />
              </a>
              <a
                className="play-link"
                href="/workspace"
                onClick={(event) => navigate(event, "example")}
              >
                Explore the example
              </a>
            </div>
          </div>
        </div>
        <footer className="spread">
          <a href="#top" className="wordmark">
            <img alt="" src="/brief.svg" width="29" height="29" />
            BriefReady
          </a>
          <a href="#how-it-works">How it works</a>
          <a href="/workspace" onClick={(event) => navigate(event)}>
            Open workspace <ArrowRight />
          </a>
        </footer>
      </section>
    </>
  )
}
