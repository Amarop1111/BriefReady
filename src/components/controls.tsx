import { useState } from "react"
import {
  Check,
  Copy,
  CircleCheck,
  CircleHelp,
  CircleDashed,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Finding } from "@/lib/scope"

export function Status({ value }: { value: Finding["status"] }) {
  const Icon = {
    confirmed: CircleCheck,
    unclear: CircleHelp,
    missing: CircleDashed,
  }[value]
  return (
    <span className={"status " + value}>
      <Icon />
      {value[0].toUpperCase() + value.slice(1)}
    </span>
  )
}
export function CopyButton({
  text,
  label,
  visible,
}: {
  text: string
  label: string
  visible?: boolean
}) {
  const [state, set] = useState("")
  return (
    <>
      <Button
        variant="ghost"
        aria-label={label}
        title={label}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            set("Copied")
          } catch {
            set("Select text to copy manually.")
          }
          setTimeout(() => set(""), 3000)
        }}
      >
        {state === "Copied" ? <Check /> : <Copy />}
        {visible && label}
        <span
          aria-live="polite"
          className={state === "Copied" ? "sr-only" : ""}
        >
          {state}
        </span>
      </Button>
    </>
  )
}
