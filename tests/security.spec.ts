import { expect, test } from "@playwright/test"
import worker from "../worker/src/index"
import { reserve, finish } from "../worker/src/budget"

const origin = "https://briefready.test"
const inputs = {
  analyze: { text: "Review a report" },
  clarify: { text: "CSV", targets: [{ id: "1", topic: "Format?" }] },
}
function post(
  path: keyof typeof inputs,
  data: unknown = inputs[path],
  base = origin
) {
  return new Request(base + "/api/" + path, {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
}

const limits = { AI_PER_DAY: 3, AI_PER_MINUTE: 2, AI_CONCURRENT: 1 }
function setup() {
  let now = 0
  let stored: unknown
  const kv = {
    get: <T>() => structuredClone(stored) as T,
    put: (_: string, v: unknown) => {
      stored = structuredClone(v)
    },
  }
  const env = {
    GEMINI_API_KEY: "mock-only",
    ANALYSIS_LIMIT: { limit: async () => ({ success: true }) },
    AI_BUDGET: {
      getByName: (name: string) => {
        if (name !== "gemini") throw Error()
        return {
          reserve: async () => reserve(kv, limits, now),
          finish: async (id: string, cooldown: number) =>
            finish(kv, id, cooldown, now),
        }
      },
    },
  }
  return {
    env,
    kv,
    tick: (ms: number) => {
      now += ms
    },
    state: () => stored,
  }
}

const realFetch = globalThis.fetch
let calls = 0
test.beforeEach(() => {
  calls = 0
  globalThis.fetch = async () => {
    calls++
    return new Response("sensitive upstream detail", { status: 503 })
  }
})
test.afterEach(() => {
  globalThis.fetch = realFetch
})

for (const path of ["analyze", "clarify"] as const) {
  test(path + " rejects invalid requests before spending budget", async () => {
    const { env, state } = setup()
    const invalid = post(path)
    invalid.headers.delete("origin")
    const encoded = post(path)
    encoded.headers.set("content-encoding", "gzip")
    const cross = post(path)
    cross.headers.set("sec-fetch-site", "same-site")
    const huge = post(path)
    huge.headers.set("content-length", "65537")
    const wrong = post(path)
    wrong.headers.set("content-type", "text/plain")
    const get = new Request(post(path).url)
    for (const [request, status] of [
      [get, 405],
      [invalid, 403],
      [cross, 403],
      [post(path, undefined, "http://briefready.test"), 403],
      [encoded, 415],
      [wrong, 415],
      [huge, 413],
      [post(path, { text: "🎬".repeat(17000) }), 413],
      [post(path, { ...inputs[path], original: "excluded" }), 400],
      [
        post(path, {
          ...inputs[path],
          text: "x".repeat(path === "analyze" ? 16001 : 8001),
        }),
        400,
      ],
    ] as const) {
      const response = await worker.fetch(request, env)
      expect(response.status).toBe(status)
      if (status === 405) expect(response.headers.get("Allow")).toBe("POST")
      expect(response.headers.get("Cache-Control")).toContain("no-store")
      expect(response.headers.get("X-Frame-Options")).toBe("DENY")
      expect(response.headers.has("Access-Control-Allow-Origin")).toBe(false)
    }
    expect(state()).toBeUndefined()
    expect(calls).toBe(0)
  })
}

test("clarification limits target count, IDs and topic length", async () => {
  const { env } = setup()
  const target = inputs.clarify.targets[0]
  for (const targets of [
    [],
    [target, target],
    [{ ...target, topic: "a".repeat(501) }],
    Array.from({ length: 11 }, (_, i) => ({ ...target, id: String(i + 1) })),
  ]) {
    const res = await worker.fetch(
      post("clarify", { text: "CSV", targets }),
      env
    )
    expect(res.status).toBe(400)
  }
  expect(calls).toBe(0)
})

test("both APIs share rolling budgets, failed attempts count and old grants expire", async () => {
  const { env, tick, state } = setup()
  const run = (path: keyof typeof inputs) => worker.fetch(post(path), env)
  expect((await run("analyze")).status).toBe(503)
  expect((await run("clarify")).status).toBe(503)
  const minute = await run("analyze")
  expect(minute.status).toBe(429)
  expect(minute.headers.get("Retry-After")).toBe("60")
  tick(60000)
  expect((await run("analyze")).status).toBe(503)
  const day = await run("clarify")
  expect(day.status).toBe(429)
  expect(day.headers.get("Retry-After")).toBe("86340")
  expect(state()).toEqual({ starts: [0, 0, 60000], leases: [], pausedUntil: 0 })
  tick(86340000)
  expect((await run("clarify")).status).toBe(503)
  expect(calls).toBe(4)
})

test("simultaneous requests share a slot and provider cooldown", async () => {
  const { env, tick } = setup()
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  globalThis.fetch = async () => {
    calls++
    await pending
    return new Response("sensitive provider response", {
      status: 429,
      headers: { "Retry-After": "120" },
    })
  }
  const first = worker.fetch(post("analyze"), env)
  await expect.poll(() => calls).toBe(1)
  const second = await worker.fetch(post("clarify"), env)
  release()
  expect(second.status).toBe(429)
  expect(second.headers.get("Retry-After")).toBe("15")
  const quota = await first
  expect(quota.status).toBe(429)
  expect(quota.headers.get("Retry-After")).toBe("120")
  expect(await quota.text()).not.toContain("sensitive")
  tick(61000)
  expect(
    (await worker.fetch(post("clarify"), env)).headers.get("Retry-After")
  ).toBe("59")
  expect(calls).toBe(1)
})

test("lease expiry recovers capacity and a stale release cannot free another slot", () => {
  const { kv } = setup()
  const config = { ...limits, AI_PER_MINUTE: 4 }
  const first = reserve(kv, config, 0)
  expect(reserve(kv, config, 14000)).toEqual({ retryAfter: 1 })
  expect(reserve(kv, config, 15000)).toHaveProperty("id")
  finish(kv, first.id!, 0, 15001)
  expect(reserve(kv, config, 15002)).toEqual({ retryAfter: 15 })
})

test("quota service failure and cancellation fail closed", async () => {
  const { env } = setup()
  env.AI_BUDGET.getByName = () => {
    throw Error("sensitive failure")
  }
  const res = await worker.fetch(post("analyze"), env)
  expect(res.status).toBe(503)
  expect(await res.text()).not.toContain("sensitive")
  const controller = new AbortController()
  const request = new Request(post("clarify"), { signal: controller.signal })
  const pending = worker.fetch(request, setup().env)
  controller.abort()
  expect((await pending).status).toBe(504)
  expect(calls).toBe(0)
})
