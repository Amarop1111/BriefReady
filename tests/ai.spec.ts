import { test, expect, type Page } from "@playwright/test"
import { store, storeFacts } from "./fixtures/store"
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first()
const finding = {
  text: "Automate CSV reports",
  quote: "Automate CSV reports",
  criteria: [
    { action: "Run the automation", pass: "CSV reports are generated" },
  ],
  status: "confirmed",
  question: "",
  reason: "",
}
const topic = (text: string, question: string) => ({
  ...finding,
  text,
  question,
  status: "missing",
  quote: "",
  criteria: [],
  reason: "Frequency affects running costs.",
})
const data = {
  title: "Reporting automation",
  summary: "Automate CSV reports",
  findings: [
    finding,
    topic("Schedule", "When should it run?"),
    topic("Recipients", "Who receives reports?"),
  ],
}
async function start(page: Page) {
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  await button(page, "New request").click()
  await page.getByRole("button", { name: "Clear session" }).click()
  await page
    .locator("#source")
    .fill("Alice alice@example.org. Automate CSV reports.")
  await button(page, "Analyse request").click()
  await page
    .getByLabel("Redacted preview")
    .fill("[Hidden] [Email]. Automate CSV reports.")
}
async function send(page: Page) {
  await page.getByRole("checkbox", { name: /I reviewed/ }).check()
  await button(page, "Send to Gemini").click()
}
test("a qualified final action keeps independent work, project heading and open decisions intact", async ({
  page,
}) => {
  const source = `Hi, we need an online clothing store where customers can browse products, select sizes and colours, add items to their cart and place orders without creating an account.

We need Razorpay payments and delivery tracking.
Shipping is limited to India. We may expand internationally later. We do not need a mobile application.

Our budget is ₹45,000 and we want to launch next month.
We already have a logo, but product photographs are not ready.`
  const facts = [
    "online clothing store",
    "browse products",
    "select sizes and colours",
    "add items to their cart",
    "place orders without creating an account",
    "Razorpay payments",
    "delivery tracking",
  ]
  await page.route("**/api/**", (route) =>
    route.fulfill({
      json: {
        title: "Online clothing store",
        summary: facts[0],
        findings: [
          ...facts.map((quote) => ({
            ...finding,
            quote,
            text: quote,
            criteria: [],
          })),
          { ...topic("Catalogue size", "How many products?"), reason: "" },
        ],
      },
    })
  )
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  await button(page, "New request").click()
  await button(page, "Clear session").click()
  await page.locator("#source").fill(source)
  await button(page, "Analyse request").click()
  await send(page)
  await button(page, "Review brief").click()
  await button(page, "Approve scope").click()
  await expect
    .soft(page.locator("#brief-heading"))
    .toHaveText("Online clothing store", { timeout: 1500 })
  expect.soft(await page.locator(".commitment").count()).toBe(7)
  expect
    .soft(await page.locator(".check-line").allTextContents())
    .toEqual(expect.arrayContaining([expect.stringContaining("Razorpay")]))
  const row = page.locator(".open-line .doc-wording").first()
  for (const width of [1280, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    expect
      .soft(
        await row.evaluate(
          (el) =>
            el.querySelector("button")!.getBoundingClientRect().top >=
            el.querySelector("strong")!.getBoundingClientRect().bottom
        )
      )
      .toBe(true)
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
})

test("provider markup is displayed as text without dynamic scripts", async ({
  page,
}) => {
  const title = "<strong data-example>Report</strong>"
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      if (event.effectiveDirective.startsWith("script-src"))
        document.documentElement.dataset.scriptBlocked = "yes"
    })
  })
  await page.route("**/api/**", (route) =>
    route.fulfill({ json: { ...data, title } })
  )
  await start(page)
  await send(page)
  await expect(page.getByText(title, { exact: true })).toBeVisible()
  await expect(
    page.locator("[data-example], [data-script-blocked]")
  ).toHaveCount(0)
})
test("stated context stays visible without entering approved work or delivery checks", async ({
  page,
}) => {
  await page.route("**/api/**", (route) =>
    route.fulfill({
      json: {
        title: "Shop",
        summary: "Online store",
        findings: storeFacts.map(([quote, kind]) => ({
          ...finding,
          quote,
          text: quote,
          kind,
          criteria:
            quote === "browse products"
              ? [{ action: "Browse products.", pass: "Products appear." }]
              : [],
        })),
      },
    })
  )
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  await button(page, "New request").click()
  await page.getByRole("button", { name: "Clear session" }).click()
  await page.locator("#source").fill(store)
  await button(page, "Analyse request").click()
  await send(page)
  await expect(page.locator(".confirmed")).toHaveCount(15)
  await page.locator("#item-8").click()
  expect(await page.locator("mark").textContent()).toBe(
    "order without creating\nan account"
  )
  await expect(page.locator("#item-9")).toContainText("Exclusion")
  await expect(page.locator("#item-12")).toContainText("Future consideration")
  await button(page, "Review brief").click()
  await expect(page.locator(".check-line")).toHaveCount(0)
  await expect(page.locator(".context-item")).toHaveCount(7)
  await expect(page.locator(".context-group h3")).toHaveText([
    "Project constraints and context (4)",
    "Explicit exclusions (1)",
    "Future considerations (1)",
    "Outstanding dependencies (1)",
  ])
  await button(page, "Approve scope").click()
  await expect(page.locator(".commitment")).toHaveCount(8)
  await expect(page.locator(".check-line")).toHaveCount(8)
  await expect(page.getByText("8 of 8 deliverables have checks")).toBeVisible()
  await expect(page.locator("#open-decisions")).toBeVisible()
  await page.emulateMedia({ media: "print" })
  await expect(page.locator("#open-decisions")).toBeHidden()
  await expect(
    page.locator(".context-item").filter({ hasText: /photographs/ })
  ).toBeVisible()
  await page.emulateMedia({ media: "screen" })
  await expect(page.locator(".check-line").nth(1)).toContainText(
    "[02] Browse products."
  )
  await expect(
    page.locator(".context-item").filter({ hasText: "budget" })
  ).toContainText("₹45,000")
  await expect(
    page.locator(".check-line,.commitment").filter({
      hasText: /mobile|international|logo|photographs|budget|next month/,
    })
  ).toHaveCount(0)
  await button(page, "Requirements").click()
  await button(page, "Edit delivery tracking").click()
  await page.getByRole("combobox", { name: "Type" }).selectOption("future")
  await button(page, "Save").click()
  await expect(page.getByText(/Draft out of date/)).toBeVisible()
  await button(page, "Review brief").click()
  await button(page, "Approve scope").click()
  await expect(page.locator(".commitment")).toHaveCount(7)
  await expect(page.locator(".check-line")).toHaveCount(7)
})
test("delivery coverage stays separate from completion after removing a suggestion", async ({
  page,
}) => {
  const quotes = ["Design a poster", "Create a brochure", "Creative direction"]
  await page.route("**/api/**", (route) =>
    route.fulfill({
      json: {
        title: "Campaign",
        summary: "Campaign artwork",
        findings: quotes.map((quote) => ({
          ...finding,
          text: quote,
          quote,
          criteria: [],
        })),
      },
    })
  )
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  const click = (name: string) => button(page, name).click()
  await click("New request")
  await page.getByRole("button", { name: "Clear session" }).click()
  await page.locator("#source").fill(quotes.join(". "))
  await click("Analyse request")
  await send(page)
  await click("Review brief")
  await expect(page.getByText(/Suggested check/)).toHaveCount(2)
  await expect(page.locator(".commitment").last()).toContainText(
    "Needs a delivery check"
  )
  await click("Approve scope")
  await expect(page.getByText("2 of 3 deliverables have checks")).toBeVisible()
  for (const box of await page.locator(".check-line input").all())
    await box.check()
  await expect(page.getByText("2 of 2 checks completed")).toBeVisible()
  await click("Edit brief")
  await click("Edit commitment")
  await expect(page.getByLabel("Pass condition")).toHaveValue(/poster/)
  await click("Remove check")
  await click("Save")
  await expect(page.getByText(/Draft out of date/)).toBeVisible()
  await click("Review brief")
  await click("Approve scope")
  await expect(page.getByText("1 of 3 deliverables have checks")).toBeVisible()
  await expect(page.getByText("1 of 1 check completed")).toBeVisible()
  await expect(page.locator(".check-line")).toContainText("[02]")
  await page.emulateMedia({ media: "print" })
  await expect(page.getByText("Needs a delivery check.")).toHaveCount(2)
})

test("opt-in preview, exact source, multiple selected answers, review and approval", async ({
  page,
}) => {
  const calls: unknown[] = []
  await page.route("**/api/**", async (route) => {
    calls.push(route.request().postDataJSON())
    await route.fulfill({
      json: route.request().url().endsWith("analyze")
        ? data
        : {
            changes: [
              {
                target: "2",
                status: "resolved",
                quote: "Every Friday",
                text: "Every Friday",
                criteria: [],
              },
              {
                target: "3",
                status: "partial",
                quote: "Some staff",
                text: "Some staff",
                criteria: [],
              },
            ],
          },
    })
  })
  await start(page)
  expect(calls).toHaveLength(0)
  await expect(button(page, "Send to Gemini")).toBeDisabled()
  await send(page)
  await expect(page.locator("mark")).toHaveText("Automate CSV reports")
  await expect(page.locator("#source")).toHaveValue(/alice@example.org/)
  expect(calls).toEqual([{ text: "[Hidden] [Email]. Automate CSV reports." }])
  await button(page, "Add answer").click()
  await page
    .getByLabel("Client answer")
    .fill("Every Friday. Some staff. me@example.org")
  await button(page, "Preview for AI").click()
  await page.getByText("Include other open questions").click()
  await page.getByRole("checkbox", { name: /Recipients/ }).check()
  await send(page)
  await expect(page.locator(".proposals article")).toHaveCount(2)
  expect(calls[1]).toEqual({
    text: "Every Friday. Some staff. [Email]",
    targets: [
      { id: "2", topic: "When should it run?" },
      { id: "3", topic: "Who receives reports?" },
    ],
  })
  await button(page, "Accept change").click()
  await button(page, "Accept change").click()
  await expect(page.locator("#item-3")).toContainText("Unclear")
  await button(page, "Review brief").click()
  await button(page, "Approve scope").click()
  await expect(page.locator(".commitment")).toHaveCount(2)
  await expect(page.locator(".open-line")).toHaveCount(1)
})
test("a failed clarification keeps the answer and a multi-sentence retry needs review", async ({
  page,
}) => {
  const answer =
    "Customers should submit a booking request. Restaurant staff will call to confirm. Do not reserve tables automatically or display live availability."
  let attempts = 0
  await page.route("**/api/**", (route) => {
    if (route.request().url().endsWith("analyze"))
      return route.fulfill({
        json: {
          title: "Restaurant",
          summary: "Restaurant website",
          findings: [
            {
              ...finding,
              text: "restaurant website",
              quote: "restaurant website",
              criteria: [],
            },
            topic("Booking method", "How should reservations work?"),
            topic("Delivery date", "What is the exact deadline?"),
          ],
        },
      })
    if (++attempts === 1)
      return route.fulfill({
        status: 502,
        json: { error: { code: "INVALID_RESULT" } },
      })
    return route.fulfill({
      json: {
        changes: [
          {
            target: "2",
            text: answer,
            quote: answer,
            status: "resolved",
            kind: "work",
            criteria: [],
          },
        ],
      },
    })
  })
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  await button(page, "New request").click()
  await button(page, "Clear session").click()
  await page
    .locator("#source")
    .fill("We need a restaurant website with booking by Friday.")
  await button(page, "Analyse request").click()
  await send(page)
  await button(page, "Add answer").click()
  await page.getByLabel("Client answer").fill(answer)
  await button(page, "Preview for AI").click()
  await send(page)
  await expect(page.getByRole("alert")).toContainText("intact")
  await button(page, "Continue manually").click()
  await expect(page.getByLabel("Client answer")).toHaveValue(answer)
  await button(page, "Preview for AI").click()
  await send(page)
  await expect(page.locator(".proposals")).toContainText(answer)
  await expect(page.locator(".proposals")).toContainText("Delivery work")
  await expect(button(page, "Approve scope")).toHaveCount(0)
  await expect(page.locator(".questions li")).toHaveCount(2)
  await button(page, "Accept change").click()
  await expect(page.locator(".confirmed")).toHaveCount(1)
  await expect(page.locator("#item-2")).toContainText("Unclear")
  await expect(page.locator("#item-1")).toContainText("restaurant website")
  await expect(page.locator("#item-3")).toContainText("Delivery date")
  await expect(page.locator("[data-approved=true]")).toHaveCount(0)
})

test("same-topic changes require individual decisions and reapproval in any order", async ({
  page,
}) => {
  const quotes = [
    "The payment gateway will be Razorpay.",
    "Customers can pay through UPI and debit cards.",
    "We do not need cash on delivery.",
  ]
  const changes = quotes.map((quote, i) => ({
    target: "2",
    kind: i === 2 ? "exclusion" : "work",
    quote,
    text: quote,
    status: "resolved",
    criteria: [],
  }))
  await page.route("**/api/**", (route) =>
    route.fulfill({
      json: route.request().url().endsWith("analyze")
        ? {
            title: "Store",
            summary: "Build a store",
            findings: [
              {
                ...finding,
                text: "Build a store",
                quote: "Build a store",
                criteria: [],
              },
              topic(
                "Payment options",
                "Which payment methods should we support?"
              ),
              topic("Deadline", "What is the exact deadline?"),
            ],
          }
        : { changes },
    })
  )
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  const click = (name: string) => button(page, name).click()
  await click("New request")
  await click("Clear session")
  await page.locator("#source").fill("Build a store with online payments.")
  await click("Analyse request")
  await send(page)
  await click("Review brief")
  await click("Approve scope")
  await page.locator("#record-2").getByText("Add answer").click()
  await page.getByLabel("Client answer").fill(quotes.join(" "))
  await click("Preview for AI")
  await expect(button(page, "Send to Gemini")).toBeDisabled()
  await send(page)
  const cards = page.locator(".proposals article")
  await expect(cards).toHaveCount(3)
  for (const i of [2, 0, 1]) {
    const card = cards.filter({ hasText: quotes[i] })
    await expect(card.locator("q")).toHaveText(quotes[i])
    await expect(button(page, "Approve scope")).toHaveCount(0)
    await expect(page.locator("[data-approved=true]")).toHaveCount(0)
    await card.getByText("Accept change").click()
  }
  await expect(page.getByText(/Draft out of date/)).toBeVisible()
  await expect(page.locator("#item-3")).toContainText("Deadline")
  await click("Review brief")
  await expect(page.locator(".reapproval")).toBeVisible()
  await click("Approve scope")
  await expect(page.locator("#record-1")).toContainText("Build a store")
  await expect(page.locator("#record-2")).toContainText(quotes[0])
  await expect(page.locator("#record-3")).toContainText(
    "What is the exact deadline?"
  )
  await expect(page.locator("#record-4.context-item")).toContainText(quotes[2])
  await expect(page.locator("#record-5.commitment")).toContainText(quotes[1])
  await expect(
    page.locator(".commitment").filter({ hasText: /cash on delivery/ })
  ).toHaveCount(0)
})

test("quota, bad result and network failure preserve work until manual continuation", async ({
  page,
}) => {
  let requests = 0
  await page.route("**/api/**", (route) => {
    requests++
    if (requests === 1)
      return route.fulfill({
        status: 429,
        headers: { "Retry-After": "120" },
        json: { error: { code: "RATE_LIMITED" } },
      })
    if (requests === 2) return route.fulfill({ json: { bad: true } })
    return route.abort()
  })
  await start(page)
  await send(page)
  for (const message of [/quota.*retry in 2 min/, /blocked/, /reach/]) {
    await expect(page.getByRole("alert")).toContainText(message)
    if (requests === 3) break
    await page.getByRole("checkbox", { name: /I reviewed/ }).check()
    await button(page, "Retry with Gemini").click()
  }
  await button(page, "Continue manually").click()
  await page.locator("#add").click()
  await expect(page.getByLabel("Requirement", { exact: true })).toBeVisible()
  await expect(page.locator("#source")).toHaveValue(/Alice/)
  expect(requests).toBe(3)
})
test("12 second timeout, no duplicate or stale results", async ({ page }) => {
  await page.clock.install()
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  let calls = 0
  await page.route("**/api/**", async (route) => {
    calls++
    await pending
    await route.fulfill({ json: data })
  })
  await start(page)
  await send(page)
  await expect.poll(() => calls).toBe(1)
  await page.clock.fastForward(12001)
  await expect(page.getByRole("alert")).toContainText("12 seconds")
  await button(page, "Continue manually").click()
  await page.locator("#add").click()
  await page.getByLabel("Requirement", { exact: true }).fill("Keep this edit")
  release()
  await expect(page.getByLabel("Requirement", { exact: true })).toHaveValue(
    "Keep this edit"
  )
  expect(calls).toBe(1)
})

test("editing a reviewed preview cancels in-flight work and clears consent", async ({
  page,
}) => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  let calls = 0
  await page.route("**/api/**", async (route) => {
    calls++
    await pending
    await route.fulfill({ json: data })
  })
  await start(page)
  await send(page)
  await expect.poll(() => calls).toBe(1)
  await expect(button(page, "Analysing…")).toBeDisabled()
  await page.getByLabel("Redacted preview").fill("Different wording")
  release()
  await expect(button(page, "Send to Gemini")).toBeDisabled()
  await expect(page.getByLabel("Redacted preview")).toHaveValue(
    "Different wording"
  )
  await expect(page.locator("#item-1")).toHaveCount(0)
})

for (const width of [1440, 820, 390, 320]) {
  test(
    "answer preview, method switching, consent and conflict at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 640 : 850 })
      const calls: unknown[] = []
      await page.route("**/api/**", (route) => {
        const followup = route.request().url().endsWith("clarify")
        if (followup) calls.push(route.request().postDataJSON())
        return route.fulfill({
          json: followup
            ? {
                changes: [
                  {
                    target: "2",
                    quote: "Every Friday",
                    text: "Every Friday",
                    criteria: [],
                    status: "conflict",
                  },
                ],
              }
            : data,
        })
      })
      await start(page)
      await send(page)
      await button(page, "Add answer").click()
      const answer = page.getByLabel("Client answer")
      const reply = "Every Friday. Contact Ada at ada@example.org"
      await answer.fill(reply)
      await expect(page.getByRole("dialog")).toContainText(
        "Frequency affects running costs."
      )
      await page.getByText("Manual wording and privacy masks").click()
      await page.getByLabel(/Manual wording/).fill("Friday reports")
      await button(page, "Preview for AI").click()
      const preview = page.getByLabel("Redacted answer")
      const consent = page.getByLabel(/I reviewed/)
      const sendButton = button(page, "Send to Gemini")
      await expect(preview).toHaveValue("Every Friday. Contact Ada at [Email]")
      await expect(preview).toBeFocused()
      await expect(sendButton).toBeInViewport({ ratio: 1 })
      await consent.check()
      await preview.fill("Every Friday. Contact [Hidden]")
      await expect(consent).not.toBeChecked()
      await consent.check()
      await page.getByText("Include other open questions").click()
      await page.getByRole("checkbox", { name: /Recipients/ }).check()
      await expect(consent).not.toBeChecked()
      await consent.check()
      await page
        .getByLabel("Question 3", { exact: true })
        .fill("Who receives the reports?")
      await expect(sendButton).toBeDisabled()
      const modal = page.getByRole("dialog")
      expect(
        await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)
      ).toBeTruthy()
      await button(page, "Continue manually").click()
      await expect(answer).toHaveValue(reply)
      await page.getByText(/Manual wording and privacy masks/).click()
      await expect(page.getByLabel(/Manual wording/)).toHaveValue(
        "Friday reports"
      )
      await button(page, "Preview for AI").click()
      await expect(preview).toHaveValue("Every Friday. Contact [Hidden]")
      await expect(sendButton).toBeDisabled()
      expect(calls).toEqual([])
      await send(page)
      await expect(page.locator(".proposals")).toContainText(
        "Conflicting answer"
      )
      expect(calls).toEqual([
        {
          text: "Every Friday. Contact [Hidden]",
          targets: [
            { id: "2", topic: "When should it run?" },
            { id: "3", topic: "Who receives the reports?" },
          ],
        },
      ])
      await expect(page.locator(".proposals blockquote q")).toHaveText(reply)
      await button(page, "Edit proposal").click()
      await page
        .getByRole("textbox", { name: "Proposed change", exact: true })
        .fill("Run Fridays")
      await button(page, "Save proposal").click()
      await button(page, "Accept change").click()
      await expect(page.locator("#item-2")).toContainText("Unclear")
      await expect(page.locator("#item-3")).toContainText("Missing")
    }
  )
}

test("failed clarification keeps input and edited topics cannot override a partial reply", async ({
  page,
}) => {
  let attempts = 0
  await page.route("**/api/**", (route) => {
    if (route.request().url().endsWith("analyze"))
      return route.fulfill({
        json: {
          ...data,
          findings: [finding, topic("Launch", "What is the exact date?")],
        },
      })
    if (++attempts === 1) return route.abort()
    return route.fulfill({
      json: {
        changes: [
          {
            quote: "Friday",
            text: "Friday",
            criteria: [],
            target: "2",
            status: "resolved",
          },
        ],
      },
    })
  })
  await start(page)
  await send(page)
  await button(page, "Add answer").click()
  await page.getByLabel("Client answer").fill("Friday")
  await expect(page.locator("#answer-hint")).toContainText("Partial answer")
  await button(page, "Preview for AI").click()
  await page.getByLabel("Question 2", { exact: true }).fill("Launch?")
  await send(page)
  await expect(page.getByRole("alert")).toContainText("intact")
  await expect(button(page, "Retry with Gemini")).toBeDisabled()
  await button(page, "Continue manually").click()
  await expect(page.getByLabel("Client answer")).toHaveValue("Friday")
  await button(page, "Preview for AI").click()
  await expect(page.getByLabel("Question 2", { exact: true })).toHaveValue(
    "Launch?"
  )
  await send(page)
  await expect(page.locator(".proposals")).toContainText("Partial answer")
  await button(page, "Accept change").click()
  await expect(page.locator("#item-2")).toContainText("Unclear")
  expect(attempts).toBe(2)
})
