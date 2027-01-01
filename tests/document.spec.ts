import { test, expect, type Page } from "@playwright/test"

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first()
const approve = async (page: Page) => {
  await button(page, "Review brief").click()
  await button(page, "Approve scope").click()
  await expect(page.locator("#brief-heading")).toBeFocused()
}
test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (route) => route.abort())
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          if (document.body.dataset.deny) throw new Error("Denied")
          document.body.dataset.clipboard = value
        },
      },
    })
    window.print = () => {
      document.body.dataset.print = "requested"
    }
  })
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  await expect(page.locator(".questions li")).toHaveCount(3)
})
test("read mode, keyboard cancellation, explicit save and unchanged approval", async ({
  page,
}) => {
  await approve(page)
  const heading = page.locator("#brief-heading")
  const title = page.getByRole("textbox", { name: "Project brief" })
  await expect(heading).toHaveText("Restaurant website")
  await expect(
    page.locator(
      ".publication input[type=text],.publication textarea,.title-editor"
    )
  ).toHaveCount(0)
  await page.locator(".check-line input").first().check()
  await button(page, "Edit brief").press("Enter")
  await expect(title).toBeFocused()
  await title.fill("Old title")
  await title.press("Escape")
  await expect(page.getByRole("alertdialog")).toBeVisible()
  await button(page, "Keep editing").press("Enter")
  await expect(title).toHaveValue("Old title")
  await expect(title).toBeFocused()
  await button(page, "Cancel").click()
  await button(page, "Discard changes").click()
  await expect(heading).toHaveText("Restaurant website")
  await expect(button(page, "Edit brief")).toBeFocused()
  await button(page, "Edit brief").click()
  await title.fill("   ")
  await expect(button(page, "Save title")).toBeDisabled()
  await title.fill("Dining guide — web edition")
  await button(page, "Save title").click()
  await expect(heading).toHaveText("Dining guide — web edition")
  await expect(page.locator(".check-line input").first()).toBeChecked()
  await expect(page.locator(".commitment").first()).toContainText(
    "Restaurant website"
  )
  await expect(page.locator(".approval-note")).toContainText(
    "Client sign-off is separate"
  )
})
test("copied and printed text omit private contact details, hidden content and expanded sources", async ({
  page,
}) => {
  const click = (name: string) => button(page, name).click()
  await click("New request")
  await click("Clear session")
  const quote =
    "Design a poster for Violet at violet@example.org or +1 415 555 0199"
  await page.locator("#source").fill(quote)
  await page.locator(".privacy").click()
  await page
    .getByLabel("Redacted preview")
    .fill("Design a poster for [Hidden] at [Email] or [Phone]")
  await page.locator("#add").click()
  await page.getByLabel("Requirement", { exact: true }).fill(quote)
  await page.getByRole("combobox", { name: "Status" }).selectOption("confirmed")
  await page
    .getByLabel("Details")
    .fill("Do not exceed ₹45,000 by 8 January 2027.")
  await page.getByLabel(/Exact wording/).fill(quote)
  await click("Add delivery check")
  await page.getByLabel("Action", { exact: true }).fill("Open Violet proofs")
  await page
    .getByLabel("Pass condition")
    .fill("Proofs for violet@example.org are visible")
  await click("Save")
  await approve(page)
  await page
    .getByRole("link", { name: /Show evidence for requirement/ })
    .press("Enter")
  await expect(page.locator(".doc-source q")).toHaveText(quote)
  await expect(page.locator(".doc-source q")).toBeVisible()
  await click("Copy combined")
  const copied = await page.locator("body").getAttribute("data-clipboard")
  expect(copied).toContain("Do not exceed ₹45,000 by 8 January 2027.")
  expect(copied).toContain("[01] Open [Hidden] proofs")
  expect(copied).not.toMatch(
    /Violet|example.org|555 0199|Original request|Edit brief/i
  )
  await expect(page.locator(".copy-status")).toHaveText(
    "Brief and checklist copied."
  )
  await click("Print / Save PDF")
  await expect(page.locator("body")).toHaveAttribute("data-print", "requested")
  await page.emulateMedia({ media: "print" })
  const printed = await page.locator("body").innerText()
  expect(printed).toContain("BriefReady")
  expect(printed).toContain("₹45,000")
  expect(printed).not.toMatch(
    /Violet|example.org|555 0199|Original request|Share document|Edit brief|Add answer/i
  )
  await expect(
    page.locator(
      "button:visible,input:visible,textarea:visible,nav:visible,.doc-source q:visible"
    )
  ).toHaveCount(0)
})
test("clipboard denial provides selectable text and recovery", async ({
  page,
}) => {
  await approve(page)
  await page.evaluate(() => (document.body.dataset.deny = "yes"))
  await button(page, "Copy brief").click()
  await expect(page.getByRole("alert")).toContainText("Clipboard unavailable")
  const field = page.getByRole("textbox", { name: "Text to copy" })
  await expect(field).toBeFocused()
  await expect(field).toHaveValue(/Approved delivery commitments/)
  await expect(field).not.toHaveValue(/Delivery checklist|We need a restaurant/)
  await page.evaluate(() => delete document.body.dataset.deny)
  await button(page, "Copy checklist").click()
  await expect(field).toHaveCount(0)
  await expect(page.locator(".copy-status")).toHaveText("Checklist copied.")
})
for (const width of [1440, 820, 390, 320]) {
  test(
    "responsive long title, linked evidence, export groups and check states " +
      width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 830 })
      const click = (name: string) => button(page, name).click()
      await click("Add answer")
      await click("Use sample answer")
      await click("Review changes")
      for (let n = 0; n < 3; n++) await click("Accept change")
      await approve(page)
      await click("Edit brief")
      await page
        .getByLabel("Project brief")
        .fill("Restaurant catalogue " + "Section".repeat(35))
      await click("Save title")
      const checks = page.locator(".check-line")
      await checks.nth(2).getByRole("checkbox").check()
      await checks.nth(2).getByRole("link").press("Enter")
      const evidence = page.locator("#record-3 details")
      await expect(evidence.locator("q")).toHaveText([
        "Staff will call to confirm.",
        "booking",
      ])
      await expect(evidence).toContainText("Original request")
      await expect(evidence).toContainText("Client answer")
      await expect(page.locator(".open-line")).toHaveCount(2)
      await expect(
        page.getByRole("progressbar", { name: "Deliverable coverage" })
      ).toHaveAttribute("value", "3")
      await expect(
        page.getByRole("progressbar", { name: "Completed checks" })
      ).toHaveAttribute("value", "1")
      await click("Copy combined")
      const copy = await page.locator("body").getAttribute("data-clipboard")
      expect(copy).toContain("Explicit exclusions")
      expect(copy).toContain("Do not display live table availability.")
      expect(copy).toContain("Launch on 8 January 2027.")
      expect(copy).toContain("Open decisions")
      expect(copy).toContain("[x] [03] Submit a reservation request.")
      expect(copy).toContain("[ ] [01]")
      expect(copy).not.toContain("Staff will call to confirm.")
      expect(
        await page
          .locator(".publication")
          .evaluate((el) => el.scrollWidth <= el.clientWidth)
      ).toBe(true)
      await page.emulateMedia({ media: "print" })
      await expect(page.locator(".check-mark")).toHaveText([
        "",
        "",
        "X",
        "",
        "",
      ])
      await expect(evidence.locator("q").first()).toBeHidden()
      await expect(page.locator(".open-line").first()).toBeVisible()
    }
  )
}

test("redacted answers stay local and new uncovered work requires reapproval", async ({
  page,
}) => {
  const click = (name: string) => button(page, name).click()
  await approve(page)
  await page.locator(".check-line input").first().check()
  await page
    .locator(".open-line")
    .first()
    .getByRole("button", { name: "Add answer" })
    .click()
  await page
    .getByLabel("Client answer")
    .fill("Staff call Violet to confirm via violet@example.org.")
  await page.getByText("Manual wording and privacy masks").click()
  await page
    .getByLabel("Redacted answer")
    .fill("Staff call [Hidden] to confirm via [Email].")
  await page.getByLabel(/Manual wording/).fill("Staff call Violet to confirm.")
  await click("Review changes")
  await click("Accept change")
  await expect(page.getByText(/Draft out of date/)).toBeVisible()
  await expect(page.locator(".publication")).toHaveCount(0)
  await approve(page)
  await expect(page.locator(".check-line input").first()).toBeChecked()
  await expect(page.locator(".uncovered")).toContainText("Booking method")
  await expect(page.locator(".check-totals")).toContainText(
    "2 of 3 deliverables have checks"
  )
  await page.locator(".check-line input").last().check()
  await expect(page.locator(".check-totals")).toContainText(
    "2 of 2 checks completed"
  )
  await page.locator("#record-3 summary").click()
  await expect(page.locator("#record-3 q").first()).toHaveText(
    "Staff call Violet to confirm via violet@example.org."
  )
  await click("Copy combined")
  const output = await page.locator("body").getAttribute("data-clipboard")
  expect(output).toContain("Staff call [Hidden] to confirm.")
  expect(output).not.toMatch(/Violet|example.org|project complete/i)
  await click("Add delivery check")
  await expect(page.getByLabel("Requirement", { exact: true })).toHaveValue(
    "Booking method"
  )
})
