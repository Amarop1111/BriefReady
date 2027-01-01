import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react"
import type { SessionControls } from "./App"
import Landing from "./landing/Landing"

const App = lazy(() => import("./App"))

export type Navigate = (
  event: MouseEvent<HTMLAnchorElement>,
  entry?: "blank" | "example"
) => void

function inWorkspace() {
  return location.pathname.replace(/\/$/, "") === "/workspace"
}

export function Site() {
  const [working, setWorking] = useState(inWorkspace)
  // Mount the editor once. Hiding it preserves even in-progress input and selection.
  const [initialDemo, setInitialDemo] = useState<boolean | undefined>(() =>
    working ? true : undefined
  )
  const session = useRef<SessionControls>(null)
  const modal = useRef<HTMLDialogElement | null>(null)
  const previous = useRef(working)
  const focusOnLoad = useRef(false)

  useEffect(() => {
    function restore() {
      setWorking(inWorkspace())
    }
    window.addEventListener("popstate", restore)
    return () => window.removeEventListener("popstate", restore)
  }, [])

  useLayoutEffect(() => {
    document.title = working
      ? "BriefReady — Scope review"
      : "BriefReady — From vague requests to clear commitments"
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", working ? "#f7f6f1" : "#09090d")
    if (previous.current === working) return
    previous.current = working
    if (!working) {
      // An open native dialog would otherwise leave the landing page inert.
      modal.current = document.querySelector("dialog[open]:not(.confirmation)")
      modal.current?.close()
    } else {
      window.dispatchEvent(new Event("resize"))
      if (modal.current?.isConnected) {
        modal.current.showModal()
        return
      }
    }
    const heading = document.querySelector<HTMLElement>(
      working ? ".intro h1" : ".landing h1"
    )
    focusOnLoad.current = working && !heading
    heading?.focus({ preventScroll: true })
  }, [working])

  const navigate: Navigate = async (event, entry) => {
    if (
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return
    event.preventDefault()
    const toWorkspace = event.currentTarget.pathname === "/workspace"
    const href = event.currentTarget.href
    if (toWorkspace) {
      if (entry && session.current && !(await session.current.enter(entry)))
        return
      setInitialDemo((value) => value ?? entry !== "blank")
    }
    history.pushState(null, "", href)
    setWorking(toWorkspace)
    window.scrollTo({ top: 0, behavior: "instant" })
  }

  return (
    <>
      {!working && <Landing navigate={navigate} />}
      {initialDemo !== undefined && (
        <div className="editor-route" hidden={!working}>
          <Suspense fallback={<p role="status">Opening workspace…</p>}>
            <App
              initialDemo={initialDemo}
              ref={(controls) => {
                session.current = controls
                if (controls && focusOnLoad.current) {
                  focusOnLoad.current = false
                  document
                    .querySelector<HTMLElement>(".intro h1")
                    ?.focus({ preventScroll: true })
                }
              }}
              home={navigate}
            />
          </Suspense>
        </div>
      )}
    </>
  )
}
