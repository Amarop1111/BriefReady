import { expect, test, type Page } from "@playwright/test"
import { store, storeFacts } from "./fixtures/store"

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first()
const output = {
  title: "Shop",
  summary: "Online store",
  findings: [
    ...storeFacts.map(([quote, kind]) => ({
      text: quote,
      quote,
      kind,
      status: "confirmed",
      criteria: [],
      question: "",
      reason: "",
    })),
    ...Array.from({ length: 25 }, (_, n) => ({
      text: "Open decision " + (n + 1),
      quote: "",
      status: "missing",
      criteria: [],
      question: "",
      reason: "",
    })),
  ],
}

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (route) => route.fulfill({ json: output }))
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  await expect(page.locator("#item-1")).toBeVisible()
})

async function prepare(page: Page) {
  await button(page, "New request").click()
  await button(page, "Clear session").click()
  await page.locator("#source").fill(store)
  await button(page, "Analyse request").click()
  await page.getByLabel(/I reviewed/).check()
}

test("the waiting indicator follows the request, including failure, retry and cancellation", async ({
  page,
}) => {
  await prepare(page)
  const actions = page.locator(".ai-review .actions")
  const send = button(page, "Send to Gemini")
  const original = await send.boundingBox()
  let release!: () => void
  const paused = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(
    "**/api/analyze",
    async (route) => {
      await paused
      await route.fulfill({
        status: 503,
        json: { error: { code: "UNAVAILABLE" } },
      })
    },
    { times: 1 }
  )
  await send.click()
  await expect(actions).toHaveAttribute("aria-busy", "true")
  const loading = button(page, "Analysing…")
  await expect(loading).toBeDisabled()
  expect((await loading.boundingBox())?.width).toEqual(original?.width)
  await expect(loading.locator("svg")).toHaveCSS("animation-name", "analysing")
  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect(loading.locator("svg")).toHaveCSS("animation-name", "none")
  release()
  await expect(page.getByRole("alert")).toContainText("Your work is intact")
  await expect(actions).toHaveAttribute("aria-busy", "false")
  const retry = button(page, "Retry with Gemini")
  await expect(retry).toBeDisabled()
  await page.getByLabel(/I reviewed/).check()
  const pending = page.waitForEvent("request", (r) =>
    r.url().endsWith("/api/analyze")
  )
  let finish!: () => void
  const second = new Promise<void>((resolve) => {
    finish = resolve
  })
  await page.route("**/api/analyze", async (route) => {
    await second
    await route.fulfill({ json: output })
  })
  await retry.press("Enter")
  await pending
  await button(page, "Cancel").press("Enter")
  finish()
  await expect(page.locator("#add")).toBeFocused()
  await expect(page.locator("#source")).toHaveValue(store)
  await expect(page.locator(".analysing, .pick")).toHaveCount(0)
})

test("only the leading findings reveal once per analysis, independent of filtering and stage returns", async ({
  page,
}) => {
  await page.evaluate(() => {
    document.addEventListener("animationstart", (e) => {
      if (
        e.animationName === "finding-in" &&
        (e.target as Element).matches("li")
      ) {
        const row = e.target as Element
        document.body.dataset.reveals =
          (document.body.dataset.reveals ?? "") +
          row.querySelector(".pick")?.id +
          " "
      }
    })
  })
  const sequence = "item-1 item-2 item-3 item-4 "
  for (const round of [1, 2]) {
    await prepare(page)
    await button(page, "Send to Gemini").click()
    await expect(page.locator(".pick")).toHaveCount(40)
    await expect(page.locator("body")).toHaveAttribute(
      "data-reveals",
      sequence.repeat(round)
    )
    await page.locator("#item-40").press("Enter")
    await expect(page.locator("#item-40")).toBeFocused()
    await button(page, "Missing 25").click()
    await button(page, "All 40").click()
    await button(page, "Approve").press("Enter")
    await button(page, "Clarify").press("Enter")
    await expect(page.locator("#scope")).toBeFocused()
    await expect(page.locator("#item-40")).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    await expect(page.locator("body")).toHaveAttribute(
      "data-reveals",
      sequence.repeat(round)
    )
  }
})

test("rapid selection and scroll keep both ends aligned, with inline evidence on narrow screens", async ({
  page,
}) => {
  await page.evaluate(() => {
    for (const id of [3, 5, 2, 4, 3])
      document.getElementById("item-" + id)?.click()
  })
  const trace = page.locator(".evidence-trace")
  const aligned = () =>
    trace.evaluate((svg) => {
      const origin = svg.getBoundingClientRect()
      const dot = svg.querySelector("circle")!.getBoundingClientRect()
      const request = document
        .querySelector(".request")!
        .getBoundingClientRect()
      const mark = document.querySelector("mark")!.getBoundingClientRect()
      const pick = document
        .querySelector(".selected .pick")!
        .getBoundingClientRect()
      const start = svg.querySelector("path")!.getPointAtLength(0)
      return Math.max(
        Math.abs(dot.x + dot.width / 2 - request.right),
        Math.abs(dot.y + dot.height / 2 - mark.y - mark.height / 2),
        Math.abs(origin.y + start.y - pick.y - pick.height / 2)
      )
    })
  await expect(page.locator("mark")).toHaveText("booking")
  await expect.poll(aligned).toBeLessThan(2)
  await page.evaluate(() => window.scrollTo(0, 280))
  await expect.poll(aligned).toBeLessThan(2)
  await button(page, "Missing 3").click()
  await expect(trace).toHaveCount(0)
  await page.getByRole("link", { name: "[03] Linked source" }).press("Enter")
  await expect(page.locator("#item-3")).toBeFocused()
  await expect.poll(aligned).toBeLessThan(2)
  for (const width of [820, 320]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(trace).toBeHidden()
    await expect(page.locator(".citation q")).toHaveText("booking")
  }
  await page.setViewportSize({ width: 1200, height: 800 })
  await page.locator("#item-3").scrollIntoViewIfNeeded()
  await expect(trace).toBeVisible()
  await expect.poll(aligned).toBeLessThan(2)
})

test("only the changed scope total animates and its accessible value is final", async ({
  page,
}) => {
  await button(page, "Add requirement").click()
  await page.getByLabel("Requirement", { exact: true }).fill("Delivery time")
  const summary = page.locator(".scope-summary dl")
  await summary.evaluate((list) => {
    list.addEventListener("animationstart", (event) => {
      const value = event.target as Element
      if (value.matches(".metric-value"))
        list.dataset.updates = (list.dataset.updates ?? "") + value.textContent
    })
  })
  await button(page, "Save").press("Enter")
  await expect(summary.locator("dd")).toHaveText(["2", "6", "2 of 2"])
  await expect(summary).toHaveAttribute("aria-live", "polite")
  await expect(summary).toHaveAttribute("data-updates", "6")
  await button(page, "Missing 4").click()
  await expect(summary).toHaveAttribute("data-updates", "6")
})

test("a collapsing inline citation keeps the next keyboard target anchored", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 800 })
  const pick = page.locator("#item-3")
  await pick.evaluate((el) => el.scrollIntoView({ block: "center" }))
  await pick.focus()
  const before = await pick.boundingBox()
  await pick.press("Enter")
  await expect(pick).toBeFocused()
  await expect(page.locator(".citation q")).toHaveText("booking")
  await expect
    .poll(async () => Math.abs((await pick.boundingBox())!.y - before!.y))
    .toBeLessThan(2)
})

test("reduced motion and print leave evidence, counters and delivery checks immediately usable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await prepare(page)
  await button(page, "Send to Gemini").click()
  await page.locator("#item-8").press("Enter")
  await expect(page.locator("mark")).toBeInViewport()
  await expect(page.locator(".scope-summary dd").first()).toHaveText("8")
  const animations = () => page.evaluate(() => document.getAnimations().length)
  expect(await animations()).toBe(0)
  await button(page, "Approve").press("Enter")
  await button(page, "Approve scope").press("Enter")
  const check = page.locator(".check-line input").first()
  await check.press("Space")
  await expect(check).toBeChecked()
  await expect(
    page.getByRole("progressbar", { name: "Completed checks" })
  ).toHaveJSProperty("value", 1)
  expect(await animations()).toBe(0)
  await page.emulateMedia({ media: "print", reducedMotion: "no-preference" })
  await expect(page.locator(".check-mark").first()).toHaveText("X")
  expect(await animations()).toBe(0)
})
