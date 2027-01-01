import { z } from "zod"

const limits = z.object({
  AI_PER_MINUTE: z.number().int().min(1).max(1000),
  AI_PER_DAY: z.number().int().min(1).max(1000),
  AI_CONCURRENT: z.number().int().min(1).max(20),
})
export type Limits = z.infer<typeof limits>
type Ledger = {
  starts: number[]
  leases: { id: string; expires: number }[]
  pausedUntil: number
}
type Storage = Pick<SyncKvStorage, "get" | "put">
const minute = 60_000
const day = 24 * 60 * minute
export const deadlineMs = 10_000

// One synchronous read/modify/write per RPC. No await between checking and
// reserving. The SQLite object's output gate commits before returning a grant.
export function reserve(kv: Storage, env: Limits, now: number) {
  const config = limits.parse(env)
  const ledger = kv.get<Ledger>("usage") ?? {
    starts: [],
    leases: [],
    pausedUntil: 0,
  }
  ledger.starts = ledger.starts.filter((start) => start > now - day)
  ledger.leases = ledger.leases.filter((lease) => lease.expires > now)
  const waitUntil = Math.max(
    ledger.pausedUntil,
    (ledger.starts.at(-config.AI_PER_DAY) ?? -day) + day,
    (ledger.starts.at(-config.AI_PER_MINUTE) ?? -minute) + minute,
    ledger.leases.at(-config.AI_CONCURRENT)?.expires ?? 0
  )
  if (now < waitUntil)
    return { retryAfter: Math.ceil((waitUntil - now) / 1000) } as const

  const id = crypto.randomUUID()
  ledger.starts.push(now)
  ledger.leases.push({ id, expires: now + deadlineMs + 5000 })
  kv.put("usage", ledger)
  return { id } as const
}

// A failed attempt still costs budget. A lost release expires on its own.
export function finish(kv: Storage, id: string, cooldown: number, now: number) {
  const ledger = kv.get<Ledger>("usage")
  if (!ledger) return
  ledger.leases = ledger.leases.filter((lease) => lease.id !== id)
  if (cooldown)
    ledger.pausedUntil = Math.max(ledger.pausedUntil, now + cooldown * 1000)
  kv.put("usage", ledger)
}
