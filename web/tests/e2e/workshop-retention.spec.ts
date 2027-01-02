import { expect, test, type Dialog, type Page } from "@playwright/test";
import { createDraft } from "../../src/lib/workshop/draft";

const current = "knowledge-spiral-workshop-draft-v2";
const main = "knowledge-spiral-workshop-draft-v1";
const earlier = "knowledge-spiral-workshop-v1";
const saved = {
  ...createDraft(), task: "Saved cards", conditions: "Desk only", observations: "青いカード",
  actions: "Sort", rationale: "Practice", escalation: "Ask", sources: "Invented guide",
  reviewer: "Synthetic reviewer", reviewDate: "2026-11-01", status: "reviewed",
};
const copies = {
  [current]: JSON.stringify(saved),
  [main]: JSON.stringify({ version: 1, task: "Earlier cards", conditions: "", observations: "", sources: "", reviewer: "", status: "draft" }),
  [earlier]: JSON.stringify({ ...createDraft(), version: 1, observations: undefined, task: "Earlier workshop" }),
  unrelated: "keep",
};
const replacement = JSON.stringify({ ...createDraft(), task: "Different file", cues: "Shapes" });
const task = (page: Page) => page.locator("#workshop-task");
const home = (page: Page) => page.getByRole("link", { name: "Home / ホーム", exact: true });
const clear = (page: Page) => page.getByRole("button", { name: /^Clear draft and saved copy/ });
const save = (page: Page) => page.getByRole("button", { name: /^Save locally/ });
const alert = (page: Page) => page.getByRole("main").getByRole("alert");
const storage = (page: Page) => page.evaluate(() => ({ ...localStorage }));
const atRisk = (page: Page) => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));

test.use({ reducedMotion: "reduce" });
test.beforeEach(async ({ context, baseURL }) => {
  await context.route("**/*", (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
});

async function enter(page: Page, seed: Record<string, string> = {}) {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate((items) => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
  }, seed);
  await page.getByRole("navigation").getByRole("link", { name: /Manual Workshop/ }).click();
  await expect(task(page)).toBeEnabled();
}

async function backHome(page: Page) {
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: /Build the Spiral/ })).toBeVisible();
  await expect(task(page)).toHaveCount(0);
}

async function forward(page: Page) {
  await page.goForward();
  await expect(page).toHaveURL("/workshop");
  await expect(task(page)).toBeEnabled();
}

async function choose(page: Page, contents = replacement) {
  await page.getByLabel("Import JSON / JSONを読み込む", { exact: true }).setInputFiles({
    name: "synthetic.json", mimeType: "application/json", buffer: Buffer.from(contents),
  });
}

async function confirmAction(page: Page, expected: RegExp, answer: "accept" | "dismiss", act: () => Promise<void>) {
  const [message] = await Promise.all([
    page.waitForEvent("dialog", { timeout: 5000 }).then(async (dialog) => {
      const text = dialog.message();
      if (answer === "accept" && dialog.type() === "confirm" && expected.test(text)) await dialog.accept();
      else await dialog.dismiss();
      expect(dialog.type()).toBe("confirm");
      expect(text).toMatch(expected);
      expect(text).toMatch(/[ぁ-んァ-ン]/);
      return text;
    }),
    act(),
  ]);
  return message;
}

async function withoutDialogs(page: Page, act: () => Promise<void>) {
  const seen: string[] = [];
  const dismiss = (dialog: Dialog) => { seen.push(dialog.message()); void dialog.dismiss(); };
  page.on("dialog", dismiss);
  try { await act(); } finally { page.off("dialog", dismiss); }
  expect(seen).toEqual([]);
}

async function form(page: Page) {
  return page.locator("fieldset textarea, fieldset select, fieldset input[type=date]").evaluateAll((fields) =>
    Object.fromEntries(fields.map((field) => [field.id, (field as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value])));
}

for (const width of [375, 1280]) {
  test(`history restores only this tab's full draft, not save consent, at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 900 });
    await enter(page);
    const writes = await page.evaluateHandle(() => {
      const keys: string[] = [];
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) { keys.push(key); set.call(this, key, value); };
      return keys;
    });
    await task(page).fill("Only in this tab");
    for (const [field, value] of Object.entries({
      observations: "架空のカード", actions: "Sort", rationale: "Practice", escalation: "Ask",
      sources: "Synthetic guide", reviewer: "Synthetic reviewer", reviewDate: "2026-11-01",
    })) await page.locator("#workshop-" + field).fill(value);
    await page.locator("#workshop-review-status").selectOption("reviewed");
    await page.locator("#workshop-reflection").fill("練習のメモ");
    await page.locator("#workshop-practice").selectOption("completed");
    await page.getByRole("checkbox").check();
    const before = await form(page);
    expect(before).toMatchObject({ "workshop-review-status": "reviewed", "workshop-practice": "completed" });

    await withoutDialogs(page, async () => {
      await backHome(page);
      await forward(page);
    });
    await expect(task(page)).toHaveValue("Only in this tab");
    expect(await form(page)).toEqual(before);
    await expect(page.getByRole("checkbox")).not.toBeChecked();
    await expect(save(page)).toBeDisabled();
    expect(await atRisk(page)).toBe(true);
    expect(await writes.jsonValue()).toEqual([]);
    expect(await storage(page)).toEqual({});
    expect(await page.evaluate(() => ({ ...sessionStorage }))).toEqual({});
    expect(await page.evaluate(() => JSON.stringify(history.state))).not.toContain("Only in this tab");

    const fresh = await context.newPage();
    await fresh.goto("/workshop");
    await expect(task(fresh)).toBeEnabled();
    await expect(task(fresh)).toHaveValue("");
    await fresh.close();
  });
}

test("newer edits beat a saved snapshot; only a confirmed link discards them", async ({ page }) => {
  await enter(page);
  await task(page).fill("Saved cards");
  await page.getByRole("checkbox").check();
  await save(page).click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  const original = await storage(page);
  await task(page).fill("Newer edit");
  await backHome(page);
  await forward(page);
  await expect(task(page)).toHaveValue("Newer edit");
  expect(await storage(page)).toEqual(original);
  await confirmAction(page, /Leave this page/, "dismiss", () => home(page).click());
  await expect(task(page)).toHaveValue("Newer edit");
  expect(await atRisk(page)).toBe(true);
  const finish = await delayRead(page, replacement);
  await confirmAction(page, /Leave this page/, "accept", () => home(page).click());
  await expect(page).toHaveURL("/");
  await expect(task(page)).toHaveCount(0);
  expect(await atRisk(page)).toBe(false);
  await page.goBack();
  await expect(task(page)).toHaveValue("Saved cards");
  await finish();
  await expect(task(page)).toHaveValue("Saved cards");
  expect(await storage(page)).toEqual(original);
});

test("an accepted reload on Home warns and ends volatile recovery", async ({ page }) => {
  await enter(page);
  await task(page).fill("Not after reload");
  await backHome(page);
  await page.getByRole("heading", { level: 1 }).click();
  const prompts: string[] = [];
  page.once("dialog", (dialog) => {
    prompts.push(dialog.type());
    return dialog.type() === "beforeunload" ? dialog.accept() : dialog.dismiss();
  });
  await page.reload();
  expect(prompts).toEqual(["beforeunload"]);
  await page.getByRole("navigation").getByRole("link", { name: /Manual Workshop/ }).click();
  await expect(task(page)).toBeEnabled();
  await expect(task(page)).toHaveValue("");
  expect(await storage(page)).toEqual({});
});

test("a successful save retires the in-memory copy and the replacement prompt", async ({ page }) => {
  await enter(page);
  await task(page).fill("Explicit save");
  await page.getByRole("checkbox").check();
  await save(page).click();
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await backHome(page);
  expect(await atRisk(page)).toBe(false);
  // Changing the saved snapshot while away makes a leftover memory slot observable.
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: current, value: copies[current] });
  await forward(page);
  await expect(task(page)).toHaveValue(saved.task);
  await expect(save(page)).toBeDisabled();
  await withoutDialogs(page, async () => {
    await choose(page);
    await expect(task(page)).toHaveValue("Different file");
  });
  expect(await storage(page)).toEqual({ [current]: copies[current] });
});

test("a denied save or storage read cannot erase an edit on return", async ({ page }) => {
  await enter(page);
  await page.evaluate(() => {
    const { getItem, setItem } = Storage.prototype;
    Storage.prototype.getItem = function (key) {
      if (key.startsWith("knowledge-spiral-workshop")) throw new Error("Denied");
      return getItem.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("knowledge-spiral-workshop")) throw new Error("Denied");
      setItem.call(this, key, value);
    };
  });
  await task(page).fill("Memory only");
  await page.getByRole("checkbox").check();
  await save(page).click();
  await expect(alert(page)).toContainText("Save failed");
  await backHome(page);
  await forward(page);
  await expect(task(page)).toHaveValue("Memory only");
  await expect(save(page)).toBeDisabled();
  expect(await atRisk(page)).toBe(true);
});

test("validate before asking: cancel keeps fields, flags and storage; accept changes only the form", async ({ page }) => {
  await enter(page, copies);
  await page.locator("#workshop-practice").selectOption("needs-practice");
  await page.locator("#workshop-followUpNotes").fill("再練習");
  await page.getByRole("checkbox").check();
  const before = await form(page);
  await withoutDialogs(page, async () => {
    await choose(page, "{broken");
    await expect(alert(page)).toContainText("Import failed");
  });
  await confirmAction(page, /Replace.*unsaved.*file/i, "dismiss", () => choose(page));
  expect(await form(page)).toEqual(before);
  await expect(page.getByRole("checkbox")).toBeChecked();
  expect(await storage(page)).toEqual(copies);
  expect(await atRisk(page)).toBe(true);
  await confirmAction(page, /Replace.*unsaved.*file/i, "accept", () => choose(page));
  await expect(page.getByRole("status")).toContainText("Imported into this tab only");
  await expect(task(page)).toHaveValue("Different file");
  await expect(page.locator("#workshop-cues")).toHaveValue("Shapes");
  await expect(page.locator("#workshop-review-status")).toHaveValue("draft");
  await expect(page.locator("#workshop-practice")).toHaveValue("not-recorded");
  await expect(page.locator("#workshop-followUpNotes")).toHaveValue("");
  await expect(alert(page)).toHaveCount(0);
  expect(await storage(page)).toEqual(copies);
  expect(await atRisk(page)).toBe(false);
  await backHome(page);
  await forward(page);
  await expect(task(page)).toHaveValue("Different file");
  expect(await atRisk(page)).toBe(false);
  await confirmAction(page, /Replace.*unsaved.*file/i, "dismiss", () => choose(page, copies[current]));
});

test("export ends the warning but a file or earlier copy still needs replacement consent", async ({ page }) => {
  await enter(page, copies);
  await task(page).fill("Exported version");
  await Promise.all([page.waitForEvent("download", { timeout: 5000 }), page.getByRole("button", { name: /^Export JSON/ }).click()]);
  await expect(page.getByRole("status")).toContainText("Export requested");
  await backHome(page);
  await forward(page);
  await expect(task(page)).toHaveValue("Exported version");
  expect(await atRisk(page)).toBe(false);
  await confirmAction(page, /Replace.*unsaved.*file/i, "dismiss", () => choose(page));
  const load = () => page.getByRole("button", { name: /Load earlier main copy/ }).click();
  await confirmAction(page, /Replace.*unsaved.*earlier/i, "dismiss", load);
  await expect(task(page)).toHaveValue("Exported version");
  expect(await atRisk(page)).toBe(false);
  await confirmAction(page, /Replace.*unsaved.*earlier/i, "accept", load);
  await expect(task(page)).toHaveValue("Earlier cards");
  expect(await storage(page)).toEqual(copies);
  expect(await atRisk(page)).toBe(false);
});

test("a broken earlier copy fails validation before asking about unsaved work", async ({ page }) => {
  const broken = { ...copies, [main]: "{broken" };
  await enter(page, broken);
  await task(page).fill("Keep this task");
  await withoutDialogs(page, async () => {
    await page.getByRole("button", { name: /Load earlier main copy/ }).click();
    await expect(alert(page)).toContainText("Could not load earlier copy");
  });
  await expect(task(page)).toHaveValue("Keep this task");
  expect(await storage(page)).toEqual(broken);
  expect(await atRisk(page)).toBe(true);
});

test("Clear asks even when clean, and deletes only current and legacy workshop copies on acceptance", async ({ page }) => {
  await enter(page, copies);
  const question = await confirmAction(page, /^Clear the visible draft/, "dismiss", () => clear(page).click());
  expect(question).toMatch(/current.*earlier/i);
  expect(question).toMatch(/browser/i);
  expect(question).toMatch(/downloaded files/i);
  await expect(task(page)).toHaveValue(saved.task);
  expect(await storage(page)).toEqual(copies);
  await task(page).fill("Keep on cancel");
  await page.getByRole("checkbox").check();
  const before = await form(page);
  await clear(page).focus();
  await confirmAction(page, /^Clear the visible draft/, "dismiss", () => page.keyboard.press("Enter"));
  await expect(clear(page)).toBeFocused();
  expect(await form(page)).toEqual(before);
  await expect(page.getByRole("checkbox")).toBeChecked();
  expect(await storage(page)).toEqual(copies);
  expect(await atRisk(page)).toBe(true);
  await confirmAction(page, /Replace.*unsaved.*file/i, "dismiss", () => choose(page));
  await confirmAction(page, /^Clear the visible draft/, "accept", () => clear(page).click());
  await expect(task(page)).toHaveValue("");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(page.getByRole("button", { name: /Load earlier/ })).toHaveCount(0);
  expect(await storage(page)).toEqual({ unrelated: "keep" });
  expect(await atRisk(page)).toBe(false);
  await backHome(page);
  await forward(page);
  await expect(task(page)).toHaveValue("");
});

test("one denied removal is reported and does not prevent the other removals", async ({ page }) => {
  await enter(page, copies);
  await page.evaluate((denied) => {
    const remove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (key) {
      if (key === denied) throw new Error("Denied");
      remove.call(this, key);
    };
  }, main);
  await task(page).fill("Clear this too");
  await confirmAction(page, /^Clear the visible draft/, "accept", () => clear(page).click());
  await expect(task(page)).toHaveValue("");
  await expect(alert(page)).toContainText("Some saved copies may remain");
  await expect(alert(page)).toContainText("earlier main");
  await expect(alert(page)).toContainText("残っている可能性");
  await expect(page.getByRole("button", { name: /Load earlier main/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Load earlier workshop/ })).toHaveCount(0);
  expect(await storage(page)).toEqual({ [main]: copies[main], unrelated: "keep" });
  expect(await atRisk(page)).toBe(false);
});

// Hold exactly one real File.text() until the competing action has finished.
// The JSHandle also guarantees we're releasing it in the very same document.
async function delayRead(page: Page, contents: string) {
  const finish = await page.evaluateHandle(() => {
    const read = File.prototype.text;
    let release: (() => Promise<void>) | undefined;
    File.prototype.text = function () {
      File.prototype.text = read;
      return new Promise<string>((resolve) => {
        release = async () => resolve(await read.call(this));
      });
    };
    return async () => {
      if (!release) throw new Error("File read did not start");
      await release();
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    };
  });
  await choose(page, contents);
  return () => withoutDialogs(page, () => finish.evaluate((release) => release()));
}

for (const [kind, contents] of [["valid", replacement], ["invalid", "{broken"]]) {
  test(`stale ${kind} reads cannot prompt, replace or report errors after edits, selection, unmount or Clear`, async ({ page }) => {
    await enter(page);
    const edited = await delayRead(page, contents);
    await task(page).fill("New edit");
    await edited();
    await expect(task(page)).toHaveValue("New edit");
    await expect(alert(page)).toHaveCount(0);

    const superseded = await delayRead(page, contents);
    await confirmAction(page, /Replace.*unsaved.*file/i, "accept", () => choose(page, copies[current]));
    await expect(task(page)).toHaveValue(saved.task);
    await superseded();
    await expect(task(page)).toHaveValue(saved.task);
    await expect(alert(page)).toHaveCount(0);

    const unmounted = await delayRead(page, contents);
    await backHome(page);
    await unmounted();
    await forward(page);
    await expect(task(page)).toHaveValue(saved.task);
    await expect(alert(page)).toHaveCount(0);

    const cleared = await delayRead(page, contents);
    await confirmAction(page, /^Clear the visible draft/, "accept", () => clear(page).click());
    await cleared();
    await expect(task(page)).toHaveValue("");
    await expect(alert(page)).toHaveCount(0);
    expect(await storage(page)).toEqual({});
  });
}

test("an earlier copy that fails to load does not cancel a file import in progress", async ({ page }) => {
  await enter(page, { ...copies, [main]: "{broken" });
  const finish = await delayRead(page, replacement);
  await page.getByRole("button", { name: /Load earlier main copy/ }).click();
  await expect(alert(page)).toContainText("Could not load earlier copy");
  await finish();
  await expect(task(page)).toHaveValue("Different file");
  await expect(alert(page)).toHaveCount(0);
});

test("an earlier copy that loads supersedes a file import in progress", async ({ page }) => {
  await enter(page, copies);
  const finish = await delayRead(page, replacement);
  await page.getByRole("button", { name: /Load earlier main copy/ }).click();
  await expect(task(page)).toHaveValue("Earlier cards");
  await finish();
  await expect(task(page)).toHaveValue("Earlier cards");
  await expect(alert(page)).toHaveCount(0);
});

test("an edit during replacement confirmation supersedes the accepted file", async ({ page }) => {
  await enter(page);
  await task(page).fill("Original");
  await page.evaluate(() => {
    const confirm = window.confirm;
    window.confirm = (message) => {
      window.confirm = confirm;
      if (!/Replace.*unsaved.*file/i.test(message ?? "")) return false;
      const practice = document.querySelector<HTMLSelectElement>("#workshop-practice")!;
      practice.value = "completed";
      practice.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    };
  });
  await choose(page);
  await expect(page.locator("#workshop-practice")).toHaveValue("completed");
  await expect(task(page)).toHaveValue("Original");
  expect(await atRisk(page)).toBe(true);
});
