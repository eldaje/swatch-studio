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
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#ffffff"/><rect x="20" y="20" width="80" height="80" fill="#234321"/><rect x="30" y="21" width="80" height="80" fill="#234321"/><rect x="30" y="21" width="80" height="80" fill="#336699"/></svg>',
      ),
    });
  await page.getByRole("button", { name: /Confirm .*fields/ }).click();
  await click("Select object");
  const art = page.locator(".art svg").first();
  const b = (await art.boundingBox())!;
  await art.click({ position: { x: b.width * 0.3, y: b.height * 0.3 } });
  const choices = page.getByLabel("Layers at point");
  await expect(choices.locator("option")).toHaveCount(4);
  await choices.selectOption("field1");
  await expect(page.getByLabel("Field", { exact: true })).toHaveValue("field1");
  await click("Move");
  await expect(page.locator(".guides")).toBeVisible();
  // Identical footprints must both appear, including the completely covered one.
  await expect(page.locator(".contactNotice")).toContainText(
    /Overlap · .+, .+/,
  );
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

test("dropdown opens Object mode and touch drags keep the same SVG until release", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() =>
    Object.defineProperty(DOMMatrix, "fromMatrix", { value: undefined }),
  );
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Front");
  await click("Fine script");
  const session = await page.context().newCDPSession(page);
  const field = page.getByLabel("Field", { exact: true });
  for (const id of ["line", "ring"]) {
    await field.selectOption(id === "line" ? id : "ring:center");
    if (id === "ring") await click("Full screen");
    await page
      .locator(id === "ring" ? ".tray" : ".fieldLine")
      .getByRole("button", { name: "Object mode" })
      .click();
    await expect(page.locator(".objectHead")).toContainText(
      id === "line" ? "Piercing" : "Badge · Center",
    );
    await click("Move");
    const guides = page.locator(".guides");
    await expect(guides).toBeVisible();
    const b = (await guides.boundingBox())!;
    const part = page.locator(".art [data-id=" + id + "]").first();
    const start = await part.getAttribute("transform");
    const node = await part.elementHandle();
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
      dx = 0,
    ) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchEnd" || type === "touchCancel"
            ? []
            : [{ x: b.x + b.width * 0.2 + dx, y: b.y + b.height * 0.2 }],
      });
    for (const end of ["touchCancel", "touchEnd"] as const) {
      await touch("touchStart");
      for (let i = 1; i <= 8; i++) await touch("touchMove", i * 4);
      await expect(part).toHaveAttribute("transform", /matrix/);
      expect(await node.evaluate((n) => n.isConnected)).toBe(true);
      await touch(end);
      if (end === "touchCancel")
        await expect.poll(() => part.getAttribute("transform")).toBe(start);
    }
    await click("Done");
    if (id === "ring") await click("Exit full screen");
    await expect(part).toHaveAttribute("transform", /matrix/);
    await click("Undo");
    await expect.poll(() => part.getAttribute("transform")).toBe(start);
  }
  expect(errors).toEqual([]);
});

test("compact controls keep artwork visible and flag paint crossings only in the guides", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 735 });
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Front");
  await click("Fine script");
  await page.getByLabel("Field", { exact: true }).selectOption("mark");
  await expect(page.locator(".editObject")).toHaveText("");
  await click("Object mode");
  const art = page.locator(".art svg").first();
  expect((await art.boundingBox())!.height).toBeGreaterThan(330);
  await click("Full screen");
  await click("Move");
  const heading = await page.locator(".objectHead b").boundingBox();
  expect(Math.abs(heading!.x + heading!.width / 2 - 195)).toBeLessThan(1);
  const guide = page.locator(".guides");
  const r = (await guide.boundingBox())!;
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  const notice = page.locator(".contactNotice");
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 15, y + r.height * 0.16, { steps: 6 });
  await expect(notice).toContainText("Badge ring");
  await expect(guide.locator(".collision")).toBeVisible();
  await expect(art.locator(".collision")).toHaveCount(0);
  await page.mouse.move(x, y, { steps: 5 });
  await expect(notice).toHaveCount(0);
  await page.mouse.up();
  await page.getByLabel("Edit layer").selectOption("line");
  await expect(page.locator(".objectHead b")).toHaveText("Piercing · Move");
  await page.getByLabel("Align to").selectOption("mark");
  await expect(page.locator(".metrics")).toContainText("Center offset");
  await click("Center horizontally");
  await expect(page.locator(".metrics")).toContainText("X 0");
  // Chromium cannot resize a native fullscreen window. Exit before rotating,
  // then re-enter fullscreen so the landscape assertion covers the same UI.
  await click("Exit full screen");
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement === null))
    .toBe(true);
  await page.setViewportSize({ width: 844, height: 390 });
  await click("Full screen");
  await expect
    .poll(async () => (await art.boundingBox())!.height)
    .toBeGreaterThan(305);
  await click("Done");
  await expect(notice).toHaveCount(0);
});

test("precision controls move linked layers together, allow overlaps and remember grid preferences", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Front");
  await click("Fine script");
  await page.getByLabel("Field", { exact: true }).selectOption("mark");
  await click("Object mode");
  await click("Move");
  await click("Precision tools");
  await click("Link");
  await page.getByLabel("Link Piercing").check();
  await click("Adjust");
  await page.getByLabel("Nudge step").selectOption("0.1");
  await click("Nudge right");
  const part = (id: string) =>
    page.locator(".art [data-id=" + id + "]").first();
  await expect(part("mark")).toHaveAttribute("transform", /matrix/);
  expect(await part("line").getAttribute("transform")).toBe(
    await part("mark").getAttribute("transform"),
  );
  await click("Undo");
  await expect(part("line")).not.toHaveAttribute("transform", /matrix/);
  await expect(part("mark")).not.toHaveAttribute("transform", /matrix/);
  const exact = async (label: string, val: string) => {
    const input = page.getByLabel(label, { exact: true });
    await input.fill(val);
    await input.press("Enter");
  };
  await exact("Scale %", "125.5");
  await exact("Rotation °", "-3.5");
  await expect(page.getByLabel("Scale %")).toHaveValue("125.5");
  await expect(page.getByLabel("Rotation °")).toHaveValue("-3.5");
  await expect(part("line")).not.toHaveAttribute("transform", /matrix/);
  await click("Grid");
  await page.getByLabel("Grid divisions").selectOption("40");
  await page.getByLabel("Show grid").uncheck();
  await expect(page.locator('.guides [fill="url(#moveGrid)"]')).toHaveCount(0);
  await click("Overlaps");
  const allow = page.getByLabel("Allow overlap with Piercing");
  await expect(page.locator(".contactNotice")).toContainText("Piercing");
  await allow.check();
  await expect(
    page.locator(".contactNotice").filter({ hasText: "Piercing" }),
  ).toHaveCount(0);
  await click("Done");
  await page.reload();
  await click("Object mode");
  await click("Move");
  await click("Precision tools");
  await click("Grid");
  await expect(page.getByLabel("Grid divisions")).toHaveValue("40");
  await expect(page.getByLabel("Show grid")).not.toBeChecked();
  await click("Overlaps");
  await expect(allow).toBeChecked();
  await allow.uncheck();
  await expect(page.locator(".contactNotice")).toContainText("Piercing");
});

test("Menu and Modes switch on the first tap without displacing the canvas", async ({
  page,
}, info) => {
  await page.goto("/");
  const press = async (name: string) => {
    const button = page
      .locator("header")
      .getByRole("button", { name, exact: true });
    if (info.project.name === "phone") await button.tap();
    else await button.click();
  };
  const tray = page.getByRole("dialog");
  for (const [width, height] of [
    [440, 792],
    [320, 640],
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    const before = await page.locator(".stage").first().boundingBox();
    for (const name of ["Menu", "Modes", "Menu"]) {
      await press(name);
      await expect(tray).toHaveAccessibleName(name);
      await expect(
        page.locator('header [aria-expanded="true"]'),
      ).toHaveAccessibleName(name);
      expect(
        await tray.evaluate(
          (n) =>
            n.getBoundingClientRect().height <= 70 &&
            n.scrollWidth <= n.clientWidth &&
            n.getBoundingClientRect().right <= innerWidth &&
            Array.from(n.querySelectorAll("button")).every(
              (b) => b.offsetWidth >= 44 && b.offsetHeight >= 44,
            ),
        ),
      ).toBe(true);
    }
    await press("Menu");
    await expect(tray).toHaveCount(0);
    expect(await page.locator(".stage").first().boundingBox()).toEqual(before);
  }
  await press("Menu");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByText("Layout and interaction").click();
  await page.getByLabel("Bottom header on phones").check();
  await page.keyboard.press("Escape");
  await press("Modes");
  await press("Menu");
  await expect(tray).toHaveAccessibleName("Menu");
  expect((await tray.boundingBox())!.y).toBeGreaterThan(650);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Menu", exact: true }),
  ).toBeFocused();
});

test("layer controls preserve artwork order, use a real reference and return home", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = async (name: string) => button(name).click();
  await click("Front");
  await page.getByLabel("Field", { exact: true }).selectOption("mark");
  await click("Layers");
  const names = page.locator(".layerRow button:first-child");
  await expect(names.first()).toHaveText("Wordmark");
  await click("Lower Wordmark");
  await expect(names.first()).toHaveText("Piercing");
  await expect(
    page.locator(".art [data-id=mark] + [data-id=line]"),
  ).toHaveCount(1);
  await click("Lock Piercing");
  await expect(button("Raise Wordmark")).toBeDisabled();
  await click("Unlock Piercing");
  await click("Hide Piercing");
  await expect(button("Align to Piercing")).toBeDisabled();
  await click("Show Piercing");
  await click("Align to Piercing");
  await expect(page.getByLabel("Align to")).toHaveValue("line");
  await page.getByTitle("Align left edges").click();
  const mark = page.locator(".art [data-id=mark]").first();
  // Compare geometric SVG edges. Protocol boundingBox includes stroke padding.
  const left = (id: string) =>
    page
      .locator(".art [data-id=" + id + "]")
      .first()
      .evaluate((el) => {
        const g = el as SVGGraphicsElement;
        const box = g.getBBox();
        return new DOMPoint(box.x, box.y).matrixTransform(g.getScreenCTM()!).x;
      });
  await expect
    .poll(async () => Math.abs((await left("line")) - (await left("mark"))))
    .toBeLessThan(1);
  await click("Home");
  await expect(page.locator(".objectPanel")).toHaveCount(0);
  await expect(mark).toHaveAttribute("transform", /matrix/);
  await click("Full screen");
  await click("Workspace home");
  await expect(page.locator(".tray")).toHaveCount(0);
  await page.reload();
  await expect(
    page.locator(".art [data-id=mark] + [data-id=line]"),
  ).toHaveCount(1);
});
