import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

// Exercise a second, differently sized layout in CI. The owner's original can
// be checked locally without publishing the screenshot or its contact details.
test("layout intake separates repeated ink, reverse type and an outlined control", async ({
  page,
}, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 360;
    canvas.height = 780;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#f7f5f0";
    c.fillRect(0, 0, 360, 780);
    c.fillStyle = "#142424";
    c.fillRect(0, 0, 360, 46);
    c.font = "16px sans-serif";
    c.fillText("Welcome", 22, 184);
    for (const [x, y, w] of [
      [246, 62, 94],
      [22, 315, 316],
      [22, 381, 316],
    ]) {
      c.beginPath();
      c.roundRect(x, y, w, 48, 24);
      c.lineWidth = 2;
      c.strokeStyle = "#142424";
      c.fillStyle = "#142424";
      if (y === 381) c.stroke();
      else {
        c.fill();
        c.fillStyle = "#f7f5f0";
      }
      c.fillText("Open", x + w / 2 - 19, y + 29);
    }
    c.beginPath();
    c.roundRect(22, 490, 316, 405, [158, 158, 0, 0]);
    c.fillStyle = "#eaddce";
    c.fill();
    return canvas.toDataURL().split(",")[1];
  });
  await click("Menu");
  await click("Setup");
  const file = page.locator("input[type=file]").first();
  await file.setInputFiles({
    name: "layout.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  const preview = page.getByLabel("Preview detected field");
  await expect(preview).toBeVisible();
  const fields = await preview.locator("option").allTextContents();
  expect(fields).toEqual(
    expect.arrayContaining([
      "Page background",
      "Top banner",
      "Filled button",
      "Filled button 2",
      "Outlined button",
      "Button label",
      "Arched card",
    ]),
  );
  await expect(page.locator(".mask")).toHaveCount(0);
  if (process.env.STUDIO_LAYOUT_PNG) {
    await file.setInputFiles({
      name: "mobile.png",
      mimeType: "image/png",
      buffer: readFileSync(process.env.STUDIO_LAYOUT_PNG),
    });
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
      "mobile.png",
    );
    const hits = await page.locator(".layoutPreview").evaluate((el) => {
      const points = [
        [8, 480],
        [4, 20],
        [635, 37],
        [153, 182],
        [199, 243],
        [580, 185],
        [637, 188],
        [194, 457],
        [295, 546],
        [45, 635],
        [507, 755],
        [100, 884],
        [466, 884],
        [300, 961],
        [150, 1003],
        [396, 1010],
        [230, 1460],
        [390, 1385],
        [385, 1433],
        [478, 1612],
      ];
      const ctx = document.createElement("canvas").getContext("2d")!;
      const paths = [...el.querySelectorAll("path[data-id]")].map((p) => ({
        id: p.getAttribute("data-id"),
        path: new Path2D(p.getAttribute("d")!),
      }));
      const options = document.querySelectorAll<HTMLOptionElement>(
        '[aria-label="Preview detected field"] option',
      );
      return points.map(([x, y]) =>
        paths
          .filter((p) => ctx.isPointInPath(p.path, x + 0.5, y + 0.5, "evenodd"))
          .map((p) => [...options].find((o) => o.value === p.id)?.textContent),
      );
    });
    expect(hits).toEqual(
      [
        "Page background",
        "Top banner",
        "Banner text",
        "Logo",
        "Logo",
        "Filled button",
        "Button label",
        "Headline",
        "Headline",
        "Body copy",
        "Body copy",
        "Filled button 2",
        "Button label 2",
        "Outlined button",
        "Page background",
        "Button label 3",
        "Arched card",
        "Badge",
        "Monogram",
        "Headline 2",
      ].map((v) => [v]),
    );
  }
  await preview.selectOption({ label: "Filled button 2" });
  await page.locator(".layoutPreview").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "test-results/layout-" + info.project.name + ".png",
  });
  await click("Confirm Mobile / web & fields");
  const field = page.getByLabel("Field", { exact: true });
  await expect(field.locator("option:checked")).toHaveText("Filled button 2");
  await field.selectOption({ label: "Outlined button" });
  await click("Terracotta Ink");
  await expect(page.locator(".art pattern")).toHaveCount(1);
  await page.reload();
  await expect(field.locator("option:checked")).toHaveText("Outlined button");
});

test("owner can refine a raster mask and restore its original detection", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 180;
    canvas.height = 180;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#dddddd";
    c.fillRect(0, 0, 180, 180);
    c.fillStyle = "#142424";
    c.fillRect(30, 30, 30, 30);
    c.fillRect(110, 110, 30, 30);
    return canvas.toDataURL().split(",")[1];
  });
  await click("Menu");
  await click("Setup");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "boxes.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
  await expect(page.locator(".mask").first()).toBeVisible();
  await page.getByRole("button", { name: /Confirm .*fields/ }).click();
  const field = page.getByLabel("Field", { exact: true });
  await field.selectOption("mask1");
  const layer = page.locator('.art image[data-id="mask1"]');
  const before = await layer.getAttribute("href");
  await click("Menu");
  await click("Field repair");
  await page.getByLabel("Repair destination").selectOption("current");
  await click("Clear");
  await page
    .getByLabel("Selection canvas")
    .click({ position: { x: 42, y: 42 } });
  await click("Update field");
  await expect(page.locator(".repair")).toHaveCount(0);
  expect(await layer.getAttribute("href")).not.toBe(before);
  await click("Menu");
  await click("Field repair");
  await page.getByText("Field options", { exact: true }).click();
  await click("Restore detection");
  await expect(page.locator(".repair")).toHaveCount(0);
  expect(await layer.getAttribute("href")).toBe(before);
});
