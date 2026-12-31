import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.use({ reducedMotion: "reduce" });

const advance = async (page: import("@playwright/test").Page, ticks: number) => {
  await page.getByRole("button", { name: "Step", exact: true }).evaluate((button, count) => {
    if (!(button instanceof HTMLButtonElement)) throw new Error("Expected the Step button");
    for (let i = 0; i < count; i++) button.click();
  }, ticks);
};

for (const width of [1280, 375]) {
  test(`seed 42: the visible log separates the level-4 incident from the fall to level 3 in both languages (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    // The Japanese selector appears only once the paused simulator has hydrated.
    await page.goto("/simulator?seed=42&lang=ja");
    await page.getByRole("combobox", { name: "言語", exact: true }).selectOption("en");
    await expect(page.getByText("Paused · 0.0 seconds", { exact: true })).toBeVisible();
    await page.getByRole("combobox", { name: "Select a particle to inspect it.", exact: true }).selectOption("6");
    await advance(page, 3991);
    await expect(page.getByText("4 · Inter-organization", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Step", exact: true }).click();
    await expect(page.getByText("3 · Organization", { exact: true })).toBeVisible();
    await expect(page.getByText("Stalled · 66.5 seconds", { exact: true })).toBeVisible();

    const readEntry = async (timestamp: string) => {
      const entry = page.getByRole("listitem").filter({ hasText: timestamp });
      await entry.scrollIntoViewIfNeeded();
      await expect(entry).toBeVisible();
      await expect(entry).toBeInViewport();
      return entry.innerText();
    };
    const english = await readEntry("66.5 seconds ·");
    await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("ja");
    const japanese = await readEntry("66.5 秒 ·");
    expect([english, japanese]).toEqual([
      "66.5 seconds · An agent at level 4 hallucinated during externalization. The corrupted knowledge fell to level 3.",
      "66.5 秒 · レベル4のエージェントが表出化で幻覚を生成しました。破損した知識はレベル3に下がりました。",
    ]);
  });
}

test("same-seed comparison, replay reset, seed sharing and CSV agree", async ({ page }) => {
  await page.goto("/simulator?seed=912");
  await expect(page.getByRole("spinbutton", { name: "Seed", exact: true })).toHaveValue("912");
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "Compare", exact: true }).check();
  await expect(page.locator("canvas")).toHaveCount(2);
  // Machine transfers have their own counter, beside cycles, in both runs.
  await expect(page.locator("span", { hasText: /^Transfers$/ })).toHaveCount(2);
  await advance(page, 600);
  await expect(page.getByText("Paused · 10.0 seconds", { exact: true })).toBeVisible();

  const csvDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const csv = await readFile((await (await csvDownload).path())!, "utf8");
  const rows = csv.trim().split("\n").slice(1).map(row => row.split(","));
  expect(rows.filter(row => row[2] === "A").map(row => row.slice(3))).toEqual(rows.filter(row => row[2] === "B").map(row => row.slice(3)));
  expect(rows.at(-1)?.[3]).toBe("600");

  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByText("Paused · 0.0 seconds", { exact: true })).toBeVisible();
  await advance(page, 600);
  const secondDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  expect(await readFile((await (await secondDownload).path())!, "utf8")).toBe(csv);

  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect(page).toHaveURL(/seed=912/);
  const replayDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON", exact: true }).click();
  const replay = JSON.parse(await readFile((await (await replayDownload).path())!, "utf8"));
  expect(replay).toMatchObject({ schema: "nonaka-spiral-lab/run", version: 1, seed: 912, engineVersion: "4" });
});

test("language, inspector, guided notes, and empty population work on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/simulator");
  await page.getByRole("combobox", { name: "Select a particle to inspect it.", exact: true }).selectOption("0");
  await expect(page.getByText("Healthy", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start workshop", exact: true }).click();
  await page.getByRole("textbox").fill("Watch externalization");
  await advance(page, 120);
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("ja");
  await expect(page.getByRole("heading", { name: "知識スパイラル・ラボ" })).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveValue("Watch externalization");
  await expect(page.getByText("停止中 · 2.0 秒", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "次へ", exact: true }).click();
  await expect(page.getByRole("heading", { name: "2. 観察して詳しく調べる" })).toBeVisible();
  await page.getByRole("button", { name: "戻る", exact: true }).click();
  await expect(page.getByRole("textbox")).toHaveValue("Watch externalization");
  await page.getByRole("combobox", { name: "言語", exact: true }).selectOption("en");
  await page.getByRole("slider", { name: /^Humans/ }).fill("0");
  await page.getByRole("slider", { name: /^Agents/ }).fill("0");
  await expect(page.getByText("No particles in this run.", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("replay imports restore seed and invalid imports preserve the current run", async ({ page }) => {
  await page.goto("/simulator?seed=71");
  const fileDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON", exact: true }).click();
  const content = await readFile((await (await fileDownload).path())!);
  await page.getByRole("spinbutton", { name: "Seed", exact: true }).fill("99");
  await page.getByRole("button", { name: "Apply seed", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "replay.json", mimeType: "application/json", buffer: content });
  await expect(page.getByRole("spinbutton", { name: "Seed", exact: true })).toHaveValue("71");
  await advance(page, 120);
  await page.locator('input[type="file"]').setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.getByRole("alert").filter({ hasText: "Could not import: this is not a Spiral Lab replay or configuration file." })).toBeVisible();
  await expect(page.getByText("Paused · 2.0 seconds", { exact: true })).toBeVisible();
  // A replay from another engine version says which version saved it and which one is running.
  const stale = JSON.stringify({ ...JSON.parse(content.toString("utf8")), engineVersion: "2" });
  await page.locator('input[type="file"]').setInputFiles({ name: "stale.json", mimeType: "application/json", buffer: Buffer.from(stale) });
  await expect(page.getByRole("alert").filter({ hasText: /saved by engine version 2, and this simulator runs version \d+/ })).toBeVisible();
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("ja");
  await page.locator('input[type="file"]').setInputFiles({ name: "stale.json", mimeType: "application/json", buffer: Buffer.from(stale) });
  await expect(page.getByRole("alert").filter({ hasText: "エンジンのバージョン 2 で保存されました" })).toBeVisible();
  await expect(page.getByText("停止中 · 2.0 秒", { exact: true })).toBeVisible();
});

test("the language survives a reload, travels in a share link and is used for link errors", async ({ page }) => {
  await page.goto("/simulator?seed=5");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("ja");
  await expect(page.getByRole("heading", { level: 1, name: "知識スパイラル・ラボ" })).toBeVisible();
  await expect(page).toHaveURL(/[?&]seed=5&lang=ja$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "知識スパイラル・ラボ" })).toBeVisible();
  await expect(page.getByRole("spinbutton", { name: "シード", exact: true })).toHaveValue("5");

  // The shared link names every lever, the seed and the language, and opens the same way elsewhere.
  await page.getByRole("button", { name: "リンクをコピー", exact: true }).click();
  await expect(page).toHaveURL(/humans=6.*seed=5&lang=ja$/);
  const shared = page.url();
  const other = await page.context().newPage();
  await other.goto(shared);
  await expect(other.getByRole("heading", { level: 1, name: "知識スパイラル・ラボ" })).toBeVisible();
  await other.close();

  // Switching back is kept too, and a link that names no language opens in English.
  await page.getByRole("combobox", { name: "言語", exact: true }).selectOption("en");
  await expect(page).toHaveURL(/lang=en$/);
  await page.goto("/simulator?seed=5");
  await expect(page.getByRole("heading", { level: 1, name: "Knowledge Spiral Lab" })).toBeVisible();

  // A link that cannot be applied says so in the language it asks for.
  await page.goto("/simulator?humans=99&lang=ja");
  await expect(page.getByRole("alert").filter({ hasText: "このリンクを適用できなかったため" })).toContainText("humans must be between 0 and 12");
  await page.goto("/simulator?humans=99");
  await expect(page.getByRole("alert").filter({ hasText: "This link could not be applied" })).toBeVisible();

  // Leaving the simulator returns the document to the language the other pages are written in.
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("guided notes download with the levers, seed and engine version on screen", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET") sent.push(request.url()); });
  await page.goto("/simulator?seed=31");
  await page.getByRole("button", { name: "Start workshop", exact: true }).click();
  await page.getByRole("textbox").fill("Feedback will be the bottleneck");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("textbox").fill("Agents stalled at externalization");
  await page.getByRole("checkbox", { name: "Compare", exact: true }).check();
  await page.getByRole("slider", { name: /^Feedback rate/ }).last().fill("0.1");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download notes with this run", exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("spiral-lab-notes-seed-31.json");
  const doc = JSON.parse(await readFile((await file.path())!, "utf8"));
  expect(doc).toMatchObject({
    schema: "nonaka-spiral-lab/guided-notes", version: 1, language: "en",
    notes: { predict: "Feedback will be the bottleneck", observe: "Agents stalled at externalization", compare: "" },
    replay: { schema: "nonaka-spiral-lab/run", seed: 31, initial: { humans: 6, feedbackRate: 0.85 } },
    comparison: { feedbackRate: 0.1 },
  });
  await expect(page.getByRole("status").filter({ hasText: "Notes downloaded." })).toBeVisible();

  // The replay block is a replay file: saved on its own it restores the run the notes describe.
  await page.getByRole("spinbutton", { name: "Seed", exact: true }).fill("99");
  await page.getByRole("button", { name: "Apply seed", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "replay.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(doc.replay)) });
  await expect(page.getByRole("spinbutton", { name: "Seed", exact: true })).toHaveValue("31");

  // Nothing was stored or sent to make the file.
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  expect(sent).toEqual([]);
});
