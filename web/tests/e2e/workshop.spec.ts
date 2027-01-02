import { expect, test, type Page, type Request } from "@playwright/test";
import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createDraft } from "../../src/lib/workshop/draft";

const key = "knowledge-spiral-workshop-draft-v2";
const example = {
  ...createDraft(),
  task: "Sort synthetic cards / 練習用カードを分類する",
  conditions: "Desk exercise only",
  observations: '<img src="https://example.invalid/pixel" onerror="alert(1)">',
  sources: "Synthetic card set v1, card 2",
  reviewer: "Example Reviewer",
  actions: "Sort cards", rationale: "Practice sorting", escalation: "Ask facilitator", reviewDate: "2026-11-01",
  status: "reviewed",
};

test.beforeEach(async ({ page, baseURL }) => {
  await page.context().route("**/*", (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort(),
  );
});

async function openWorkshop(page: Page) {
  const response = await page.goto("/workshop");
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { name: /Manual knowledge transfer/ })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Task / 作業", exact: true })).toBeEnabled();
}

async function importJSON(page: Page, contents: string) {
  await page.getByLabel("Import JSON / JSONを読み込む", { exact: true }).setInputFiles({
    name: "synthetic-draft.json", mimeType: "application/json", buffer: Buffer.from(contents),
  });
}

function acceptNextClear(page: Page) {
  page.once("dialog", (dialog) => dialog.type() === "confirm" && /^Clear the visible draft/.test(dialog.message())
    ? dialog.accept() : dialog.dismiss());
}

test("unsaved editing and reviewing do not persist after reload", async ({ page }) => {
  await openWorkshop(page);
  await expect(page.getByText("Synthetic or sanitized examples only", { exact: true })).toBeVisible();
  await expect(page.getByText("架空または機密情報を除去した例のみ使用してください", { exact: true })).toBeVisible();
  await page.getByLabel("Task / 作業", { exact: true }).fill("Temporary synthetic task");
  await page.getByLabel("Reviewer / レビュー担当者", { exact: true }).fill("Example Reviewer");
  await page.getByLabel("Review status / レビュー状態", { exact: true }).selectOption("reviewed");
  expect(await page.evaluate(() => localStorage.getItem("knowledge-spiral-workshop-draft-v2"))).toBeNull();
  await page.reload();
  await expect(page.getByLabel("Task / 作業", { exact: true })).toBeEnabled();
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Review status / レビュー状態", { exact: true })).toHaveValue("draft");
});

test("save requires privacy acknowledgement, restores saved snapshot, and clear removes only workshop data", async ({ page }) => {
  await openWorkshop(page);
  await page.evaluate(() => localStorage.setItem("unrelated-example", "keep"));
  await page.getByLabel("Task / 作業", { exact: true }).fill("Explicitly saved synthetic task");
  await expect(page.getByRole("button", { name: "Save locally / このブラウザーに保存", exact: true })).toBeDisabled();
  await expect(page.getByText(/unencrypted and available to other users/)).toBeVisible();
  await page.getByRole("checkbox", { name: /I understand/ }).check();
  await page.getByRole("button", { name: "Save locally / このブラウザーに保存", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  expect(JSON.parse((await page.evaluate((storageKey) => localStorage.getItem(storageKey), key))!).task).toBe("Explicitly saved synthetic task");
  await page.getByLabel("Task / 作業", { exact: true }).fill("Unsaved subsequent edit");
  await page.reload();
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("Explicitly saved synthetic task");
  acceptNextClear(page);
  await page.getByRole("button", { name: "Clear draft and saved copy / 下書きと保存済みデータを消去", exact: true }).click();
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("");
  expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), key)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("unrelated-example"))).toBe("keep");
  await page.reload();
  await expect(page.getByLabel("Task / 作業", { exact: true })).toBeEnabled();
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("");
});

test("invalid imports preserve all current fields, review status and saved copy", async ({ page }) => {
  await openWorkshop(page);
  await importJSON(page, JSON.stringify(example));
  await expect(page.getByRole("status")).toContainText("Imported");
  await page.getByRole("checkbox", { name: /I understand/ }).check();
  await page.getByRole("button", { name: "Save locally / このブラウザーに保存", exact: true }).click();
  const saved = await page.evaluate((storageKey) => localStorage.getItem(storageKey), key);
  for (const bad of ["{broken", JSON.stringify({ ...example, version: 3 }), JSON.stringify({ version: 1 }), JSON.stringify({ ...example, reviewer: " " }), JSON.stringify({ ...example, observations: "x".repeat(100_000) })]) {
    await importJSON(page, bad);
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Import failed");
    for (const [field, label] of Object.entries({ task: "Task / 作業", conditions: "Conditions / 条件", observations: "Observations / 観察", sources: "Sources / 出典", reviewer: "Reviewer / レビュー担当者", status: "Review status / レビュー状態" })) {
      await expect(page.getByLabel(label, { exact: true })).toHaveValue(example[field as keyof typeof example].toString());
    }
    expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), key)).toBe(saved);
  }
});

// Next loads its own chunks and prefetches linked routes on its own schedule, so
// these can arrive after the listener attaches. Only exact built asset paths and
// route prefetches with a hash-shaped `_rsc` value are ignored.
function isFrameworkFetch(request: Request, baseURL: string | undefined) {
  const url = new URL(request.url());
  if (request.method() !== "GET" || url.origin !== baseURL) return false;
  const params = [...url.searchParams];
  if (params.length === 0) {
    const assets = readdirSync(".next/static", { recursive: true, encoding: "utf8" })
      .map((file) => `/_next/static/${file.replaceAll("\\", "/")}`);
    return assets.includes(decodeURIComponent(url.pathname));
  }
  return params.length === 1 && params[0][0] === "_rsc"
    && /^([A-Za-z0-9_-]{16}|[a-z0-9]{1,5})$/.test(params[0][1])
    && ["/", "/simulator", "/research", "/workshop"].includes(url.pathname);
}

test("export and local import restore all fields without storage writes, HTML execution or data requests", async ({ page, baseURL }) => {
  const requests: string[] = [];
  await openWorkshop(page);
  page.on("request", (request) => {
    if (!isFrameworkFetch(request, baseURL)) requests.push(request.url());
  });
  await importJSON(page, JSON.stringify(example));
  await expect(page.getByRole("status")).toContainText("Imported");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON / JSONを書き出す", exact: true }).click();
  const download = await downloadPromise;
  const exported = await readFile((await download.path())!, "utf8");
  expect(JSON.parse(exported)).toEqual(example);
  acceptNextClear(page);
  await page.getByRole("button", { name: "Clear draft and saved copy / 下書きと保存済みデータを消去", exact: true }).click();
  await importJSON(page, exported);
  await expect(page.getByRole("status")).toContainText("Imported");
  for (const [field, label] of Object.entries({ task: "Task / 作業", conditions: "Conditions / 条件", observations: "Observations / 観察", sources: "Sources / 出典", reviewer: "Reviewer / レビュー担当者", status: "Review status / レビュー状態" })) {
    await expect(page.getByLabel(label, { exact: true })).toHaveValue(example[field as keyof typeof example].toString());
  }
  expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), key)).toBeNull();
  expect(requests.filter((url) => !url.startsWith("blob:"))).toEqual([]);
  await expect(page.locator("main img, main script")).toHaveCount(0);
});

test("review requires case fields and a subsequent case edit resets review", async ({ page }) => {
  await openWorkshop(page);
  await page.getByLabel("Review status / レビュー状態", { exact: true }).selectOption("reviewed");
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Review status / レビュー状態", { exact: true })).toHaveValue("draft");
  await page.getByLabel("Task / 作業", { exact: true }).fill("Synthetic sorting");
  await page.getByLabel("Reviewer / レビュー担当者", { exact: true }).fill("　 ");
  await page.getByLabel("Review status / レビュー状態", { exact: true }).selectOption("reviewed");
  await expect(page.getByLabel("Review status / レビュー状態", { exact: true })).toHaveValue("draft");
  await page.getByLabel("Reviewer / レビュー担当者", { exact: true }).fill("Example Reviewer");
  await page.getByLabel("Actions / 行動", { exact: true }).fill("Sort cards");
  await page.getByLabel("Rationale / 理由", { exact: true }).fill("Practice");
  await page.getByLabel("Escalation / 相談先", { exact: true }).fill("Ask facilitator");
  await page.getByLabel("Sources / 出典", { exact: true }).fill("Synthetic guide");
  await page.getByLabel("Review date / 確認日", { exact: true }).fill("2026-11-01");
  await page.getByLabel("Review status / レビュー状態", { exact: true }).selectOption("reviewed");
  await expect(page.getByLabel("Review status / レビュー状態", { exact: true })).toHaveValue("reviewed");
  await page.getByLabel("Observations / 観察", { exact: true }).fill("Changed observation");
  await expect(page.getByLabel("Review status / レビュー状態", { exact: true })).toHaveValue("draft");
  await expect(page.getByText(/not operational approval/)).toBeVisible();
});

test("practice and follow-up edits preserve review, but a case field edit invalidates it", async ({ page }) => {
  await openWorkshop(page);
  await importJSON(page, JSON.stringify(example));
  const status = page.getByLabel("Review status / レビュー状態", { exact: true });
  await expect(status).toHaveValue("reviewed");
  for (const [label, value] of [
    ["Prediction / 予測", "Expect sorting to take five minutes"],
    ["Practice observation / 練習の観察", "Sorted all cards"],
    ["Reflection / 振り返り", "Instructions were clear"],
    ["Follow-up date / フォローアップ日", "2026-12-01"],
    ["Follow-up notes / フォローアップのメモ", "Repeat the exercise"],
  ]) {
    await page.getByLabel(label, { exact: true }).fill(value);
    await expect(status).toHaveValue("reviewed");
  }
  await page.getByLabel("Practice result / 練習結果", { exact: true }).selectOption("completed");
  await expect(status).toHaveValue("reviewed");
  await page.getByLabel("Cues / 判断の手がかり", { exact: true }).fill("Color of card");
  await expect(status).toHaveValue("draft");
});

test("invalid saved data is reported without silently deleting it", async ({ page }) => {
  await page.addInitScript((storageKey) => localStorage.setItem(storageKey, "{broken"), key);
  await openWorkshop(page);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Saved draft could not be loaded");
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("");
  expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), key)).toBe("{broken");
});

test("storage failures report save and deletion limitations honestly", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error("Unavailable"); };
    Storage.prototype.removeItem = () => { throw new Error("Unavailable"); };
  });
  await openWorkshop(page);
  await page.getByLabel("Task / 作業", { exact: true }).fill("Synthetic task");
  await page.getByRole("checkbox", { name: /I understand/ }).check();
  await page.getByRole("button", { name: "Save locally / このブラウザーに保存", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Save failed");
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("Synthetic task");
  acceptNextClear(page);
  await page.getByRole("button", { name: "Clear draft and saved copy / 下書きと保存済みデータを消去", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Some saved copies may remain");
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("");
});

for (const width of [1280, 375]) {
  test(`bilingual form is keyboard accessible and fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openWorkshop(page);
    const task = page.getByLabel("Task / 作業", { exact: true });
    await task.focus();
    await page.keyboard.type("Synthetic task");
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Conditions / 条件", { exact: true })).toBeFocused();
    expect(await page.getByLabel("Conditions / 条件", { exact: true }).evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
    expect(await page.locator("main").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.getByRole("button", { name: "Clear draft and saved copy / 下書きと保存済みデータを消去", exact: true }).focus();
    acceptNextClear(page);
    await page.keyboard.press("Enter");
    await expect(task).toHaveValue("");
  });
}

const mainKey = "knowledge-spiral-workshop-draft-v1";
const expandedKey = "knowledge-spiral-workshop-v1";
const mainV1 = { version: 1, task: "Earlier cards", conditions: "Desk", observations: "青", sources: "Guide", reviewer: "Reviewer", status: "reviewed" };
const expandedDraft = { ...example, task: "Earlier practice", observations: "", reflection: "再練習", practiceResult: "completed" };
const expandedV1 = { ...expandedDraft, version: 1, observations: undefined };
const savedCopies = {
  [key]: JSON.stringify(example, null, 2),
  [mainKey]: JSON.stringify(mainV1),
  [expandedKey]: JSON.stringify(expandedV1),
  unrelated: "keep",
};

function taskAtLimit(draft: { task: string }) {
  return draft.task + "紙".repeat(100_000 - JSON.stringify(draft).length);
}
const largeMain = JSON.stringify({ ...mainV1, task: taskAtLimit(mainV1) });
const largeExpanded = JSON.stringify({ ...expandedV1, task: taskAtLimit(expandedV1) });

async function openWithCopies(page: Page, copies: Record<string, string>) {
  await page.addInitScript((items) => {
    for (const [name, value] of Object.entries(items)) localStorage.setItem(name, value);
  }, copies);
  await openWorkshop(page);
}

async function expectSizeRecovery(page: Page) {
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText(/100,000.*Keep the original.*shorten a duplicate.*try again/);
  await expect(alert).toContainText(/10万文字.*元のデータ.*コピー.*短く.*もう一度/);
  await expect(alert).not.toContainText(/Earlier cards|Earlier practice|再練習/);
}

test("only files over 400,000 bytes are refused before reading the JSON text", async ({ page }) => {
  await openWorkshop(page);
  const reads = await page.evaluateHandle(() => {
    const sizes: number[] = [];
    const read = File.prototype.text;
    File.prototype.text = function () {
      sizes.push(this.size);
      return read.call(this);
    };
    return sizes;
  });
  const overhead = Buffer.byteLength(JSON.stringify({ ...mainV1, task: "" }));
  for (const bytes of [399_999, 400_000, 400_001]) {
    await page.locator("#workshop-task").fill(`Keep this edit: ${bytes}`);
    await importJSON(page, JSON.stringify({ ...mainV1, task: "x".repeat(bytes - overhead) }));
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Import failed");
    await expect(page.locator("#workshop-task")).toHaveValue(`Keep this edit: ${bytes}`);
  }
  expect(await reads.jsonValue()).toEqual([399_999, 400_000]);
});

for (const [problem, legacyKey, contents] of [
  ["mixed", mainKey, JSON.stringify({ ...mainV1, actions: "Keep this step" })],
  ["oversized main", mainKey, largeMain],
  ["oversized expanded", expandedKey, largeExpanded],
] as const) {
  for (const route of ["file", "earlier copy"]) {
    test(`${route}: refuses ${problem} v1 before asking to replace an edited review`, async ({ page }) => {
      await page.setViewportSize({ width: route === "file" ? 375 : 1280, height: 900 });
      const copies = { ...savedCopies, [legacyKey]: contents };
      await openWithCopies(page, copies);
      await expect(page.locator("#workshop-task")).toHaveValue(example.task);
      await page.locator("#workshop-reflection").fill("This tab only / 未保存");
      await page.getByRole("checkbox").check();
      await expect(page.locator("#workshop-review-status")).toHaveValue("reviewed");
      const fields = () => page.locator("fieldset").evaluate((form) => Array.from(
        form.querySelectorAll<HTMLTextAreaElement | HTMLInputElement | HTMLSelectElement>("textarea, input[type=date], select"),
        (field) => [field.id, field.value],
      ));
      const before = await fields();
      const questions: string[] = [];
      page.on("dialog", (dialog) => { questions.push(dialog.message()); return dialog.accept(); });
      if (route === "file") await importJSON(page, contents);
      else await page.getByRole("button", { name: legacyKey === mainKey ? /Load earlier main/ : /Load earlier workshop/ }).click();

      // Resolve on refusal OR an erroneous replacement, never by waiting for a dialog.
      const alert = page.getByRole("main").getByRole("alert");
      await expect(alert.or(page.getByRole("status").filter({ hasText: /Imported into|Earlier copy loaded/ }))).toBeVisible();
      expect(questions).toEqual([]);
      expect(await fields()).toEqual(before);
      await expect(page.getByRole("checkbox")).toBeChecked();
      await expect(page.getByRole("status")).toContainText("Unsaved changes");
      expect(await page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })))).toBe(true);
      expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(copies);
      await expect(alert).not.toContainText(/Keep this step|This tab only/);
      if (problem === "mixed") await expect(alert).toContainText(route === "file" ? "Import failed" : "Could not load earlier copy");
      else await expectSizeRecovery(page);
    });
  }
}

for (const storageKey of [key, mainKey, expandedKey]) {
  test(`initial load reports an unexportable v1 without rewriting ${storageKey}`, async ({ page }) => {
    const copies = { [storageKey]: storageKey === mainKey ? largeMain : largeExpanded, unrelated: "keep" };
    await openWithCopies(page, copies);
    expect(await page.getByRole("status").innerText()).toContain("Current form is empty");
    await expect(page.locator("#workshop-task")).toHaveValue("");
    await expectSizeRecovery(page);
    expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(copies);
  });
}

test("a shortened expanded duplicate replaces edits with consent and exports a reviewed v2 at the limit", async ({ page }) => {
  const copies = { ...savedCopies, [expandedKey]: largeExpanded };
  await openWithCopies(page, copies);
  await page.locator("#workshop-task").fill("Unsaved edit");
  const questions: string[] = [];
  page.on("dialog", (dialog) => { questions.push(dialog.message()); return dialog.accept(); });
  await page.getByRole("button", { name: /Load earlier workshop copy/ }).click();
  expect(questions).toEqual([]);
  await expectSizeRecovery(page);

  const expected = { ...expandedDraft, task: taskAtLimit(expandedDraft) };
  await importJSON(page, JSON.stringify({ ...expandedV1, task: expected.task }));
  await expect(page.getByRole("status")).toContainText("Imported into this tab only");
  expect(questions).toEqual([expect.stringMatching(/Replace.*unsaved.*file/i)]);
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  await expect(page.locator("#workshop-review-status")).toHaveValue("reviewed");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /^Export JSON/ }).click(),
  ]);
  const json = await readFile(await download.path(), "utf8");
  expect(json).toHaveLength(100_000);
  const exported: unknown = JSON.parse(json);
  expect(exported).toEqual(expected);
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(copies);
});

test("both legacy storage copies stay accessible and migration is explicit", async ({ page }) => {
  const mainLegacy = { version: 1, task: "Main task", conditions: "", observations: "Main observation", sources: "", reviewer: "Reviewer", status: "reviewed" };
  const expandedLegacy: Record<string, unknown> = { ...createDraft(), version: 1, task: "Snapshot task", prediction: "Prediction" };
  delete expandedLegacy.observations;
  await page.addInitScript(({ main, expanded }) => {
    localStorage.setItem("knowledge-spiral-workshop-draft-v1", JSON.stringify(main));
    localStorage.setItem("knowledge-spiral-workshop-v1", JSON.stringify(expanded));
  }, { main: mainLegacy, expanded: expandedLegacy });
  await openWorkshop(page);
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("");
  await page.getByRole("button", { name: /Load earlier main copy/ }).click();
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("Main task");
  await expect(page.getByLabel("Observations / 観察", { exact: true })).toHaveValue("Main observation");
  await expect(page.getByLabel("Review status / レビュー状態", { exact: true })).toHaveValue("draft");
  await page.getByRole("button", { name: /Load earlier workshop copy/ }).click();
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue("Snapshot task");
  await expect(page.getByLabel("Prediction / 予測", { exact: true })).toHaveValue("Prediction");
  expect(await page.evaluate(() => localStorage.getItem("knowledge-spiral-workshop-draft-v2"))).toBeNull();
});

test("a single legacy copy loads without changing browser storage", async ({ page }) => {
  const legacyKey = "knowledge-spiral-workshop-draft-v1";
  const legacy = { version: 1, task: "Previous task", conditions: "Earlier conditions", observations: "Earlier observation", sources: "", reviewer: "Reviewer", status: "reviewed" };
  await page.addInitScript(({ storageKey, contents }) => {
    localStorage.setItem(storageKey, contents);
    const setItem = Storage.prototype.setItem;
    const removeItem = Storage.prototype.removeItem;
    (window as unknown as { storageWrites: string[] }).storageWrites = [];
    Storage.prototype.setItem = function (key, value) {
      (window as unknown as { storageWrites: string[] }).storageWrites.push(`set:${key}`);
      return setItem.call(this, key, value);
    };
    Storage.prototype.removeItem = function (key) {
      (window as unknown as { storageWrites: string[] }).storageWrites.push(`remove:${key}`);
      return removeItem.call(this, key);
    };
  }, { storageKey: legacyKey, contents: JSON.stringify(legacy) });
  await openWorkshop(page);
  await expect(page.getByLabel("Task / 作業", { exact: true })).toHaveValue(legacy.task);
  await expect(page.getByLabel("Observations / 観察", { exact: true })).toHaveValue(legacy.observations);
  await expect(page.getByLabel("Review status / レビュー状態", { exact: true })).toHaveValue("draft");
  expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), legacyKey)).toBe(JSON.stringify(legacy));
  expect(await page.evaluate((storageKey) => localStorage.getItem(storageKey), key)).toBeNull();
  expect(await page.evaluate(() => (window as unknown as { storageWrites: string[] }).storageWrites)).toEqual([]);
});

test("dates use pickers, and an earlier copy replaces unsaved work only after confirmation", async ({ page }) => {
  const legacy = { version: 1, task: "Previous task", conditions: "", observations: "", sources: "", reviewer: "", status: "draft" };
  await page.addInitScript((contents) => localStorage.setItem("knowledge-spiral-workshop-draft-v1", contents), JSON.stringify(legacy));
  await openWorkshop(page);
  for (const label of ["Review date / 確認日", "Follow-up date / フォローアップ日"]) {
    await expect(page.getByLabel(label, { exact: true })).toHaveAttribute("type", "date");
  }
  const task = page.getByLabel("Task / 作業", { exact: true });
  await task.fill("Unsaved task");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: /Load earlier main copy/ }).click();
  await expect(task).toHaveValue("Unsaved task");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /Load earlier main copy/ }).click();
  await expect(task).toHaveValue("Previous task");
});

test("leaving with changes that exist nowhere else asks first, and saving or exporting clears the question", async ({ page }) => {
  await openWorkshop(page);
  const asked: string[] = [];
  let answer: "accept" | "dismiss" = "accept";
  page.on("dialog", (dialog) => { asked.push(dialog.type()); void (answer === "accept" ? dialog.accept() : dialog.dismiss()); });
  const task = page.getByLabel("Task / 作業", { exact: true });
  const home = page.getByRole("navigation").getByRole("link", { name: "Home / ホーム", exact: true });

  // An untouched form leaves without a question.
  await page.reload();
  await expect(task).toBeEnabled();
  expect(asked).toEqual([]);

  // A link inside the site does not unload the page, so the form asks itself. Declining stays put.
  await task.fill("Unsaved synthetic task");
  answer = "dismiss";
  await home.click();
  expect(asked).toEqual(["confirm"]);
  await expect(page).toHaveURL(/\/workshop$/);
  await expect(task).toHaveValue("Unsaved synthetic task");

  // A reload goes through the browser's own leave prompt.
  answer = "accept";
  await page.reload();
  expect(asked).toEqual(["confirm", "beforeunload"]);
  await expect(task).toBeEnabled();
  await expect(task).toHaveValue("");

  // Once the form has been exported, nothing would be lost, so nothing is asked.
  asked.length = 0;
  await task.fill("Exported synthetic task");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON / JSONを書き出す", exact: true }).click();
  await download;
  await page.reload();
  await expect(task).toBeEnabled();
  expect(asked).toEqual([]);

  // The same after an explicit save; a further edit brings the question back, and accepting it leaves.
  await task.fill("Saved synthetic task");
  await page.getByRole("checkbox", { name: /I understand the local storage privacy warning/ }).check();
  await page.getByRole("button", { name: "Save locally / このブラウザーに保存", exact: true }).click();
  await page.reload();
  await expect(task).toHaveValue("Saved synthetic task");
  expect(asked).toEqual([]);
  await task.fill("Saved synthetic task, edited");
  await home.click();
  expect(asked).toEqual(["confirm"]);
  await expect(page).toHaveURL(/\/$/);
});
