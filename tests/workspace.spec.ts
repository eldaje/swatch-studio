import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { holdRestore, openMode } from "./navigation";
test("pinned workspace, keyboard, field, history and isolated reference", async ({
  page,
}, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const inspector = page.locator("aside"),
    stage = page.locator(".stage"),
    field = page.getByLabel("Field", { exact: true });
  await field.selectOption("contacts");
  await page.keyboard.press("ArrowRight");
  const value = page.locator(".choice code");
  const after = await value.innerText();
  await page.keyboard.press("ArrowLeft");
  await expect(value).not.toHaveText(after);
  await holdRestore(page);
  await expect(field).toHaveValue("contacts");
  await click("Menu");
  await click("Settings");
  await click("History");
  await expect(page.locator(".logEntry").first()).toBeVisible();
  await click("Close");
  await click("Terracotta Ink");
  await openMode(page, "Compare");
  await click("Set reference");
  await click("Close");
  await click("Deep Navy");
  await page.reload();
  await openMode(page, "Compare");
  await expect(
    page.getByRole("button", { name: "Ref Lock", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Draft B", exact: true }),
  ).toHaveCount(0);
  await click("Close");
  await click("Setup");
  await click("Project actions");
  await click("Duplicate draft A");
  await click("Save");
  const download = page.waitForEvent("download");
  await click("To device");
  const data = JSON.parse(readFileSync(await (await download).path(), "utf8"));
  expect(data.reference.contacts.fill).toBe("#744B43");
  expect(data.alternate.contacts.fill).toBe("#111A2C");
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [568, 320],
    [320, 680],
    [768, 1024],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await inspector.evaluate((el) => (el.scrollTop = 0));
    const box = await stage.boundingBox();
    await inspector.evaluate((el) => (el.scrollTop = el.scrollHeight));
    expect(await stage.boundingBox()).toEqual(box);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(height + 1);
    expect(
      await page.locator(".viewport").evaluate((e) => e.clientHeight),
    ).toBeGreaterThan(105);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 844)
      await page.screenshot({
        path: "test-results/landscape-" + info.project.name + ".png",
      });
    await openMode(page, "Texture Explorer");
    const dialog = (await page.getByRole("dialog").boundingBox())!;
    expect(
      dialog.y >= box!.y + box!.height - 1 ||
        dialog.x >= box!.x + box!.width - 1,
    ).toBeTruthy();
    await click("Close");
  }
});
test("settings isolate endpoint URLs, do not transmit or include them in export", async ({
  page,
}, info) => {
  const requests: string[] = [];
  await page.route("https://*.example/**", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  async function configure() {
    await click("Menu");
    await click("Settings");
    await page.getByText("Connections · Offline").click();
  }
  await configure();
  const print = page.getByLabel("Print service");
  await print.fill("http://print.example");
  await click("Save connections");
  await expect(page.getByText(/Use an HTTPS/)).toBeVisible();
  await print.fill("https://print.example/jobs");
  await page.getByLabel("Review API").fill("https://review.example/check");
  await click("Save connections");
  await page.screenshot({
    path: "test-results/connections-" + info.project.name + ".png",
  });
  await page.reload();
  await configure();
  await expect(print).toHaveValue("https://print.example/jobs");
  await click("Close");
  await click("Save");
  const wait = page.waitForEvent("download");
  await click("To device");
  expect(readFileSync(await (await wait).path(), "utf8")).not.toContain(
    ".example/",
  );
  await configure();
  await click("Clear");
  await expect(print).toHaveValue("");
  expect(requests).toEqual([]);
});
test("new source staging, palette filters and hand preference", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Setup");
  await click("Project actions");
  await click("New from upload");
  await expect(page.getByRole("dialog").getByText("Open design")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Confirm .*fields/ }),
  ).toHaveCount(0);
  await click("Close");
  await click("Terracotta Ink");
  await click("Favorite");
  await page.locator(".paletteFilter summary").click();
  await click("Favorites");
  await expect(page.locator("aside .colors button")).toHaveCount(1);
  await click("Favorites");
  await page.getByLabel("Palette group").selectOption("Identity sheet");
  await expect(page.locator("aside .colors button")).toHaveCount(4);
  await page.getByLabel("Hide faint").check();
  await expect(page.locator("aside .colors button")).toHaveCount(1);
  await page.getByLabel("Hide faint").uncheck();
  await click("Used on front");
  await expect(page.locator("aside .colors button")).toHaveCount(5);
  await click("Menu");
  await click("Settings");
  await page.getByText("Layout and interaction").click();
  await page.getByLabel("Left-handed controls").check();
  await click("Close");
  await page.reload();
  await expect(page.locator(".zoomTools")).toHaveCSS(
    "flex-direction",
    "row-reverse",
  );
});

test("compact dock, centered titles, thumbnail favorites and preferences", async ({
  page,
}, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Menu");
  const dialog = page.getByRole("dialog");
  expect((await dialog.boundingBox())!.height).toBeLessThanOrEqual(90);
  await page.screenshot({
    path: "test-results/dock-" + info.project.name + ".png",
  });
  await click("Library");
  const box = (await dialog.boundingBox())!,
    heading = (await dialog
      .getByRole("heading", { name: "Library" })
      .boundingBox())!;
  expect(
    Math.abs(box.x + box.width / 2 - heading.x - heading.width / 2),
  ).toBeLessThan(2);
  if (info.project.name === "phone")
    expect(
      await page
        .locator(".shelf")
        .evaluate(
          (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
        ),
    ).toBe(4);
  await page.locator(".shelfItem>button").first().click();
  await click("Favorite item");
  await click("Close");
  await click("Menu");
  await click("Settings");
  await page.getByText("Layout and interaction").click();
  await page.getByLabel("Comfortable spacing").check();
  await page.reload();
  await expect(page.locator(".workspace")).toHaveAttribute(
    "data-roomy",
    "true",
  );
  await click("Menu");
  await click("Library");
  await click("Favorites");
  await expect(page.locator(".shelfItem")).toHaveCount(1);
});

test("hold cancels on early release or drag off, keyboard restores and undo recovers", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Deep Navy", exact: true }).click();
  const color = page.locator(".choice code");
  const reset = page.getByRole("button", { name: "Restore defaults" });
  await reset.click();
  await expect(color).toHaveText("#111A2C");
  await expect(
    page.getByRole("status").filter({ hasText: "Hold to confirm" }),
  ).toBeVisible();
  await reset.hover();
  await page.mouse.down();
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await expect(color).toHaveText("#111A2C");
  await reset.focus();
  await page.keyboard.down("Space");
  await expect(page.getByText(/Release to confirm/)).toBeVisible();
  await page.keyboard.up("Space");
  await expect(color).toHaveText("#A59D00");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(color).toHaveText("#111A2C");
});
test("before after wipe stays on canvas and leaves the draft untouched", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Deep Navy", exact: true }).click();
  await openMode(page, "Compare");
  await page.getByRole("button", { name: "Before / after" }).click();
  const split = page.getByLabel("Before and current split");
  await expect(split).toBeVisible();
  const b = (await split.boundingBox())!;
  await split.click({ position: { x: b.width * 0.77, y: b.height / 2 } });
  expect(+(await split.inputValue())).toBeGreaterThan(65);
  await split.press("Home");
  await expect(split).toHaveValue("0");
  await expect(page.locator(".wipeArt [data-id=name]")).toHaveCount(2);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.locator(".choice code")).toHaveText("#111A2C");
});
