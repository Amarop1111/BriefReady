import { test, expect } from "@playwright/test"

for (const width of [1440, 820, 390, 320]) {
  test.describe("workspace " + width, () => {
    test.use({ viewport: { width, height: 850 } })
    test.beforeEach(async ({ page }) => {
      await page.goto(
        new URL(
          "/workspace",
          process.env.BRIEFREADY_URL ?? "http://127.0.0.1:5173"
        ).href
      )
    })
    test("local example, keyboard evidence, editing and approval", async ({
      page,
    }) => {
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true })
      await expect(page.getByText("Local demo")).toBeVisible()
      await expect(page.locator(".questions li")).toHaveCount(3)
      await expect(page.locator(".confirmed")).toHaveCount(2)
      await page.locator("#item-4").press("Enter")
      await expect(page.locator("mark")).toHaveText("by Friday")
      await page.locator("#item-5").click()
      await expect(page.locator("mark")).toHaveCount(0)
      await button("Edit Restaurant website").click()
      await page
        .getByLabel("Requirement", { exact: true })
        .fill("Restaurant site")
      await button("Save").click()
      await button("Review brief").click()
      await expect(page.getByLabel("Project brief")).toHaveCount(0)
      await button("Approve scope").click()
      await expect(page.locator("#brief-heading")).toHaveText("Restaurant site")
      await button("Edit brief").click()
      await expect(page.getByLabel("Project brief")).toHaveValue(
        /Restaurant site/
      )
      await expect(page.getByLabel("Project brief")).not.toHaveValue(/Friday/)
      await page.getByLabel("Project brief").fill("New wording")
      await button("Save title").click()
      await expect(page.locator("#brief-heading")).toHaveText("New wording")
      await button("Requirements").click()
      await button("Edit Restaurant site").click()
      await button("Save").click()
      await expect(page.getByText(/Draft out of date/)).toBeVisible()
      await button("Clear").click()
      await page.getByRole("button", { name: "Clear session" }).click()
      await button("Load example").first().click()
      await expect(page.locator("mark")).toHaveText("restaurant website")
    })
    test("blank validation, redaction and manual evidence", async ({
      page,
    }) => {
      await page.getByRole("button", { name: "New request" }).click()
      await page.getByRole("button", { name: "Clear session" }).click()
      await page.locator("#add").click()
      await expect(page.getByRole("alert")).toBeVisible()
      const source = page.locator("#source")
      const original =
        "Design a logo for Chris at chris@example.com and a second logo"
      await source.fill(original)
      await page.locator(".privacy").click()
      const preview = page.getByLabel("Redacted preview")
      await expect(preview).toHaveValue(/\[Email\]/)
      await source.press("Control+Home")
      await source.press("Control+Shift+ArrowRight")
      await page.getByRole("button", { name: "Hide selection" }).click()
      await expect(preview).toHaveValue(/\[Hidden\]/)
      await preview.fill("Anonymous")
      await expect(source).toHaveValue(original)
      await page.getByRole("button", { name: "Reset preview" }).click()
      await page.getByRole("button", { name: "Reset masks" }).click()
      await expect(preview).toHaveValue(/\[Email\]/)
      await page.locator("#add").click()
      await page.getByLabel("Requirement", { exact: true }).fill("Second logo")
      await page
        .getByRole("combobox", { name: "Status" })
        .selectOption("confirmed")
      const quote = page.getByLabel("Exact wording")
      await quote.fill("video")
      await expect(page.getByRole("button", { name: "Save" })).toBeDisabled()
      await quote.fill("logo")
      await page.getByLabel("Occurrence").selectOption({ index: 2 })
      await page.getByRole("button", { name: "Save" }).click()
      await expect(page.locator("mark")).toHaveText("logo")
      expect(
        await page
          .locator("mark")
          .evaluate((el) => el.previousSibling?.textContent)
      ).toBe(original.slice(0, -4))
      expect(
        await page.evaluate(() => document.body.scrollWidth)
      ).toBeLessThanOrEqual(width)
    })
  })
}
