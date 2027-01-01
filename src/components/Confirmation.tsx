import { useId, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Button } from "./ui/button"

type Prompt = {
  title: string
  detail: string
  action: string
  cancel?: string
}

export function useConfirmation() {
  const [prompt, setPrompt] = useState<
    Prompt & { resolve: (ok: boolean) => void }
  >()
  function ask(options: Prompt) {
    return new Promise<boolean>((resolve) => setPrompt({ ...options, resolve }))
  }
  const dialog =
    prompt &&
    createPortal(
      <Confirmation
        {...prompt}
        finish={(ok) => {
          setPrompt(undefined)
          prompt.resolve(ok)
        }}
      />,
      document.body
    )
  return { ask, dialog }
}

function Confirmation({
  title,
  detail,
  action,
  cancel,
  finish,
}: Prompt & { finish: (ok: boolean) => void }) {
  const id = useId()
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useLayoutEffect(() => {
    const dismiss = () => finish(false)
    window.addEventListener("popstate", dismiss)
    return () => window.removeEventListener("popstate", dismiss)
  }, [finish])
  return (
    <dialog
      ref={ref}
      className="confirmation"
      role="alertdialog"
      aria-labelledby={id}
      aria-describedby={id + "-detail"}
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        finish(false)
      }}
    >
      <h2 id={id}>{title}</h2>
      <p id={id + "-detail"}>{detail}</p>
      <div className="actions">
        <Button type="button" onClick={() => finish(false)}>
          {cancel ?? "Keep editing"}
        </Button>
        <Button type="button" variant="outline" onClick={() => finish(true)}>
          {action}
        </Button>
      </div>
    </dialog>
  )
}
