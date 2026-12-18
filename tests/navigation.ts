import type { Page } from "@playwright/test";
export async function openMode(page: Page, name: string) {
  const hub = page.getByRole("button", { name: "Modes", exact: true });
  if (await hub.isVisible()) await hub.click();
  await page.getByRole("button", { name, exact: true }).click();
}
export async function holdRestore(page: Page) {
  await page
    .getByRole("button", { name: "Restore defaults", exact: true })
    .click({ delay: 680 });
}
