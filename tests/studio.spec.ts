import { test, expect } from "@playwright/test";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(4500);
  page.on("pageerror", (e) => console.error(e.message.slice(0, 200)));
});
test("swap, combo, undo, save and compare", async ({ page }, info) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(page.getByLabel("Field", { exact: true })).toHaveValue("name");
  await expect(button("font")).toBeDisabled();
  await expect(page.locator("input[type=color]")).toHaveCount(0);
  await expect(
    page.locator('.art [data-id=name] [fill="#a59d00"]'),
  ).toHaveCount(12);
  await page.screenshot({
    path: resolve("test-results/quick-" + info.project.name + ".png"),
    fullPage: true,
  });
  const other = page.locator(".art [data-id=contacts]");
  const before = await other.innerHTML();
  await button("Terracotta Ink").click();
  expect(await other.innerHTML()).toBe(before);
  await expect(
    page.locator('.art [data-id=name] [fill="#744B43"]'),
  ).toHaveCount(12);
  await button("Build a Combo").click();
  await button("Apply pair").click();
  await expect(page.locator(".art [data-id=back] rect")).toHaveAttribute(
    "fill",
    "#1A3628",
  );
  await expect(
    page.locator('.art [data-id=name] [fill="#E6DEC3"]'),
  ).toHaveCount(12);
  await page.screenshot({
    path: resolve("test-results/combo-" + info.project.name + ".png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await button("Undo").click();
  await button("Redo").click();
  await button("Save").click();
  await page.getByLabel("Version name").fill("Forest");
  await page.getByRole("button", { name: "To library", exact: true }).click();
  await button("Compare (1)").click();
  await expect(button("Forest")).toBeVisible();
});
test("letterhead stays staged until confirmation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByText("Setup").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("public/samples/letterhead.svg");
  await expect(page.getByText(/Suggested type · Letterhead/)).toBeVisible();
  await expect(page.locator("h1")).toHaveText("Studio card");
  await page.getByText("Confirm Letterhead & fields").click();
  await page
    .getByLabel("Field", { exact: true })
    .selectOption({ label: "Northline Studio" });
  await page.getByText("font", { exact: true }).click();
  await page.getByText("Arial", { exact: true }).click();
  await expect(page.locator(".art text").first()).toHaveAttribute(
    "font-family",
    "Arial",
  );
});
test("file mode, project round trip, PNG pixels and PDF conversion", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url());
  });
  await page.goto(
    pathToFileURL(resolve("dist-offline/swatch-studio.html")).href,
  );
  await page.getByText("Build a Combo").click();
  await page.getByText("Apply pair").click();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByText("Export").click();
  async function save(name: string) {
    const wait = page.waitForEvent("download");
    await page.getByText(name).click();
    return (await (await wait).path())!;
  }
  const png = readFileSync(await save("Back PNG")).toString("base64");
  const pixels = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const before = ctx.getImageData(0, 0, img.width, img.height).data;
    const svg = document
      .querySelector(".art svg")!
      .cloneNode(true) as SVGSVGElement;
    svg.setAttribute("width", String(img.width));
    svg.setAttribute("height", String(img.height));
    img.src = "data:image/svg+xml," + encodeURIComponent(svg.outerHTML);
    await img.decode();
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0);
    const after = ctx.getImageData(0, 0, img.width, img.height).data;
    return [
      img.width,
      img.height,
      before.every((x, i) => x === after[i]),
      ...before.slice(0, 3),
    ];
  }, png);
  expect(pixels).toEqual([1050, 600, true, 26, 54, 40]);
  const project = await save("Project JSON");
  await page.getByTitle("Close").click();
  await page.getByTitle("Reset").click();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByText("Setup").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "project.json",
      mimeType: "application/json",
      buffer: readFileSync(project),
    });
  await expect(page.locator("input[aria-label=Title]")).toHaveValue(
    "Studio card",
  );
  await page.getByText("Confirm Business card & fields").click();
  await expect(page.locator(".art [data-id=back] rect")).toHaveAttribute(
    "fill",
    "#1A3628",
  );
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByText("Setup").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("tests/shapes.pdf");
  await expect(page.getByLabel("Title")).toHaveValue("shapes.pdf");
  expect(requests).toEqual([]);
});
test("raster upload preserves color-only fields and adjusts masks", async ({
  page,
}) => {
  await page.goto("/");
  const buffer = await page.locator(".art svg").screenshot();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByText("Setup").click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name: "proof.png", mimeType: "image/png", buffer });
  await expect(page.locator(".mask").first()).toBeVisible();
  await page.getByRole("button", { name: /Confirm .*fields/ }).click();
  await expect(page.locator("h1")).toHaveText("proof.png");
  await expect(page.getByText("font", { exact: true })).toBeDisabled();
  await page
    .getByRole("button", { name: "Terracotta Ink", exact: true })
    .click();
  await expect(page.locator(".art image[filter]")).toHaveCount(1);
});
test("portrait trim, tap a field and restore original", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Front", { exact: true }).click();
  const bounds = await page.locator(".art svg").boundingBox();
  expect(bounds!.width / bounds!.height).toBeCloseTo(144 / 252, 2);
  await page.getByText("Build a Combo").click();
  await page.locator(".art [data-id=front] path").dispatchEvent("click");
  await expect(page.getByLabel("Field", { exact: true })).toHaveValue("front");
  await page
    .getByRole("button", { name: "Terracotta Ink", exact: true })
    .click();
  await page.getByTitle("Reset").click();
  await expect(page.locator(".art [data-id=front] path")).toHaveAttribute(
    "fill",
    "#3d4c00",
  );
});
test("outline, independent working drafts, comparison and restore", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const field = page.getByLabel("Field", { exact: true });
  await field.selectOption({ label: "Name outline" });
  await button("Terracotta Ink").click();
  const outline = page.locator(".art [data-id=name] [stroke]").first();
  await expect(outline).toHaveAttribute("stroke", "#744B43");
  await expect(
    page.locator('.art [data-id=name] [fill="#a59d00"]'),
  ).toHaveCount(12);
  await button("Try a copy").click();
  await button("Deep Navy").click();
  await page.reload();
  await expect(outline).toHaveAttribute("stroke", "#111A2C");
  await button("Compare").click();
  await expect(
    page.locator(".current [data-id=name] [stroke]").first(),
  ).toHaveAttribute("stroke", "#111A2C");
  await expect(
    button("Draft A").locator("[data-id=name] [stroke]").first(),
  ).toHaveAttribute("stroke", "#744B43");
  await button("Draft A").click();
  await button("Build a Combo").click();
  await button("Save").click();
  await page.getByLabel("Version name").fill("Ink");
  await page.getByRole("button", { name: "To library", exact: true }).click();
  await button("Apply pair").click();
  await button("Restore defaults").click();
  await expect(outline).toHaveAttribute("stroke", "#3d4c00");
  await expect(page.locator(".art [data-id=back] rect")).toHaveAttribute(
    "fill",
    "#ffffff",
  );
  await button("Undo").click();
  await expect(outline).toHaveAttribute("stroke", "#744B43");
  await button("Compare (1)").click();
  await expect(button("Ink")).toBeVisible();
  await expect(button("Draft B")).toBeVisible();
  await page.getByRole("dialog").getByText("Front", { exact: true }).click();
  await expect(page.locator(".compare [data-id=mark]")).toHaveCount(3);
  await page.screenshot({
    path: resolve(
      "test-results/compare-" + page.viewportSize()?.width + ".png",
    ),
  });
});
test("Lofty style swaps both lettering layers independently of artwork", async ({
  page,
}, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Front");
  const art = (id: string) => page.locator('.art [data-id="' + id + '"]');
  const ring = await art("ring").innerHTML();
  await click("Try a copy");
  await click("Fine script");
  await expect(art("line").locator("path")).toHaveCount(1);
  expect(await art("ring").innerHTML()).toBe(ring);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Fine script" }),
  ).toHaveAttribute("aria-pressed", "true");
  await click("Compare");
  await expect(page.locator(".compare button [data-id=line] path")).toHaveCount(
    8,
  );
  await page.screenshot({
    path: "test-results/marks-" + info.project.name + ".png",
  });
  await page.getByTitle("Close").click();
  await page.getByLabel("Field", { exact: true }).selectOption("mark");
  await click("Terracotta Ink");
  await expect(art("mark").locator("path")).toHaveAttribute("fill", "#744B43");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await click("Export");
  const download = page.waitForEvent("download");
  await click("Front PNG");
  await (
    await download
  ).saveAs("test-results/fine-" + info.project.name + ".png");
  await page.getByTitle("Close").click();
  await click("Signature");
  await expect(art("line").locator("path")).toHaveCount(8);
  await page.getByTitle("Undo").click();
  await expect(art("line").locator("path")).toHaveCount(1);
  await click("Restore defaults");
  await expect(art("line").locator("path")).toHaveCount(8);
});
test("pinch, pan and full screen preserve card and export", async ({
  page,
}, info) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const artwork = page.locator(".art svg");
  const before = await artwork.innerHTML();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 5,
  });
  const bounds = await page.locator(".viewport").boundingBox();
  const x = bounds!.x + bounds!.width / 2,
    y = bounds!.y + bounds!.height / 2;
  async function touch(
    type: "touchStart" | "touchMove" | "touchEnd",
    ...positions: number[]
  ) {
    await cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: positions.map((delta, id) => ({ x: x + delta, y, id })),
    });
  }
  await touch("touchStart", -30, 30);
  await touch("touchMove", -60, 60);
  await touch("touchEnd");
  await expect(page.locator("output")).toHaveText("200%");
  const left = (await artwork.boundingBox())!.x;
  await touch("touchStart", 0);
  await touch("touchMove", 65);
  await touch("touchEnd");
  expect((await artwork.boundingBox())!.x).toBeGreaterThan(left + 40);
  await touch("touchStart", -60, 60);
  await touch("touchMove", -30, 30);
  await touch("touchEnd");
  await expect(page.locator("output")).toHaveText("100%");
  await button("Full screen").click();
  await expect(button("Exit full screen")).toBeVisible();
  await expect
    .poll(async () => (await page.locator(".stage").boundingBox())!.height)
    .toBeGreaterThan(page.viewportSize()!.height * 0.95);
  await button("Zoom in").click();
  await expect(page.locator("output")).toHaveText("150%");
  await page.screenshot({
    path: "test-results/zoom-" + info.project.name + ".png",
  });
  await button("Fit").click();
  await expect(page.locator("output")).toHaveText("100%");
  await button("Front").click();
  await button("Fine script").click();
  await expect(button("Fine script")).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({
    path: "test-results/controls-" + info.project.name + ".png",
  });
  await button("Back").click();
  await button("Exit full screen").click();
  await button("Zoom in").click();
  expect(await artwork.innerHTML()).toBe(before);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await button("Export").click();
  const pending = page.waitForEvent("download");
  await button("Back PNG").click();
  const data = readFileSync((await (await pending).path())!);
  expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([1050, 600]);
});
test("fullscreen tray, history, CSV, theme and saved gallery across projects", async ({
  page,
}, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  async function menu(s: string) {
    await click("Menu");
    await click(s);
  }
  await click("Full screen");
  await page
    .locator(".tray")
    .getByRole("button", { name: "Terracotta Ink", exact: true })
    .click();
  await expect(page.locator(".tray > .row code")).toHaveText("#744B43");
  await page.screenshot({
    path: "test-results/tray-" + info.project.name + ".png",
  });
  await click("Exit full screen");
  await menu("History");
  await expect(page.locator(".logEntry code").first()).toHaveText(
    /^#[0-9A-F]{8}$/,
  );
  await click("Close");
  await menu("Import colors");
  await page.getByLabel("CSV file").setInputFiles({
    name: "batch.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Color Name,Hex Code\nLake,#14335A\nMist,DEDFF4"),
  });
  await click("Import CSV");
  await expect(page.getByRole("dialog").getByRole("status")).toContainText(
    "2 colors",
  );
  await click("Close");
  await menu("Settings");
  await page.getByRole("dialog").getByRole("button", { name: "Lake" }).click();
  await click("Close");
  await expect(page.locator(".stage")).toHaveCSS(
    "background-color",
    "rgb(20, 51, 90)",
  );
  await menu("Saves");
  await click("Save current version");
  await page.getByLabel("Version name").fill("Lake proof");
  await page.getByRole("button", { name: "To library", exact: true }).click();
  await menu("Templates");
  await expect(page.locator(".tiles button")).toHaveCount(8);
  await page.locator(".tiles button").filter({ hasText: "CEDAR" }).click();
  await page.reload();
  await expect(page.locator("h1")).toHaveText("CEDAR");
  await menu("Gallery");
  await page.screenshot({
    path: "test-results/gallery-" + info.project.name + ".png",
  });
  await page.locator(".tiles button").filter({ hasText: "Lake proof" }).click();
  await expect(page.locator("h1")).toHaveText("Studio card");
  await expect(page.locator(".choice code")).toHaveText("#744B43");
});
test("finish and remix previews are reversible and portable", async ({
  page,
}, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const bg = page.locator(".art [data-id=back] rect");
  await click("Texture Explorer");
  await expect(page.locator(".explore button")).toHaveCount(4);
  await expect(bg).toHaveAttribute("fill", "#ffffff");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Paper", exact: true })
    .click();
  await page.reload();
  await expect(page.locator(".art [data-material=Paper]")).toHaveCount(2);
  await click("Remix");
  await page.screenshot({
    path: "test-results/remix-" + info.project.name + ".png",
  });
  await click("Forest Green / Warm Cream");
  await expect(bg).toHaveAttribute("fill", "#1A3628");
  await click("Texture Explorer");
  await page.screenshot({
    path: "test-results/texture-" + info.project.name + ".png",
  });
  await click("Oak wood");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await click("Export");
  const wait = page.waitForEvent("download");
  await click("Back PNG");
  await (await wait).saveAs("test-results/oak-" + info.project.name + ".png");
  await page.getByTitle("Close").click();
  await page.getByTitle("Undo").click();
  await expect(page.locator(".art [data-material=Paper]")).toHaveCount(2);
  await click("Restore defaults");
  await expect(bg).toHaveAttribute("fill", "#ffffff");
});
test("badge edges and center are independent", async ({ page }, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Front");
  const select = page.getByLabel("Field", { exact: true });
  await select.selectOption("ring:stroke");
  await click("Terracotta Ink");
  await click("Inner border");
  await click("Deep Navy");
  await click("Center");
  await click("Pale Blush");
  await click("Fine script");
  await page.reload();
  await expect(page.locator(".art [data-id=ring] [stroke]")).toHaveAttribute(
    "stroke",
    "#744B43",
  );
  await expect(
    page.locator('.art [data-id=ring] [fill="#a59d00"]'),
  ).toHaveCount(1);
  await expect(page.locator(".art [data-badge=inner]")).toHaveAttribute(
    "stroke",
    "#111A2C",
  );
  await expect(page.locator(".art [data-badge=center]")).toHaveAttribute(
    "fill",
    "#F0E9E8",
  );
  await click("Full screen");
  await page.getByLabel("Tray property").selectOption("inner");
  await page.screenshot({
    path: "test-results/badge-" + info.project.name + ".png",
  });
  await click("None");
  await expect(page.locator(".art [data-badge=inner]")).toHaveCount(0);
  await click("Exit full screen");
  await click("Restore defaults");
  await expect(page.locator(".art [data-badge=center]")).toHaveAttribute(
    "fill",
    "#ffffff",
  );
});
import { PDFDocument } from "pdf-lib";
test("trim, type correction, undo, My Uploads and two-sided PDF", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await click("Export");
  const wait = page.waitForEvent("download");
  await click("All pages PDF");
  const doc = await PDFDocument.load(readFileSync(await (await wait).path()));
  expect(doc.getPages().map((p) => p.getSize())).toEqual([
    { width: 144, height: 252 },
    { width: 252, height: 144 },
  ]);
  const fixture = await PDFDocument.create();
  const front = fixture.addPage([210, 318]);
  front.setTrimBox(33, 33, 144, 252);
  front.drawRectangle({ x: 60, y: 65, width: 50, height: 50 });
  await click("Close");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await click("Setup");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "trim.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await fixture.save()),
    });
  await expect(page.getByText(/Suggested type · Business card/)).toBeVisible();
  const type = page.getByLabel("Design type");
  await type.selectOption("Flyer");
  await click("Undo type change");
  await click("Confirm Business card & fields");
  await expect(page.locator("h1")).toHaveText("trim.pdf");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await click("Setup");
  await type.selectOption("Flyer");
  await click("Confirm Flyer & fields");
  await click("Undo");
  await expect(
    page.getByRole("button", { name: "Front", exact: true }),
  ).toBeVisible();
  await click("Menu");
  await click("My Uploads");
  await expect(
    page.getByRole("button", { name: /trim.pdf · Business card/ }),
  ).toBeVisible();
});
test("swipe and shuffle, floral tools and isolated object transform", async ({
  page,
}, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const field = page.getByLabel("Field", { exact: true });
  const art = page.locator(".art svg");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 5,
  });
  const b = (await art.boundingBox())!;
  for (const [type, dx] of [
    ["touchStart", 50],
    ["touchMove", -50],
    ["touchEnd", 0],
  ] as const)
    await cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: dx
        ? [{ x: b.x + b.width / 2 + dx, y: b.y + b.height / 2 }]
        : [],
    });
  await expect(page.locator(".choice code")).not.toHaveText("#A59D00");
  await click("Build a Combo");
  const original = await art.innerHTML();
  await click("Shuffle");
  expect(await art.innerHTML()).toEqual(original);
  await field.selectOption("flowers");
  await click("0.35");
  await expect(art.locator("[data-id=flowers] path").first()).toHaveAttribute(
    "stroke-width",
    "0.35",
  );
  await expect(page.getByText(/Font changes require live text/)).toHaveCount(0);
  const glyph = art.locator("[data-id=name] path").first();
  await glyph.dispatchEvent("click");
  await art.locator("[data-id=name] path").first().dispatchEvent("click");
  await click("Move");
  const guides = page.locator(".guides");
  await guides.scrollIntoViewIfNeeded();
  const r = (await guides.boundingBox())!;
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y - 10, { steps: 4 });
  await page.mouse.up();
  await expect(art.locator("[data-id=name]")).toHaveAttribute(
    "transform",
    /matrix/,
  );
  await expect(art.locator("[data-id=contacts]")).not.toHaveAttribute(
    "transform",
    /matrix/,
  );
  await page.getByLabel("Rotation wheel").press("ArrowRight");
  await page.screenshot({
    path: "test-results/object-" + info.project.name + ".png",
  });
  await click("Done");
  await click("Undo");
  await click("Undo");
  await expect(art.locator("[data-id=name]")).not.toHaveAttribute(
    "transform",
    /matrix/,
  );
});
test("touching vector objects report changed contrast and catalog pages get fields", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await click("Setup");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "sides.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="50" height="100" fill="#aaaaaa"/><rect x="50" width="50" height="100" fill="#111a2c"/></svg>',
      ),
    });
  await click("Confirm Social post & fields");
  await click("Deep Navy");
  await expect(page.getByText(/Low contrast · .*touches/)).toBeVisible();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await click("Setup");
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 3; i++)
    pdf
      .addPage([300, 400])
      .drawRectangle({ x: 5, y: 7, width: 50, height: 25 });
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "catalog.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdf.save()),
    });
  await click("Confirm Catalog & fields");
  await click("Page 3");
  await expect(page.locator(".art [data-id]").first()).toBeVisible();
});
test("save, live theme preview and exact ink reuse", async ({ page }, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await expect(page.locator("header button")).toHaveCount(2);
  await click("Terracotta Ink");
  await click("Front");
  await page.getByLabel("Field", { exact: true }).selectOption("mark");
  const ink = page
    .locator("aside .otherSide button")
    .filter({ hasText: "#744B43" });
  await ink.click();
  await expect(
    page.locator(".art [data-id=mark] [fill='#744B43']").first(),
  ).toBeVisible();
  await expect(ink).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({
    path: "test-results/inks-" + info.project.name + ".png",
    fullPage: true,
  });
  await click("Save");
  await expect(page.getByLabel("Version name")).toHaveValue(/^Studio card · /);
  await page.screenshot({
    path: "test-results/save-" + info.project.name + ".png",
  });
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "To device", exact: true }).click();
  const project = JSON.parse(readFileSync(await (await wait).path(), "utf8"));
  expect(project.values.mark.fill).toBe("#744B43");
  expect(project.values.name.fill).toBe("#744B43");
  await click("Menu");
  await click("Settings");
  await click("Highlight");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Deep Navy", exact: true })
    .click();
  await expect(page.locator(".colors .chosen").first()).toHaveCSS(
    "outline-color",
    "rgb(17, 26, 44)",
  );
  await click("Canvas");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Warm Sand", exact: true })
    .click();
  await expect(page.locator(".stage")).toHaveCSS(
    "background-color",
    "rgb(225, 215, 198)",
  );
  await page.screenshot({
    path: "test-results/settings-" + info.project.name + ".png",
  });
  await click("Close");
  await page.reload();
  await expect(page.locator(".colors .chosen").first()).toHaveCSS(
    "outline-color",
    "rgb(17, 26, 44)",
  );
});
test("align vertically and match another object's width", async ({
  page,
}, info) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Object controls");
  await click("Move");
  await click("Center vertically");
  // Align the SVG geometry, excluding extra painted outline width.
  const rect = (id: string) =>
    page.locator(".art " + id).evaluate((node) => {
      const { width, height, x, y } = node.getBoundingClientRect();
      return { width, height, x, y };
    });
  const a = await rect("svg"),
    n = await rect("[data-id=name]");
  expect(Math.abs(a.y + a.height / 2 - n.y - n.height / 2)).toBeLessThan(1);
  await click("Object menu");
  await click("Scale");
  await page.getByLabel("Align to").selectOption("contacts");
  await click("Match width");
  expect(
    Math.abs(
      (await rect("[data-id=name]")).width -
        (await rect("[data-id=contacts]")).width,
    ),
  ).toBeLessThan(1);
  await page.screenshot({
    path: "test-results/scale-" + info.project.name + ".png",
  });
});
