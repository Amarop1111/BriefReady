import { test, expect, type Page } from "@playwright/test"

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).first()
const visit = async (page: Page) => {
  await page.goto(
    new URL("/workspace", process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173")
      .href
  )
  await expect(page.locator(".questions li")).toHaveCount(3)
}
async function checkWidth(page: Page) {
  expect(
    await page.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          "button,input,select,textarea,.panel,dialog[open]"
        )
      )
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1)
        })
        .map((el) => el.className)
    )
  ).toEqual([])
}
for (const width of [1440, 820, 390, 320]) {
  test("sample answer through delivery " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await visit(page)
    await checkWidth(page)
    const click = (name: string) => button(page, name).click()
    await click("Add answer")
    if (width === 390)
      await page
        .getByLabel("Client answer")
        .fill(
          "Staff will call to confirm. No live availability.\nLaunch on 8 January 2027."
        )
    else await click("Use sample answer")
    await checkWidth(page)
    await expect(button(page, "Review changes")).toBeInViewport({ ratio: 1 })
    await click("Review changes")
    await expect(page.locator(".proposals article")).toHaveCount(3)
    await expect(page.locator("#pending-title")).toBeFocused()
    await expect(page.locator(".proposals article").first()).toContainText(
      "Should staff call"
    )
    await expect(page.locator(".proposals article").first()).toContainText(
      "The reservation process is unspecified."
    )
    await expect(page.locator(".proposals article").first()).toContainText(
      "Staff will call to confirm."
    )
    await checkWidth(page)
    await expect(button(page, "Approve scope")).toHaveCount(0)
    for (let i = 0; i < 3; i++) await click("Accept change")
    await expect(page.locator(".confirmed")).toHaveCount(5)
    await click("Review brief")
    await click("Approve scope")
    await expect(page.locator("#brief-heading")).toBeFocused()
    await checkWidth(page)
    await expect(page.locator(".commitment")).toHaveCount(3)
    await expect(page.locator(".context-item")).toHaveCount(2)
    await expect(
      page.locator(".context-item").filter({ hasText: "Exclusion" })
    ).toContainText("Do not display")
    await expect(
      page.locator(".context-item").filter({ hasText: "Constraint" })
    ).toContainText("8 January")
    await expect(
      page.locator(".commitment").filter({ hasText: "form fields" })
    ).toHaveCount(0)
    await expect(page.locator(".open-line").first()).toContainText(
      "Reservation form fields"
    )
    await expect(page.locator(".check-line")).toHaveCount(5)
    await expect(page.locator(".brief")).toContainText(
      "No instant reservation confirmation"
    )
    await page.getByRole("checkbox").first().check()
    await page.getByRole("checkbox").nth(1).check()
    await expect(page.getByText("2 of 5 checks completed")).toBeVisible()
    await click("Edit brief")
    await click("Edit commitment")
    await page.getByLabel("Details").fill("A website for the restaurant")
    await click("Save")
    await expect(page.getByText(/Draft out of date/)).toBeVisible()
    await click("Review brief")
    await expect(page.locator(".reapproval")).toContainText("Review [01]")
    await expect(page.locator(".reapproval")).toContainText(
      "1 of 2 completed checks will stay checked"
    )
    await expect(button(page, "Copy brief")).toHaveCount(0)
    await expect(page.locator(".brief")).toContainText("client sign-off")
    await click("Approve scope")
    await expect(page.getByText("1 of 5 checks completed")).toBeVisible()
    await expect(page.getByRole("checkbox").first()).not.toBeChecked()
    await page.emulateMedia({ media: "print" })
    await expect(page.locator(".request")).toBeHidden()
    await expect(page.locator(".brief button:visible")).toHaveCount(0)
    await expect(page.locator(".brief")).toBeVisible()
    await expect(
      page.getByText("Client answer", { exact: true }).first()
    ).not.toBeVisible()
  })
}

test("clarification keeps acknowledgements editable and partial answers open", async ({
  page,
}) => {
  await page.route("**/api/**", (route) => route.abort())
  await visit(page)
  await button(page, "New request").click()
  await page.getByRole("button", { name: "Clear session" }).click()
  await page.locator("#source").fill("Build a product catalogue.")
  await page.locator("#add").click()
  await page
    .getByLabel("Requirement", { exact: true })
    .fill("Product photographs")
  await page
    .getByLabel(/Priority question/)
    .fill(
      "When exactly will the product photographs be provided and in what format?"
    )
  await button(page, "Save").click()
  await button(page, "Add answer").click()
  const answer = page.getByLabel("Client answer")
  for (const value of [
    "okay",
    " OK! ",
    "Hmm...",
    "fine",
    "thanks",
    "?!…",
    "Yes",
  ]) {
    await answer.fill(value)
    await expect(answer).toHaveValue(value)
    await expect(page.locator("#answer-hint")).toBeVisible()
    await expect(button(page, "Review manually")).toBeDisabled()
    await expect(button(page, "Preview for AI")).toBeDisabled()
  }
  await page.getByText("Manual wording and privacy masks").click()
  await page.getByLabel(/Manual wording/).fill("Friday as JPEGs")
  await expect(button(page, "Review manually")).toBeDisabled()
  await answer.fill("Friday")
  await expect(button(page, "Preview for AI")).toBeEnabled()
  await button(page, "Review manually").click()
  await expect(page.locator(".proposals")).toContainText("Partial answer")
  await button(page, "Accept change").click()
  await expect(page.locator("#item-1")).toContainText("Unclear")
  await button(page, "Add answer").click()
  await answer.fill("Friday 8 January 2027 as JPEGs")
  await button(page, "Review manually").click()
  await button(page, "Accept change").click()
  await expect(page.locator(".confirmed")).toHaveCount(1)
})

test("manual association, rejection, editing, incomplete evidence and masking", async ({
  page,
}) => {
  await visit(page)
  await button(page, "New request").click()
  await button(page, "Keep session").click()
  await expect(page.locator("#source")).toHaveValue(/restaurant/)
  await button(page, "New request").click()
  await page.getByRole("button", { name: "Clear session" }).click()
  await expect(button(page, "New request")).toHaveCount(0)
  await page.locator("#source").fill("  ")
  await page.locator("#add").click()
  await expect(page.getByRole("alert")).toBeVisible()
  await page
    .locator("#source")
    .fill(
      "Brand guide by 2027-01-08 for $1500000000. Email work@test.org or +1 415 555 0199"
    )
  await page.locator(".privacy").click()
  await expect(page.locator(".privacy")).toContainText("2 masks")
  await expect(page.getByLabel("Redacted preview")).toHaveValue(
    /2027-01-08 for \$1500000000.*\[Email\].*\[Phone\]/
  )
  await page.locator("#add").click()
  await page.getByLabel("Requirement", { exact: true }).fill("Output format")
  await page.getByLabel(/Priority question/).fill("Which format?")
  await button(page, "Save").click()
  for (const action of ["Reject", "Accept change"]) {
    await button(page, "Add answer").click()
    await page.getByLabel("Client answer").fill("   ")
    await expect(button(page, "Review manually")).toBeDisabled()
    await page.getByLabel("Client answer").fill("PDF please")
    await button(page, "Review manually").click()
    await button(page, "Edit proposal").click()
    await page
      .getByRole("textbox", { name: "Proposed change", exact: true })
      .fill("Deliver a PDF")
    await button(page, "Save proposal").click()
    await expect(page.locator(".proposals")).toContainText("PDF please")
    await button(page, action).click()
    if (action === "Reject")
      await expect(page.locator(".missing")).toHaveCount(1)
  }
  await expect(page.locator("#item-1")).toContainText("Deliver a PDF")
  await button(page, "Edit Output format").click()
  await button(page, "Add delivery check").click()
  await page.getByLabel("Action", { exact: true }).fill("Open the guide")
  await page.getByLabel("Pass condition").fill("The file opens as a PDF")
  await button(page, "Save").click()
  await button(page, "Review brief").click()
  await button(page, "Approve scope").click()
  await expect(page.locator(".check-line")).toContainText(
    "The file opens as a PDF"
  )
})

test("manual delivery checks can be customized before approval and copied with gaps", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value
        },
      },
    })
  )
  await visit(page)
  const click = (name: string) => button(page, name).click()
  await click("New request")
  await page.getByRole("button", { name: "Clear session" }).click()
  await page.locator("#source").fill("Produce a video. Art direction.")
  for (const text of ["Produce a video", "Art direction"]) {
    await page.locator("#add").click()
    await page.getByLabel("Requirement", { exact: true }).fill(text)
    await page
      .getByRole("combobox", { name: "Status" })
      .selectOption("confirmed")
    await page.getByLabel(/Exact wording from/).fill(text)
    if (text === "Produce a video") {
      await expect(page.getByLabel("Pass condition")).toHaveValue(/video/)
      await page
        .getByLabel("Action", { exact: true })
        .fill("Play the delivered video")
      await page.getByLabel("Pass condition").fill("The video plays")
    }
    await click("Save")
  }
  await click("Review brief")
  await click("Approve scope")
  await expect(page.locator(".check-line")).toHaveCount(1)
  await click("Copy checklist")
  const output = await page.locator("body").getAttribute("data-copied")
  expect(output).toContain("1 of 2 deliverables have checks")
  expect(output).toContain(
    "[01] Play the delivered video Pass when: The video plays"
  )
  expect(output).toContain("[02] Needs a delivery check: Art direction")
})

test("copy actions separate brief and checks", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value
        },
      },
    })
  )
  await visit(page)
  await button(page, "Review brief").click()
  await button(page, "Approve scope").click()
  for (const name of ["Copy brief", "Copy checklist", "Copy combined"]) {
    await button(page, name).click()
    const value = await page.locator("body").getAttribute("data-copied")
    expect(value?.includes("Open decisions")).toBe(name !== "Copy checklist")
    expect(value?.includes("Delivery checklist")).toBe(name !== "Copy brief")
    expect(value).not.toContain("We need a restaurant")
  }
})

test("keyboard discard protects edits, restores focus and keeps a valid short reply", async ({
  page,
}) => {
  await visit(page)
  const trigger = page
    .locator(".questions button")
    .filter({ hasText: "Add answer" })
    .nth(1)
  await trigger.press("Enter")
  const answer = page.getByLabel("Client answer")
  await expect(answer).toBeFocused()
  await answer.fill("Yes")
  await answer.press("Escape")
  const alert = page.getByRole("alertdialog", { name: "Discard this answer?" })
  await expect(alert).toBeVisible()
  await expect(button(page, "Keep editing")).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(button(page, "Discard answer")).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(alert).toHaveCount(0)
  await expect(answer).toBeFocused()
  await expect(answer).toHaveValue("Yes")
  await answer.press("Escape")
  await button(page, "Keep editing").press("Enter")
  await expect(answer).toHaveValue("Yes")
  await answer.press("Escape")
  await button(page, "Discard answer").press("Enter")
  await expect(trigger).toBeFocused()
  await trigger.press("Enter")
  await expect(answer).toHaveValue("")
  await answer.fill("Yes")
  await button(page, "Review changes").click()
  await expect(page.locator(".proposals")).toContainText(
    "Should customers see live table availability?"
  )
  await button(page, "Accept change").click()
  await expect(page.locator("#item-5")).toContainText("Confirmed")
})

test("decide proposals individually and keep the open question after an edit", async ({
  page,
}) => {
  await visit(page)
  await button(page, "Add answer").click()
  await page.getByLabel("Client answer").fill("yes")
  await expect(button(page, "Review changes")).toBeDisabled()
  await page.getByLabel("Client answer").fill("")
  await button(page, "Use sample answer").click()
  await button(page, "Review changes").click()
  const first = page.locator(".proposals article").first()
  await button(page, "Edit proposal").click()
  await page
    .getByRole("textbox", { name: "Proposed change", exact: true })
    .fill("Staff call to confirm bookings.")
  await page.getByLabel(/Keep this decision open/).check()
  await button(page, "Save proposal").click()
  await expect(button(page, "Edit proposal")).toBeFocused()
  await expect(first).toContainText("Partial answer")
  await expect(page.locator(".proposals article")).toHaveCount(3)
  await button(page, "Accept change").click()
  await expect(first.locator("h3")).toBeFocused()
  await button(page, "Reject").click()
  await button(page, "Accept change").click()
  await expect(page.locator("#item-3")).toContainText(
    "Staff call to confirm bookings."
  )
  await expect(page.locator("#item-3")).toContainText("Unclear")
  await expect(page.locator("#item-4")).toContainText("Unclear")
  await expect(page.locator("#item-5")).toContainText("Exclusion")
  await button(page, "Review brief").click()
  await expect(page.locator(".open-line")).toHaveCount(4)
  const evidence = page.locator(".open-line").first().locator("details")
  await evidence.locator("summary").press("Enter")
  await expect(evidence).toContainText("Staff will call to confirm.")
})

test("only an edited test resets within a single commitment", async ({
  page,
}) => {
  await visit(page)
  for (const action of [
    "Add answer",
    "Use sample answer",
    "Review changes",
    "Accept change",
    "Accept change",
    "Accept change",
    "Review brief",
    "Approve scope",
  ])
    await button(page, action).click()
  const checks = page.locator(".check-line input")
  await checks.nth(2).check()
  await checks.nth(3).check()
  await button(page, "Edit brief").click()
  await page.getByLabel("Project brief").fill("Custom working title")
  await button(page, "Save title").click()
  await button(page, "Edit brief").click()
  await page.getByRole("button", { name: "Edit commitment" }).nth(2).click()
  await page
    .getByLabel("Pass condition")
    .first()
    .fill("Staff see the submitted request.")
  await button(page, "Save").click()
  await button(page, "Review brief").click()
  await expect(page.locator(".reapproval")).toContainText("Review [03]")
  await button(page, "Approve scope").click()
  await expect(checks.nth(2)).not.toBeChecked()
  await expect(checks.nth(3)).toBeChecked()
  await expect(page.locator("#brief-heading")).toHaveText(
    "Custom working title"
  )
  await button(page, "Edit brief").click()
  await expect(page.getByLabel("Project brief")).toHaveValue(
    "Custom working title"
  )
})
