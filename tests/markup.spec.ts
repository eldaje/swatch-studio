import { openMode } from "./navigation";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("editable markup, share, legend, clean PNG and library copies", async ({
  page,
}, info) => {
  page.setDefaultTimeout(5000);
  await page.goto("/");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: (s: string) => sessionStorage.setItem("notes", s) },
    });
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: ({ files }: { files: File[] }) =>
        sessionStorage.setItem("shared", files[0].type),
    });
  });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const download = async (name: string) => {
    const pending = page.waitForEvent("download");
    if (name === "To device") await click(name);
    else await page.getByText(name, { exact: true }).click();
    return readFileSync(await (await pending).path());
  };
  async function original() {
    await click("Menu");
    await click("Export");
    const data = await download("Back PNG");
    await expect(page.locator(".fileStatus")).toContainText("Download started");
    await page.keyboard.press("Escape");
    return data;
  }
  const before = await original();
  await openMode(page, "Markup");
  const canvas = page.getByLabel("Annotation canvas");
  const marks = canvas.locator("[data-mark]");
  const tap = async (x: number, y: number) => {
    const b = (await canvas.boundingBox())!;
    const position = { x: x * b.width, y: y * b.height };
    if (info.project.name === "phone") await canvas.tap({ position });
    else await canvas.click({ position });
  };
  await tap(0.13, 0.22);
  await page.getByLabel("Note", { exact: true }).fill("Check spacing <1 mm");
  await page.getByLabel("Link field").selectOption("name");
  await click("Done");
  await tap(0.66, 0.78);
  await page.getByLabel("Note", { exact: true }).fill("Align edge");
  await click("Done");
  await click("Copy notes");
  expect(await page.evaluate(() => sessionStorage.getItem("notes"))).toBe(
    "#1 Check spacing <1 mm\n#2 Align edge",
  );
  await click("Text");
  await tap(0.32, 0.43);
  await page.getByLabel("Note", { exact: true }).fill("Section A");
  await click("Done");
  for (const [i, name] of ["Draw", "Circle", "Arrow", "Highlight"].entries()) {
    await click(name);
    const b = (await canvas.boundingBox())!;
    await page.mouse.move(
      b.x + b.width * (0.1 + i * 0.2),
      b.y + b.height * 0.54,
    );
    await page.mouse.down();
    await page.mouse.move(
      b.x + b.width * (0.22 + i * 0.2),
      b.y + b.height * 0.68,
      { steps: 6 },
    );
    await page.mouse.up();
  }
  await expect(marks).toHaveCount(7);
  await click("Erase");
  await tap(0.13, 0.22);
  await expect(marks).toHaveCount(6);
  await page.getByTitle("Undo markup").click();
  await page.getByTitle("Redo markup").click();
  await expect(marks).toHaveCount(6);
  await page.getByTitle("Undo markup").click();
  await page.getByTitle("Clear page").click({ delay: 680 });
  await expect(marks).toHaveCount(0);
  await page.getByTitle("Undo markup").click();
  await click("Pin");
  await page.screenshot({
    path: "test-results/markup-" + info.project.name + ".png",
  });
  await page.getByTitle("Zoom markup").click();
  await click("Pan");
  await page.getByTitle("Zoom markup").click();
  await page.getByTitle("Zoom markup").click();
  await click("Save to library");
  await expect(page.getByText(/Saved to library ·/)).toBeVisible();
  await click("Export image");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByAltText("Annotated preview"))
    .toBeVisible({ timeout: 10000 })
    .catch(async (err) => {
      console.log((await dialog.innerText()).slice(-400));
      throw err;
    });
  await dialog.locator("button").filter({ hasText: "Share / Photos" }).click();
  expect(await page.evaluate(() => sessionStorage.getItem("shared"))).toBe(
    "image/png",
  );
  const legend = await download("Download PNG");
  expect(legend.readUInt32BE(20)).toBeGreaterThan(before.readUInt32BE(20));
  await page.getByLabel("Numbered notes legend").uncheck();
  const flat = await download("Download PNG");
  expect(flat.readUInt32BE(20)).toBe(before.readUInt32BE(20));
  expect(flat.equals(before)).toBe(false);
  await page.keyboard.press("Escape");
  await click("Hide markup");
  await expect(page.locator(".art [data-mark]")).toHaveCount(0);
  await click("Show markup");
  await expect(page.locator(".art [data-mark]")).toHaveCount(7);
  expect((await original()).equals(before)).toBe(true);
  await click("Save");
  const data = await download("To device");
  expect(JSON.parse(data.toString()).markup.items[0]).toMatchObject({
    field: "name",
    number: 1,
    page: 1,
  });
  await openMode(page, "Markup");
  await page.getByTitle("Clear page").click({ delay: 680 });
  await page.keyboard.press("Escape");
  await page.reload();
  await click("Menu");
  await click("Library");
  await page.getByText(/· Markup ·/).click();
  await click("Open");
  await expect(page.locator(".art [data-mark]")).toHaveCount(7);
  await click("Field repair");
  await page.getByLabel("Selection canvas").click({ position: { x: 9, y: 9 } });
  await click("Save to library");
  await expect(page.getByLabel("Field", { exact: true })).toHaveValue(
    "repair1",
  );
  await page.reload();
  await click("Menu");
  await click("Library");
  await page.getByText(/· Repair ·/).click();
  await click("Open");
  await expect(page.getByLabel("Field", { exact: true })).toHaveValue(
    "repair1",
  );
  await expect(page.locator(".art [data-mark]")).toHaveCount(7);
});

test("move a linked annotation and undo it without changing the artwork", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await openMode(page, "Markup");
  const canvas = page.getByLabel("Annotation canvas");
  await canvas.click();
  await page.getByLabel("Note", { exact: true }).fill("Preserve me");
  await page.getByLabel("Link field").selectOption("name");
  await click("Done");
  await click("Move");
  const pin = canvas.locator("g[data-mark] circle").first();
  const original = await pin.getAttribute("cx");
  const box = (await pin.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 38, y - 15, { steps: 6 });
  await page.mouse.up();
  await expect(pin).not.toHaveAttribute("cx", original!);
  await expect(page.getByLabel("Note", { exact: true })).toHaveValue(
    "Preserve me",
  );
  await expect(page.getByLabel("Link field")).toHaveValue("name");
  await click("Undo markup");
  await expect(pin).toHaveAttribute("cx", original!);
  await click("Redo markup");
  await expect(pin).not.toHaveAttribute("cx", original!);
  await expect(canvas.locator("g[data-mark]")).toHaveCount(1);
});

test("select a tiny mark, cancel or finish a drag from blank space, recover a removal", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await openMode(page, "Markup");
  const canvas = page.getByLabel("Annotation canvas");
  await canvas.click();
  await page.getByLabel("Note", { exact: true }).fill("Tiny");
  await click("Done");
  await click("Move");
  await page.getByLabel("Select annotation").selectOption({ index: 1 });
  const pin = canvas.locator("g[data-mark] circle").first();
  const orig = await pin.getAttribute("cx");
  const b = (await canvas.boundingBox())!;
  const drag = async () => {
    await page.mouse.move(b.x + b.width * 0.15, b.y + b.height * 0.2);
    await page.mouse.down();
    await page.mouse.move(
      b.x + b.width * 0.15 + 25,
      b.y + b.height * 0.2 + 10,
      { steps: 4 },
    );
  };
  await drag();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(pin).toHaveAttribute("cx", orig!);
  await drag();
  await page.mouse.up();
  await expect(pin).not.toHaveAttribute("cx", orig!);
  await page.getByTitle("Clear page").click();
  await expect(pin).toBeVisible();
  await page.getByTitle("Remove selected annotation").click({ delay: 680 });
  await expect(pin).toHaveCount(0);
  await page.getByTitle("Undo markup").click();
  await expect(pin).toBeVisible();
});
