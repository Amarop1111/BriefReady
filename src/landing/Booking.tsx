import { useState } from "react"
import { ArrowDown, Check, Clock3 } from "lucide-react"

// Two projections of the same decision, with opaque faces to hide the far edges.
function Table() {
  return (
    <svg aria-hidden="true" viewBox="0 0 300 174" className="line-art">
      <defs>
        <g id="chair">
          <path d="M51 94v32q2 2 5 0l2-31M85 112v31q3 2 5 0l2-32M119 96v29q3 3 5 0V94" />
          <path d="M49 93v5q0 2 3 4l32 16q4 2 8 0l32-16q3-1 3-4v-5" />
          <path d="M52 90l31-16q4-2 8 0l33 16q6 3 0 6l-32 16q-5 2-9 0L52 96q-6-3 0-6Z" />
          <path d="M49 94L44 48q0-4 5-4l33 16q4 2 4 7l4 44-4 2-4-2-3-32-27-14 3 31z" />
          <path d="M46 46l33 17q3 1 3 5l4 45M55 68l3 26m24-31 3-1" />
        </g>
      </defs>
      <g className="construction">
        <path d="m21 121 140 48M279 121l-140 48M18 100l150-74M282 100 132 26" />
      </g>
      <path d="M119 133v6a32 14 0 0 0 64 0v-6" />
      <ellipse cx="151" cy="133" rx="32" ry="14" />
      <path d="M144 78v53c0 5 14 5 14 0V78Z" />
      <use href="#chair" transform="translate(300,0) scale(-1,1)" />
      <path d="M78 78v7a72 33 0 0 0 144 0v-7" />
      <ellipse cx="150" cy="78" rx="72" ry="33" />
      {[119, 181].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="80" rx="20" ry="9" />
          <ellipse cx={x} cy="80" rx="15" ry="6" />
          <path d={`M${x - 14} 66l30 0m-30-3h10m-10 6h10m-26 26h32`} />
        </g>
      ))}
      <use href="#chair" />
      <g className="token">
        <path d="M128 34A23 23 0 1 0 174 34A23 23 0 1 0 128 34" />
        <path d="M141 34l7 7 13-15" />
      </g>
    </svg>
  )
}
function Handset() {
  return (
    <svg aria-hidden="true" viewBox="0 0 300 174" className="line-art">
      <g className="construction">
        <path d="M21 118l145 46m117-59-143 62M18 105l152-74M282 92 125 23" />
      </g>
      <path d="M67 99v12q1 5 7 8l72 34q8 4 15 0l70-35q6-3 6-8v-10" />
      <path d="M76 82q-16 18-3 23l73 36q6 3 16 0l70-35q9-4 3-12l-14-27-53-24q-7-4-16-1z" />
      <path d="M89 78l56-28q8-4 16 0l51 26q10 6 1 10l-56 29q-7 3-14 0L89 88q-9-5 0-10Z" />
      <g transform="matrix(1 .5 -1 .5 148 58)">
        {Array.from({ length: 12 }, (_, i) => (
          <rect
            key={i}
            x={(i % 3) * 14}
            y={Math.floor(i / 3) * 12}
            width={10}
            height={8}
            rx={2}
          />
        ))}
      </g>
      <g className="receiver">
        <path d="M59 72v9q1 4 6 6l20 10q9 3 16-1l20-10q7-3 5-12l-4-8 39-20q5 6 15 6l20-3q7-2 8-9l1-9" />
        <path d="M59 72q3-20 18-30l54-28q15-8 37-4l31 12q13 6 0 13l-18 8q-8 4-17 0l-14-5q-7-3-12 0l-37 18 19 8q12 6 1 12l-21 11q-8 4-16 0l-20-10q-4-1-5-5Z" />
        <path d="M91 87q1-18 9-29m2-15 40-20q9-5 20-2" />
      </g>
      <g className="token signal">
        <path d="M218 23q11 2 13 14M217 14q21 2 24 22M47 55q-9 9-5 21m-1-27q-15 11-9 29" />
      </g>
      <path
        fill="none"
        d="M73 92C35 106 39 125 63 135c10 5 13-3 6-5s-10 4 1 9c10 5 13-3 6-5s-10 4 1 9c10 5 13-3 6-5s-10 4 1 9Q108 160 117 140"
      />
    </svg>
  )
}

const sides = [
  {
    name: "Client expectation",
    art: Table,
    icon: Check,
    receipt: "Reservation confirmed",
    copy: "A diner picks a time. The website reserves the table immediately.",
    impact:
      "The website needs to know which tables are free and prevent double bookings.",
  },
  {
    name: "Developer assumption",
    art: Handset,
    icon: Clock3,
    receipt: "Awaiting a call",
    copy: "A diner sends a request. Restaurant staff call back to confirm.",
    impact:
      "Staff check availability. The website needs to pass the request on and explain what happens next.",
  },
]

export function Booking() {
  const [chosen, setChosen] = useState<number>()
  return (
    <section className="fork spread" aria-labelledby="problem">
      <h2 id="problem">Same request. Different expectations.</h2>
      <blockquote>“Add table booking.”</blockquote>
      <svg
        className="branches"
        viewBox="0 0 500 70"
        aria-hidden="true"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          pathLength="1"
          d="M250 0C250 52 1 10 1 70M250 0C250 52 499 10 499 70"
        />
      </svg>
      <div className="interpretations">
        {sides.map(({ name, art: Art, icon: Icon, receipt, copy }, i) => (
          <button
            key={name}
            aria-pressed={chosen === i}
            onClick={() => setChosen(chosen === i ? undefined : i)}
          >
            <Art />
            <span className="receipt">
              <Icon />
              {receipt}
            </span>
            <strong>{name}</strong>
            <span>{copy}</span>
          </button>
        ))}
      </div>
      <p className="consequence" aria-live="polite">
        {chosen === undefined
          ? "Only one version needs to reserve a table in real time."
          : sides[chosen].impact}
      </p>
      <a className="clarify-link" href="#how-it-works">
        Clarify the difference before you quote. <ArrowDown />
      </a>
    </section>
  )
}
