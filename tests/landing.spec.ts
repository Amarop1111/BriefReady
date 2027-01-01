import { test, expect, type Page } from "@playwright/test"

const home = new URL("/", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
  .href
const workspace = new URL("/workspace", home).href
const link = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true }).first()
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first()

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (route) => route.abort())
  await page.emulateMedia({ reducedMotion: "reduce" })
})
test.afterEach(async ({ page }) => {
  expect(
    (await page.requests()).filter((req) => req.url().includes("/api/"))
  ).toHaveLength(0)
})

test("start, return home and traverse history without losing work", async ({
  page,
}) => {
  await page.goto(home)
  await expect(page).toHaveTitle(/clear commitments/)
  await link(page, "Start a brief").press("Enter")
  await expect(page).toHaveURL(workspace)
  await expect(page).toHaveTitle(/Scope review/)
  const source = page.locator("#source")
  await expect(source).toHaveValue("")
  await source.fill("Review a synthetic catalogue for Ada.")
  await page.locator(".privacy").click()
  await page
    .getByLabel("Redacted preview")
    .fill("Review a synthetic catalogue for [Hidden].")
  await link(page, "BriefReady home").click()
  await expect(source).toBeHidden()
  await page.goBack()
  await expect(source).toHaveValue("Review a synthetic catalogue for Ada.")
  await page.goForward()
  await expect(page).toHaveURL(home)
  await link(page, "Try example").click()
  await button(page, "Keep session").click()
  await expect(page).toHaveURL(home)
  await link(page, "Open workspace").click()
  await expect(page.getByLabel("Redacted preview")).toHaveValue(
    "Review a synthetic catalogue for [Hidden]."
  )
  await page.reload()
  await expect(page).toHaveURL(workspace)
  await expect(source).not.toHaveValue(/Ada/)
  await expect(page.getByText("Local demo")).toBeVisible()
})

test("workspace home and browser back keep approval and draft edits", async ({
  page,
}) => {
  await page.goto(workspace)
  await button(page, "Review brief").click()
  await button(page, "Approve scope").click()
  await button(page, "Edit brief").click()
  await page.getByLabel("Project brief").fill("Approved example wording")
  await link(page, "BriefReady home").click()
  await page.goBack()
  await expect(page.getByLabel("Project brief")).toHaveValue(
    "Approved example wording"
  )
})

test("back and forward preserve an unsaved answer without blocking the landing page", async ({
  page,
}) => {
  await page.goto(home)
  await link(page, "Try example").click()
  await button(page, "Add answer").click()
  await page.getByLabel("Client answer").fill("Staff will call to confirm.")
  await page.goBack()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(link(page, "Start a brief")).toBeVisible()
  await page.goForward()
  await expect(page.getByRole("dialog")).toBeVisible()
  await expect(page.getByLabel("Client answer")).toHaveValue(
    "Staff will call to confirm."
  )
})

test("the playback controls and keyboard tracing work without motion", async ({
  page,
}) => {
  await page.goto(home)
  await expect(button(page, "Play example")).toBeVisible()
  const demo = page.locator(".trace-demo")
  const reference = button(page, "Trace booking, reference 2")
  await reference.press("Enter")
  await expect(reference).toBeFocused()
  await expect(demo.locator(".finding[aria-pressed=true]")).toContainText(
    "Instant or staff callback?"
  )
  await demo.locator(".finding").last().press("Space")
  await expect(demo.getByText("Which Friday?")).toBeVisible()
  await button(page, "Show client reply").click()
  await expect(demo).toContainText("Staff will call to confirm.")
  await button(page, "Show review").click()
  await expect(demo).toContainText("Approve scope")
  await button(page, "Show delivery").click()
  await expect(demo).toContainText("Check for a callback notice.")
  await expect(demo).toContainText("Still open")
  expect(
    await demo.evaluate((el) => el.getAnimations({ subtree: true }).length)
  ).toBe(0)
})

test("pause and replay the local example", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto(home)
  await button(page, "Pause example").click()
  await expect(button(page, "Play example")).toBeVisible()
  await button(page, "Show delivery").click()
  await expect(page.locator(".finding").first()).toHaveCSS("opacity", "1")
  await button(page, "Replay example").click()
  await expect(button(page, "Show extract")).toHaveAttribute(
    "aria-current",
    "step"
  )
  await expect(button(page, "Pause example")).toBeVisible()
  await expect(button(page, "Show clarify")).toHaveAttribute(
    "aria-current",
    "step",
    { timeout: 9000 }
  )
})

test("compare assumptions, trace evidence, review a reply and check delivery", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(home)
  await page.getByRole("button", { name: /Developer assumption/ }).click()
  await expect(page.locator(".consequence")).toContainText(
    "Staff check availability"
  )
  await page.getByRole("button", { name: /Client expectation/ }).click()
  await expect(page.locator(".consequence")).toContainText("double bookings")
  await link(page, "See it in action").click()
  await expect(page).toHaveURL(home + "#how-it-works")
  const sheet = page.locator(".specimen")
  await sheet.getByRole("button", { name: /A Friday deadline/ }).click()
  await expect(
    sheet.getByRole("button", { name: /Trace by Friday/ })
  ).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: /02.*Clarify/ }).press("Enter")
  await sheet.getByRole("button", { name: /tables are free/ }).click()
  await expect(sheet).toContainText("current source of booking data")
  await page.getByRole("button", { name: /03.*Approve/ }).click()
  await expect(
    sheet.getByRole("button", { name: "Approve scope" })
  ).toHaveCount(0)
  await button(page, "Accept change").click()
  await button(page, "Approve scope").click()
  await expect(sheet).toContainText("Scope approved by you")
  await page.getByRole("button", { name: /04.*Deliver/ }).click()
  const check = sheet.getByRole("checkbox", {
    name: /Submit a booking request/,
  })
  await check.click()
  await expect(check).toBeChecked()
  await expect(sheet).toContainText("Still open")
  await link(page, "Create your first brief").click()
  await expect(page).toHaveURL(workspace)
  await expect(page.locator("#source")).toHaveValue("")
})

test("natural scrolling changes desktop chapters in both directions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(home)
  await link(page, "How it works").click()
  await expect(page.locator(".chapter-list")).toBeInViewport()
  for (const i of [0, 1, 2, 3, 1, 0]) {
    await page.locator(".walk").evaluate((el, n) => {
      window.scrollTo(
        0,
        el.getBoundingClientRect().top +
          scrollY +
          ((el.clientHeight - innerHeight) * (n + 0.4)) / 4
      )
    }, i)
    await expect(page.locator(".chapter h3 button").nth(i)).toHaveAttribute(
      "aria-current",
      "step"
    )
  }
})

test("mobile menu, navigation and local workspace example", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto(home)
  await button(page, "Open menu").press("Enter")
  await page.keyboard.press("Escape")
  await expect(button(page, "Open menu")).toBeFocused()
  await button(page, "Open menu").click()
  await link(page, "How it works").click()
  await expect(
    page.getByRole("heading", { name: "How it works" })
  ).toBeInViewport()
  await expect(page.locator(".specimen")).toHaveCount(4)
  await button(page, "Open menu").click()
  await link(page, "Try example").click()
  await expect(page).toHaveURL(workspace)
  await expect(page.getByText("Local demo")).toBeVisible()
  await link(page, "BriefReady home").click()
  await link(page, "Explore the example").click()
  await expect(page.locator("#source")).toHaveValue(
    "We need a restaurant website with booking by Friday."
  )
})

test("all demo states fit the requested viewports", async ({ page }) => {
  test.slow()
  await page.goto(home)
  await expect(page.locator(".close")).toBeAttached()
  for (const width of [1920, 1440, 1280, 1024, 820, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 850 })
    for (const segment of await page.locator(".segment").all()) {
      await segment.click()
      const overflow = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll(
            ".mast nav, .finding, .letter, .ink-word, .chapter, .specimen, .actions-land a, .close footer, .final-brief, .fork button, .hero-copy h1"
          )
        )
          .filter((el) => {
            const rect = el.getBoundingClientRect()
            return (
              rect.right > innerWidth + 1 ||
              rect.left < -1 ||
              el.scrollWidth > el.clientWidth + 2
            )
          })
          .map((el) => el.className)
      )
      expect(overflow, "width " + width).toEqual([])
    }
  }
})
