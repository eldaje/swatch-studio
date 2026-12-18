import { test, expect } from "@playwright/test";
import { openMode } from "./navigation";
test("hold explains an icon without executing it, snap sensitivity persists", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const button = page.locator("header .saveDraft");
  await button.hover();
  const session = await page.context().newCDPSession(page);
  const r = (await button.boundingBox())!;
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: r.x + 20, y: r.y + 20 }],
  });
  await expect(page.getByRole("tooltip")).toHaveText("Save");
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await click("Menu");
  await click("Settings");
  await page.getByText("Layout and interaction").click();
  await page.getByLabel("Snap sensitivity").selectOption("3");
  await page.reload();
  await click("Menu");
  await click("Settings");
  await page.getByText("Layout and interaction").click();
  await expect(page.getByLabel("Snap sensitivity")).toHaveValue("3");
});
test("same paint shapes remain separate and overlapping objects can be picked", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Setup");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "test.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#ffffff"/><rect x="20" y="20" width="80" height="80" fill="#234321"/><rect x="30" y="21" width="80" height="80" fill="#234321"/></svg>',
      ),
    });
  await page.getByRole("button", { name: /Confirm .*fields/ }).click();
  await click("Select object");
  const art = page.locator(".art svg").first();
  const b = (await art.boundingBox())!;
  await art.click({ position: { x: b.width * 0.3, y: b.height * 0.3 } });
  const choices = page.getByLabel("Layers at point");
  await expect(choices.locator("option")).toHaveCount(3);
  await choices.selectOption("field1");
  await expect(page.getByLabel("Field", { exact: true })).toHaveValue("field1");
  await click("Move");
  await expect(page.locator(".guides")).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect
    .poll(async () =>
      Math.abs(
        (await page.locator(".guides").boundingBox())!.width -
          (await art.boundingBox())!.width,
      ),
    )
    .toBeLessThan(2);
  await page.screenshot({
    path:
      "test-results/precision-landscape-" + test.info().project.name + ".png",
  });
});
test("adjust highlight bounds and undo one gesture", async ({ page }) => {
  await page.goto("/");
  await openMode(page, "Markup");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Highlight");
  const canvas = page.getByLabel("Annotation canvas");
  const b = (await canvas.boundingBox())!;
  async function drag(x: number, y: number, dx: number, dy: number) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 5 });
    await page.mouse.up();
  }
  await drag(b.x + 50, b.y + 50, 90, 55);
  const rect = canvas.locator("g[data-mark] rect").first();
  const w = await rect.getAttribute("width");
  await click("Move");
  await page.mouse.click(b.x + 96, b.y + 54);
  const end = (await canvas.locator('[data-end="1"]').boundingBox())!;
  await drag(end.x + end.width / 2, end.y + end.height / 2, 32, 12);
  await expect(rect).not.toHaveAttribute("width", w!);
  const initial = await rect.getAttribute("x");
  await click("Nudge right");
  await expect(rect).not.toHaveAttribute("x", initial!);
  await click("Undo markup");
  await expect(rect).toHaveAttribute("x", initial!);
  await click("Undo markup");
  await expect(rect).toHaveAttribute("width", w!);
});
test("subtract wand restores on undo", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Field repair");
  const canvas = page.getByLabel("Selection canvas");
  const hit = () => canvas.click({ position: { x: 10, y: 10 } });
  await hit();
  const count = page.locator(".repairFoot output");
  await expect(count).not.toHaveText("0 px");
  const total = await count.textContent();
  await page.getByLabel("Subtract with wand").check();
  await hit();
  await expect(count).toHaveText("0 px");
  await click("Undo selection");
  await expect(count).toHaveText(total!);
});
