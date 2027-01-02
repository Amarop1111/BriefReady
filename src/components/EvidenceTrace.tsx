import { useLayoutEffect, useRef } from "react"

// Only the selected row owns a trace. The SVG's origin is the row's left edge,
// so scrolling the two columns together needs no page-coordinate offsets.
export function EvidenceTrace() {
  const trace = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => {
    const svg = trace.current!
    const row = svg.parentElement!
    const workspace = row.closest(".workspace")!
    const request = workspace.querySelector(".request")!
    const mirror = request.querySelector(".mirror")!
    const pick = row.querySelector(".pick")!
    const path = svg.querySelector("path")!
    const dot = svg.querySelector("circle")!
    const desktop = matchMedia("screen and (min-width: 1024px)")
    let frame = 0
    function draw() {
      frame = 0
      const mark = mirror.querySelector("mark")
      if (!mark || !desktop.matches || !svg.getClientRects().length) {
        svg.style.visibility = "hidden"
        return
      }
      const paper = mirror.getBoundingClientRect()
      const quote = mark.getBoundingClientRect()
      const target = pick.getBoundingClientRect()
      const top = Math.max(paper.top, quote.top, 0)
      const bottom = Math.min(paper.bottom, quote.bottom, window.innerHeight)
      const center = target.top + target.height / 2
      if (bottom <= top || center < 0 || center > window.innerHeight) {
        svg.style.visibility = "hidden"
        return
      }
      const origin = svg.getBoundingClientRect()
      const x = request.getBoundingClientRect().right - origin.left
      const y = (top + bottom) / 2 - origin.top
      const start = center - origin.top
      path.setAttribute(
        "d",
        `M0 ${start} C${x * 0.72} ${start} ${x * 0.28} ${y} ${x} ${y}`
      )
      dot.setAttribute("cx", String(x))
      dot.setAttribute("cy", String(y))
      svg.style.visibility = "visible"
    }
    function schedule() {
      if (desktop.matches && !frame) frame = requestAnimationFrame(draw)
    }
    draw()
    desktop.addEventListener("change", schedule)
    const observer = new ResizeObserver(schedule)
    for (const element of [request, mirror, workspace, row, pick])
      observer.observe(element)
    window.addEventListener("scroll", schedule, true)
    window.addEventListener("resize", schedule)
    workspace.addEventListener("toggle", schedule, true)
    return () => {
      observer.disconnect()
      desktop.removeEventListener("change", schedule)
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule, true)
      window.removeEventListener("resize", schedule)
      workspace.removeEventListener("toggle", schedule, true)
    }
  }, [])

  return (
    <svg className="evidence-trace" aria-hidden="true" ref={trace}>
      <path fill="none" stroke="currentColor" pathLength="1" />
      <circle fill="currentColor" r="2.5" />
    </svg>
  )
}
