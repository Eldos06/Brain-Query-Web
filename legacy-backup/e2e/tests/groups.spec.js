import { expect, test } from "@playwright/test";

test("opens groups and classes", async ({ page }) => {
  await page.goto("/groups");
  await expect(page.getByRole("heading", { name: "Groups & My Classes" })).toBeVisible();
});

