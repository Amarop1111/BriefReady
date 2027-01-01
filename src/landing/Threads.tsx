import { memo } from "react"

// Bundles of ink lines follow a common curve, converging at the evidence.
export const Threads = memo(function Threads() {
  const count = 67
  return (
    <svg
      aria-hidden="true"
      className="threads"
      viewBox="0 0 1600 900"
      preserveAspectRatio="none"
      fill="none"
    >
      <defs>
        <linearGradient id="filament" x1="0" x2="1" y1="0" y2="0">
          <stop stopColor="var(--strand)" stopOpacity=".72" />
          <stop offset=".28" stopColor="var(--strand)" stopOpacity=".36" />
          <stop offset=".59" stopColor="var(--lilac)" stopOpacity=".8" />
          <stop offset=".77" stopColor="var(--strand)" stopOpacity=".4" />
          <stop offset="1" stopColor="var(--lilac)" />
        </linearGradient>
      </defs>
      <g stroke="url(#filament)">
        {Array.from({ length: count }, (_, i) => {
          const t = i / count
          const y = Math.sin(Math.PI * t)
          return (
            <path
              key={i}
              strokeWidth={i % 8 ? 0.68 : 1.15}
              opacity={0.12 + 0.41 * y}
              strokeDasharray={i % 3 ? undefined : "1 4"}
              d={`M-30 ${572 + t * 335} C280 ${968 + y * 40} 525 ${913 - t * 120} 842 ${538 + t * 255} S1395 ${735 - t * 485} 1620 ${5 + t * 542}`}
            />
          )
        })}
      </g>
    </svg>
  )
})
