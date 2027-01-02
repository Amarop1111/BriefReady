import { test, expect, type Page } from "@playwright/test"
import { store, storeFacts } from "./fixtures/store"

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true })
const workflow = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Workflow" })
    .getByRole("button", { name, exact: true })
const metric = (page: Page, label: string) =>
  page.locator(".scope-summary dl div").filter({ hasText: label }).locator("dd")

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (route) => route.abort())
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  await expect(page.locator("#item-1")).toBeVisible()
})

test("filtered groups preserve selection, source links and question references", async ({
  page,
}) => {
  const group = page.getByLabel("Group requirements")
  await group.selectOption("category")
  await button(page, "Unclear 2").click()
  await expect(page.locator(".group-title")).toHaveText([
    "Delivery work (1)",
    "Constraint (1)",
  ])
  await expect(page.locator(".pick")).toHaveCount(2)
  await page.locator("#item-4").press("Enter")
  await button(page, "Missing 3").click()
  await expect(page.locator("#item-4")).toHaveCount(0)
  await expect(page.locator("mark")).toHaveText("by Friday")
  await page.getByRole("link", { name: "[04] Linked source" }).press("Enter")
  await expect(page.locator("#item-4")).toBeFocused()
  await expect(button(page, "All 7")).toHaveAttribute("aria-pressed", "true")
  await group.selectOption("status")
  await expect(page.locator(".group-title")).toHaveText([
    "Confirmed (2)",
    "Unclear (2)",
    "Missing (3)",
  ])
  await button(page, "Confirmed 2").click()
  await page.getByRole("link", { name: "Show requirement [03]" }).click()
  await expect(page.locator("#item-3")).toBeFocused()
  await expect(page.locator("mark")).toHaveText("booking")
  await expect(group).toHaveValue("status")
  await expect(metric(page, "Unresolved items")).toHaveText("5")
})

test("workflow respects drafts, edit locks and explicit revision approval", async ({
  page,
}) => {
  const go = (name: string) => workflow(page, name).press("Enter")
  await go("Request")
  await expect(page.locator("#source")).toBeFocused()
  await go("Clarify")
  await expect(page.locator("#scope")).toBeFocused()
  await expect(workflow(page, "Brief")).toBeDisabled()
  await go("Brief")
  await expect(page.getByRole("tooltip")).toContainText(
    "Approve the current scope"
  )
  await page.keyboard.press("Escape")
  await expect(page.getByRole("tooltip")).toHaveCount(0)
  await expect(page.locator(".publication")).toHaveCount(0)
  await button(page, "Missing 3").click()
  await go("Approve")
  await expect(page.locator(".commitment")).toHaveCount(2)
  await expect(page.locator(".open-line")).toHaveCount(5)
  await button(page, "Approve scope").click()
  await button(page, "Edit brief").click()
  const title = page.getByLabel("Project brief")
  await title.fill("Protected title")
  await go("Clarify")
  await button(page, "Keep editing").click()
  await expect(title).toHaveValue("Protected title")
  await button(page, "Save title").click()
  await go("Approve")
  await expect(button(page, "Approve scope")).toHaveCount(0)
  await go("Clarify")
  await expect(metric(page, "Approved commitments")).toHaveText("2")
  await expect(button(page, "Missing 3")).toHaveAttribute(
    "aria-pressed",
    "true"
  )
  await go("Brief")
  await expect(page.locator("#brief-heading")).toHaveText("Protected title")
  await button(page, "Edit brief").click()
  await button(page, "Edit commitment").first().click()
  const input = page.getByLabel("Requirement", { exact: true })
  await input.fill("Restaurant project")
  await go("Brief")
  await expect(input).toHaveValue("Restaurant project")
  await expect(button(page, "Missing 3")).toBeDisabled()
  await button(page, "Save").click()
  await expect(workflow(page, "Brief")).toBeDisabled()
  await expect(page.locator("#item-1")).toBeFocused()
  await go("Approve")
  await expect(page.locator(".reapproval")).toBeVisible()
})

test("proposals update summary individually and cannot bypass approval", async ({
  page,
}) => {
  await button(page, "Add answer").first().click()
  await button(page, "Use sample answer").click()
  await button(page, "Review changes").click()
  await button(page, "Accept change").first().click()
  await expect(workflow(page, "Approve")).toBeDisabled()
  await workflow(page, "Approve").press("Enter")
  await expect(page.locator(".proposals article")).toHaveCount(2)
  await button(page, "Accept change").first().click()
  await button(page, "Accept change").click()
  await expect(metric(page, "Confirmed delivery items")).toHaveText("3")
  await expect(metric(page, "Unresolved items")).toHaveText("2")
  await expect(metric(page, "Confirmed exclusions")).toHaveText("1")
  await expect(metric(page, "Confirmed constraints")).toHaveText("1")
  await expect(metric(page, "Delivery items with checks")).toHaveText("3 of 3")
  await expect(button(page, "Confirmed 5")).toBeVisible()
})

test("narrow manual review wraps long evidence and keeps status edits visible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await button(page, "New request").click()
  await button(page, "Clear session").click()
  const wording = "Link https://example.org/" + "catalogue".repeat(20)
  await page.locator("#source").fill(wording + " for ₹1,23,45,678.90")
  await button(page, "Add manually").click()
  await page.getByLabel("Requirement", { exact: true }).fill(wording)
  await page.getByLabel("Details").fill("₹1,23,45,678.90")
  await button(page, "Save").click()
  await button(page, "Missing 1").click()
  await page.getByRole("button", { name: "Edit " + wording }).click()
  await page.getByRole("combobox", { name: "Status" }).selectOption("unclear")
  await page.getByLabel(/Exact wording/).fill(wording)
  await button(page, "Save").click()
  await expect(page.locator("#item-1")).toBeFocused()
  await expect(page.locator(".citation q")).toHaveText(wording)
  await expect(page.locator("#item-1")).toContainText("₹1,23,45,678.90")
  await button(page, "Scope summary").click()
  await expect(metric(page, "Unresolved items")).toBeVisible()
  await expect(metric(page, "Confirmed delivery items")).toHaveText("0")
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
  await button(page, "Missing 0").click()
  await button(page, "Show all").click()
  await expect(page.locator("#item-1")).toHaveAttribute("aria-pressed", "true")
  await workflow(page, "Approve").press("Enter")
  await expect(button(page, "Approve scope")).toBeDisabled()
})

test("long mocked source follows citations across breakpoints and counts only work", async ({
  page,
}) => {
  await button(page, "New request").click()
  await button(page, "Clear session").click()
  await expect(workflow(page, "Clarify")).toBeDisabled()
  await expect(workflow(page, "Approve")).toBeDisabled()
  const quote = "Creative direction"
  await page.route("**/api/analyze", (route) =>
    route.fulfill({
      json: {
        title: "Shop",
        summary: "Online store",
        findings: [...storeFacts, [quote, "work"]].map(([text, kind]) => ({
          text,
          quote: text,
          kind,
          status: "confirmed",
          criteria: [],
          question: "",
          reason: "",
        })),
      },
    })
  )
  await page
    .locator("#source")
    .fill(
      ("https://example.org/" + "x".repeat(130) + "\n").repeat(12) +
        store +
        "\n" +
        quote +
        "."
    )
  await button(page, "Analyse request").click()
  await page.getByLabel(/I reviewed/).check()
  await button(page, "Send to Gemini").click()
  await expect(metric(page, "Confirmed delivery items")).toHaveText("9")
  await expect(metric(page, "Delivery items with checks")).toHaveText("8 of 9")
  await expect(metric(page, "Confirmed constraints")).toHaveText("3")
  await expect(metric(page, "Confirmed exclusions")).toHaveText("1")
  await page.locator("#item-16").click()
  await page.locator(".privacy").click()
  await expect(page.getByLabel("Redacted preview")).toBeInViewport()
  await expect(page.locator(".source-rail")).toHaveCSS("position", "static")
  await page.locator(".privacy").click()
  await page.locator("#item-8").click()
  for (const width of [1440, 1280, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    await page
      .locator("#item-8")
      .evaluate((el) => el.scrollIntoView({ block: "center" }))
    const rail = page.locator(".source-rail")
    await expect(rail).toHaveCSS(
      "position",
      width >= 1024 ? "sticky" : "static"
    )
    if (width < 1024)
      await page.getByRole("link", { name: "View original" }).click()
    await expect(page.locator("mark")).toBeInViewport()
    await expect(page.locator("mark")).toHaveText(
      "order without creating an account"
    )
    expect(
      await page.evaluate(() => document.body.scrollWidth)
    ).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 1280, height: 520 })
  await expect(page.locator(".source-rail")).toHaveCSS("position", "static")
})
