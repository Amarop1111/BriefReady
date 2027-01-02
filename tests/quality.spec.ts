import { test, expect, type Page } from "@playwright/test"
import { answerQuality, factKind, validateAnalysis } from "../shared/analysis"
import { workingSet } from "../src/lib/ai"
import { mask, compose, revise } from "../src/lib/scope"

const url = new URL(
  "/workspace",
  process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173"
)
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first()
const fact = (quote: string) => ({
  quote,
  text: quote,
  status: "confirmed",
  reason: "",
  question: "",
  criteria: [],
})
const quote = "Build a website"
const output = { title: "Website", summary: quote, findings: [fact(quote)] }
async function start(page: Page) {
  await page.goto(new URL("/", url).href)
  await page
    .getByRole("link", { name: "Start a brief", exact: true })
    .first()
    .press("Enter")
  await expect(page.locator(".intro h1")).toBeFocused()
  await page.locator("#source").fill(quote)
}
test("mask contact formats without consuming dates, ranges or currency amounts", () => {
  for (const number of [
    "98765 43210",
    "+91-98765-43210",
    "9876543210",
    "+919876543210",
    "+44 20 7946 0958",
    "+33 1 23 45 67 89",
    "+61 412 345 678",
    "+1 (415) 555-0199",
  ]) {
    expect(mask("Call " + number + " or " + number + ".")).toBe(
      "Call [Phone] or [Phone]."
    )
  }
  const terms =
    "INR 1500000000. Budget 45000-55000. USD 12,000–15,000. ₹45,000. $1500000000. 2027-12-31, 31/12/2027. 1920x1080."
  expect(mask(terms)).toBe(terms)
})
test("unsupported overview amounts, calendar promises and unrelated checks are dropped", () => {
  const checked = validateAnalysis(
    {
      ...output,
      title: "Website for $500",
      summary: "Launch by Friday",
      findings: [
        {
          ...fact(quote),
          criteria: [
            { action: "Open the website.", pass: "Website loads." },
            {
              action: "Open the website.",
              pass: "Customers can pay with cryptocurrency.",
            },
            { action: "Open the website in Shopify.", pass: "Website loads." },
          ],
        },
      ],
    },
    quote
  )
  expect(checked.title + checked.summary).not.toMatch(/500|Friday/)
  expect(checked.findings[0].criteria).toEqual([
    { action: "Open the website.", pass: "Website loads." },
  ])
})
test("a later contradiction invalidates only the affected delivery", () => {
  const source = "Build a website. Include payments."
  const items = workingSet(
    validateAnalysis(
      { ...output, findings: [fact(quote), fact("Include payments")] },
      source
    ),
    source
  )
  const updated = revise(items, source, source + " Do not include payments.")
  expect(updated[0]).toBe(items[0])
  expect(updated[1].status).toBe("unclear")
  expect(compose(updated).body).toBe("[01] Build a website")
})
test("an unrelated introduction edit preserves later citations, notes and completed checks", () => {
  const before = "Hello. Build a website."
  const items = workingSet(validateAnalysis(output, before), before)
  items[0].note = "Client supplies copy"
  const draft = compose(items)
  draft.checks[0].done = true
  const after = "Hello team. Build a website."
  const [updated] = revise(items, before, after)
  expect(updated.status).toBe("confirmed")
  expect(updated.note).toBe(items[0].note)
  expect(updated.evidence[0]?.start).toBe(after.indexOf(quote))
  expect(compose([updated], draft).checks[0].done).toBe(true)
  const [changed] = revise(items, before, "Hello. Build a store.")
  expect(changed.status).toBe("missing")
  expect(changed.note).toBe(items[0].note)
  expect(compose([changed]).checks).toHaveLength(0)
})
test("undecided short replies remain open and negative answers are exclusions", () => {
  expect(factKind("Nope.")).toBe("exclusion")
  expect(factKind("No.")).toBe("exclusion")
  expect(answerQuality("Not sure yet.", "Should we deliver PNG?")).toBe(
    "partial"
  )
  expect(answerQuality("TBD", "Which format?")).toBe("partial")
  expect(answerQuality("Yes", "Should we deliver PNG or SVG?")).toBe(
    "insufficient"
  )
  expect(answerQuality("Yes", "Should we deliver PNG?")).toBe("informative")
  expect(answerQuality("Yes and no.", "Should we deliver PNG?")).toBe("partial")
})
test("manual exclusions and constraints cannot be made work by truncating the evidence", async ({
  page,
}) => {
  await start(page)
  await page.locator("#source").fill("No online payments. Build a website.")
  await page.locator("#add").click()
  await page.getByLabel("Requirement", { exact: true }).fill("Online payments")
  await page.getByRole("combobox", { name: "Status" }).selectOption("confirmed")
  await page.getByLabel(/Exact wording/).fill("online payments")
  await expect(button(page, "Save")).toBeDisabled()
  await page.getByLabel(/Exact wording/).fill("No online payments")
  await button(page, "Save").click()
  await expect(page.locator("#item-1")).toContainText("Exclusion")
})
test("hidden request and answer details stay out of questions, follow-ups, clipboard and print", async ({
  page,
}) => {
  const calls: unknown[] = []
  await page.route("**/api/**", (route) => {
    calls.push(route.request().postDataJSON())
    return route.fulfill({
      json: {
        changes: [
          {
            target: "2",
            status: "resolved",
            quote: "Send reports",
            text: "Send reports",
            criteria: [],
          },
        ],
      },
    })
  })
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copy = value
        },
      },
    })
  )
  await start(page)
  const original = "Juniper. Build a website. Juniper."
  const source = page.locator("#source")
  await source.fill(original)
  await source.press("Control+Home")
  for (let i = 0; i < 7; i++) await source.press("Shift+ArrowRight")
  await page.locator(".privacy").click()
  await button(page, "Hide selection").click()
  await expect(page.getByLabel("Redacted preview")).toHaveValue(
    "[Hidden]. Build a website. [Hidden]."
  )
  await page.locator("#add").click()
  const requirement = page.getByLabel("Requirement", { exact: true })
  await requirement.fill("Juniper website")
  await page.getByRole("combobox", { name: "Status" }).selectOption("confirmed")
  await page.getByLabel(/Exact wording/).fill(quote)
  await button(page, "Save").click()
  await page.locator("#add").click()
  await requirement.fill("Reports")
  await page
    .getByLabel(/Priority question/)
    .fill("Should Juniper send Morgan reports?")
  await button(page, "Save").click()
  await button(page, "Copy questions").click()
  await expect(page.locator("body")).toHaveAttribute(
    "data-copy",
    "Should [Hidden] send Morgan reports?"
  )
  await button(page, "Add answer").click()
  await page
    .getByLabel("Client answer")
    .fill("Send reports. Juniper. Morgan +91 98765 43210.")
  await button(page, "Preview for AI").click()
  const answer = page.getByLabel("Redacted answer")
  await expect(answer).toHaveValue("Send reports. [Hidden]. Morgan [Phone].")
  await answer.fill("Send reports. [Hidden]. [Hidden] [Phone].")
  const topic = page.getByLabel("Question 2", { exact: true })
  await expect(topic).toHaveValue("Should [Hidden] send [Hidden] reports?")
  const consent = page.getByLabel(/I reviewed/)
  await consent.check()
  await topic.fill("Should Juniper send reports to qa@example.test?")
  await topic.blur()
  await expect(consent).not.toBeChecked()
  await expect(topic).toHaveValue("Should [Hidden] send reports to [Email]?")
  await consent.check()
  await button(page, "Send to Gemini").click()
  await button(page, "Accept change").click()
  expect(calls).toEqual([
    {
      text: "Send reports. [Hidden]. [Hidden] [Phone].",
      targets: [{ id: "2", topic: "Should [Hidden] send reports to [Email]?" }],
    },
  ])
  await button(page, "Review brief").click()
  await button(page, "Approve scope").click()
  await button(page, "Copy combined").click()
  await expect(page.locator("body")).toHaveAttribute(
    "data-copy",
    /Send reports/
  )
  expect(await page.locator("body").getAttribute("data-copy")).not.toMatch(
    /Juniper|Morgan|98765|example.test/
  )
  await page.emulateMedia({ media: "print" })
  expect(await page.locator("body").innerText()).not.toMatch(
    /Juniper|Morgan|98765|example.test/
  )
})
test("manual conflict remains open through approval and rejection preserves earlier scope", async ({
  page,
}) => {
  await page.goto(url.href)
  await page.locator(".questions li").nth(1).getByRole("button").click()
  await page.getByLabel("Client answer").fill("Yes and no.")
  await button(page, "Review changes").click()
  await expect(page.locator(".proposals")).toContainText("Partial answer")
  await button(page, "Accept change").click()
  await expect(page.locator("#item-5")).toContainText("Unclear")
  await button(page, "Add answer").click()
  await page.getByLabel("Client answer").fill("Yes")
  await button(page, "Review changes").click()
  await button(page, "Reject").click()
  await expect(page.locator("#item-5")).toContainText("Yes and no.")
  await button(page, "Review brief").click()
  await button(page, "Approve scope").click()
  await expect(page.locator(".open-line")).toHaveCount(5)
  await expect(page.locator(".commitment")).toHaveCount(2)
})
test("HTTP errors and malformed JSON need explicit retry and preserve preview", async ({
  page,
}) => {
  const errors = [400, 429, 500, 502, 503, 200]
  let count = 0
  await page.route("**/api/**", (route) => {
    const status = errors[count++]
    return status === 200
      ? route.fulfill({ status, body: "{" })
      : route.fulfill({
          status,
          json: {
            error: { code: status === 400 ? "INVALID_INPUT" : "UNAVAILABLE" },
          },
        })
  })
  await start(page)
  await button(page, "Analyse request").click()
  const preview = page.getByLabel("Redacted preview")
  await preview.fill(quote + ". [Hidden]")
  for (const [index, message] of [
    /Check the preview/,
    /quota/,
    /unavailable/,
    /unavailable/,
    /unavailable/,
    /blocked/,
  ].entries()) {
    await page.getByLabel(/I reviewed/).check()
    await button(page, index ? "Retry with Gemini" : "Send to Gemini").click()
    await expect(page.getByRole("alert")).toContainText(message)
    await expect(button(page, "Retry with Gemini")).toBeDisabled()
    await expect(button(page, "Continue manually")).toBeEnabled()
    await expect(preview).toHaveValue(quote + ". [Hidden]")
    expect(count).toBe(index + 1)
  }
  await button(page, "Continue manually").click()
  await page.locator("#add").click()
  await expect(page.getByLabel("Requirement", { exact: true })).toBeEditable()
})
for (const mode of ["cancel", "replace"]) {
  test(
    "rapid submission and stale response after " + mode,
    async ({ page }) => {
      await start(page)
      await page.evaluate(() => {
        // Deliberately ignore AbortSignal to exercise the component's own stale guard.
        window.fetch = () =>
          new Promise((resolve) => {
            document.body.dataset.calls = String(
              Number(document.body.dataset.calls || 0) + 1
            )
            window.addEventListener(
              "mock-response",
              (event) => resolve(Response.json((event as CustomEvent).detail)),
              { once: true }
            )
          })
      })
      await button(page, "Analyse request").click()
      await page.getByLabel(/I reviewed/).check()
      await button(page, "Send to Gemini").evaluate((el) => {
        if (!(el instanceof HTMLButtonElement)) throw Error("Expected button")
        el.click()
        el.click()
      })
      await expect(page.locator("body")).toHaveAttribute("data-calls", "1")
      if (mode === "replace") {
        await page.locator("#source").fill("Design a poster")
        await expect(page.getByLabel(/I reviewed/)).not.toBeChecked()
      } else await button(page, "Cancel").click()
      await page.locator("#add").click()
      const field = page.getByLabel("Requirement", { exact: true })
      await field.fill("Preserved manual wording")
      await page.evaluate(async (data) => {
        window.dispatchEvent(new CustomEvent("mock-response", { detail: data }))
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
      }, output)
      await expect(field).toHaveValue("Preserved manual wording")
      await expect(page.locator(".ai-overview")).toHaveCount(0)
      await expect(page.locator("#source")).toHaveValue(
        mode === "replace" ? "Design a poster" : quote
      )
    }
  )
}
