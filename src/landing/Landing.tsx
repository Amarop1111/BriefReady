import { lazy, Suspense, useEffect, useRef, useState } from "react"
import { ArrowRight, CirclePlay, Menu, X } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import type { Navigate } from "../Site"
import { EvidenceDemo } from "./EvidenceDemo"
import { Threads } from "./Threads"
import "./landing.css"

const Story = lazy(() => import("./Story"))

function Navigation({ navigate }: { navigate: Navigate }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    function update() {
      setScrolled(window.scrollY > 12)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [])
  return (
    <header
      className="mast"
      data-solid={scrolled || open}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false)
          toggle.current?.focus()
        }
      }}
    >
      <nav className="spread" aria-label="Main">
        <a href="#top" className="wordmark" onClick={() => setOpen(false)}>
          <img alt="" src="/brief.svg" width="35" height="35" />
          BriefReady
        </a>
        <button
          className="menu-toggle"
          ref={toggle}
          aria-expanded={open}
          aria-controls="menu-links"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <div id="menu-links" data-open={open} onClick={() => setOpen(false)}>
          <a href="#how-it-works">How it works</a>
          <a href="/workspace" onClick={(event) => navigate(event, "example")}>
            Try example
          </a>
        </div>
        <a
          className="open-link"
          href="/workspace"
          onClick={(event) => navigate(event)}
        >
          Open workspace <ArrowRight />
        </a>
      </nav>
    </header>
  )
}

export default function Landing({ navigate }: { navigate: Navigate }) {
  const reduce = useReducedMotion()
  return (
    <div className="landing" id="top">
      <a className="skip" href="#intro">
        Skip to content
      </a>
      <Navigation navigate={navigate} />
      <main id="intro">
        <section className="opening" aria-labelledby="headline">
          <Threads />
          <div className="spread hero-layout">
            <motion.div
              className="hero-copy"
              initial={reduce ? false : { y: 12, opacity: 0.68 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            >
              <h1 tabIndex={-1} id="headline">
                From vague
                <br />
                requests to{" "}
                <span>
                  clear
                  <br />
                  commitments.
                </span>
              </h1>
              <p>
                Turn client messages into traceable requirements, the right
                questions, and a brief you can confidently quote against.
              </p>
              <div className="actions-land">
                <a
                  className="primary-link"
                  href="/workspace"
                  onClick={(event) => navigate(event, "blank")}
                >
                  Start a brief <ArrowRight />
                </a>
                <a className="play-link" href="#how-it-works">
                  <CirclePlay />
                  See it in action
                </a>
              </div>
            </motion.div>
            <EvidenceDemo />
          </div>
        </section>
        <Suspense fallback={null}>
          <Story navigate={navigate} />
        </Suspense>
      </main>
    </div>
  )
}
