import type { Page } from "@playwright/test";
export async function openMode(page: Page, name: string) {
  const hub = page.getByRole("button", { name: "Modes", exact: true });
  if (await hub.isVisible()) await hub.click();
  await page.getByRole("button", { name, exact: true }).click();
}
