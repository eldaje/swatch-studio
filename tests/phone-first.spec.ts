import { test, expect, type Page } from "@playwright/test";
const tap = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).tap();
test("first visit opens the canvas, edits, saves and finds Home again", async ({
  page,
}) => {
  await page.goto("/");
  const tray = page.locator(".tray");
  await expect(tray).toBeVisible();
  await expect(page.locator("aside")).toBeHidden();
  await tap(page, "Terracotta Ink");
  await expect(tray.locator(".quickInk")).toContainText("#744B43");
  await tap(page, "Favorite");
  await expect(tray.getByTitle("Favorite")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await tap(page, "Save");
  await page.getByLabel("Version name").fill("Phone version");
  await tap(page, "To library");
  await tap(page, "Menu");
  await tap(page, "Library");
  await expect(
    page.getByRole("button", { name: "Phone version" }),
  ).toBeVisible();
  await tap(page, "Close");
  await tap(page, "Exit full screen");
  await expect(page.locator("aside")).toBeVisible();
  await tap(page, "Home");
  await expect(tray.locator(".quickInk")).toContainText("#744B43");
  await tap(page, "Modes");
  await tap(page, "Combo");
  await expect(page.getByRole("button", { name: "Apply pair" })).toBeVisible();
  await tap(page, "Home");
  await expect(tray).toBeVisible();
});
test("fold options, move by layer and recover color controls", async ({
  page,
}) => {
  await page.goto("/");
  await tap(page, "Front");
  const art = page.locator(".art svg").first();
  const height = (await art.boundingBox())!.height;
  await tap(page, "Hide options");
  await expect
    .poll(async () => (await art.boundingBox())!.height)
    .toBeGreaterThan(height + 80);
  await tap(page, "Layers");
  await page.getByTitle("Edit Wordmark").tap();
  await tap(page, "Color");
  await expect(page.locator(".trayScroll")).toBeVisible();
  await expect(page.getByLabel("Tray field")).toHaveValue("mark");
  await tap(page, "Object mode");
  await tap(page, "Move");
  await page.getByLabel("Align to").selectOption("line");
  await tap(page, "Center horizontally");
  await tap(page, "Home");
  await expect(page.locator(".objectPanel")).toBeHidden();
});
test("rotation keeps tools and card in bounds", async ({ page }) => {
  await page.goto("/");
  await tap(page, "Front");
  for (const [width, height] of [
    [320, 640],
    [844, 390],
    [568, 320],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll(".viewport,.tray,.zoomTools")].every(
            (el) => {
              const b = el.getBoundingClientRect();
              return (
                b.width > 0 &&
                b.left >= 0 &&
                b.right <= innerWidth + 1 &&
                b.bottom <= innerHeight + 1 &&
                el.scrollWidth <= el.clientWidth + 1
              );
            },
          ),
        ),
      )
      .toBe(true);
    const view = await page.locator(".viewport").boundingBox();
    expect(view!.height).toBeGreaterThan(height > width ? 245 : height - 115);
    await tap(page, "Hide options");
    await expect(page.locator(".trayScroll")).toBeHidden();
    await tap(page, "Show options");
  }
});
test("standard phone preference survives refresh", async ({ page }) => {
  await page.goto("/");
  await tap(page, "Menu");
  await tap(page, "Settings");
  await page.getByText("Layout and interaction").click();
  const toggle = page.getByLabel("Start in full screen on phones");
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await tap(page, "Close");
  await page.reload();
  await expect(page.locator("aside")).toBeVisible();
  await expect(page.locator(".tray")).toHaveCount(0);
});
test("manual fullscreen keeps the phone tools after an inspector visit and Safari-sized rotation", async ({
  page,
}) => {
  // Chromium cannot resize a native fullscreen window. Exercise the phone
  // CSS fallback here and leave native fullscreen enabled in other tests.
  await page.addInitScript(() => {
    Object.defineProperty(document, "fullscreenEnabled", { value: false });
  });
  await page.goto("/");
  await tap(page, "Front");
  await tap(page, "Fine script");
  await tap(page, "Exit full screen");
  await expect(page.locator("aside")).toBeVisible();
  await tap(page, "Full screen");
  await expect(
    page.getByRole("button", { name: "Exit full screen" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
  const tray = page.locator(".tray");
  await tray.getByLabel("Tray field").selectOption("mark");
  await tray.getByRole("button", { name: "Terracotta Ink", exact: true }).tap();
  for (const [width, height] of [
    [834, 330],
    [568, 320],
    [390, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(tray.getByLabel("Tray field")).toHaveValue("mark");
    await expect(tray.locator(".quickInk")).toContainText("#744B43");
    await expect(tray.getByTitle("Favorite")).toBeInViewport();
    if (width > height) {
      await expect
        .poll(
          async () =>
            (await page.locator(".art svg").first().boundingBox())!.height,
        )
        .toBeGreaterThan(height - 75);
      const view = await page.locator(".viewport").boundingBox();
      expect((await tray.boundingBox())!.x).toBeGreaterThanOrEqual(
        view!.x + view!.width - 1,
      );
      await tap(page, "Hide options");
      await tap(page, "Show options");
    }
  }
  await tray.getByTitle("Layers").tap();
  await expect(page.locator(".layerStack")).toBeVisible();
  await tap(page, "Done");
  await tap(page, "Workspace home");
  await expect(page.locator(".studioHome")).toBeInViewport();
  await expect(tray.locator(".quickInk")).toContainText("#744B43");
});
