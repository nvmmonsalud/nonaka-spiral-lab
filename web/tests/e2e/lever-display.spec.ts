import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { DEFAULT_PARAMS, PARAM_KEYS, PARAM_SPECS, serializeParams, type ParamKey } from "../../src/lib/sim-config";

test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } });

// Each run has an h2 over its counters and an h3 over its own controls.
function runCard(page: Page, name: string, level: 2 | 3) {
  return page.getByRole("heading", { name, exact: true, level }).locator("..");
}

function slider(card: Locator, name: string) {
  return card.getByRole("slider", { name: new RegExp(`^${name} `) });
}

async function expectLabel(card: Locator, name: string, label: string) {
  const control = slider(card, name);
  await expect(control).toHaveAccessibleName(`${name} ${label}`);
  await expect(control.locator("..").getByText(label, { exact: true })).toBeVisible();
}

async function expectHint(card: Locator, name: string, hint: string) {
  await expect(slider(card, name)).toHaveAccessibleDescription(hint);
  await expect(card.getByText(hint, { exact: true })).toBeVisible();
}

async function download(page: Page, name: string) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name, exact: true }).click();
  return readFile(await (await pending).path(), "utf8");
}

for (const source of ["URL", "replay file"]) {
  test(`${source}: identical thumb positions disclose different settings and seed-42 outcomes`, async ({ page }) => {
    const transfers: number[] = [];
    const accessibleValues: (string | null)[] = [];
    for (const { machineTransfer, label, cycles, score } of [
      { machineTransfer: 0.6, label: "60%", cycles: "54", score: "1300" },
      { machineTransfer: 0.6001, label: "≈60% (exact: 0.6001)", cycles: "52", score: "1980" },
    ]) {
      const replay = {
        schema: "nonaka-spiral-lab/run", version: 1, engineVersion: "4", seed: 42,
        initial: { ...DEFAULT_PARAMS, machineTransfer },
      };
      if (source === "URL") {
        await page.goto(`/simulator?seed=42&machineTransfer=${machineTransfer}`);
      } else {
        await page.goto("/simulator?seed=19");
        await expect(page.getByRole("spinbutton", { name: "Seed", exact: true })).toHaveValue("19");
        const chooser = page.waitForEvent("filechooser");
        await page.getByRole("button", { name: "Import JSON", exact: true }).click();
        await (await chooser).setFiles({ name: "run.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(replay)) });
        await expect(page.getByText("Configuration imported.", { exact: true })).toBeVisible();
      }

      const controls = runCard(page, "Primary run", 3);
      const transfer = slider(controls, "Machine transfer");
      await expect(transfer).toHaveValue("0.6");
      await expectLabel(controls, "Machine transfer", label);
      accessibleValues.push(await transfer.getAttribute("aria-valuetext"));
      expect(JSON.parse(await download(page, "Export JSON"))).toEqual(replay);

      const step = page.getByRole("button", { name: "Step", exact: true });
      await expect(page.getByText("Paused · 0.0 seconds", { exact: true })).toBeVisible();
      await expect(step).toBeEnabled();
      await step.evaluate(button => {
        if (!(button instanceof HTMLButtonElement)) throw new Error("Expected the Step button");
        for (let i = 0; i < 3600; i++) button.click();
      });
      await expect(page.getByText("Paused · 60.0 seconds", { exact: true })).toBeVisible();
      const panel = runCard(page, "Primary run", 2);
      const counter = (name: string) => panel.getByText(name, { exact: true }).locator("..").getByRole("paragraph");
      await expect(counter("Score")).toHaveText(score);
      await expect(counter("Cycles")).toHaveText(cycles);
      await expect(counter("Transfers")).toBeVisible();
      const count = await counter("Transfers").innerText();
      transfers.push(Number(count));
      const csv = await download(page, "Export CSV");
      const last = csv.trim().split("\n").at(-1)?.split(",");
      expect(last?.slice(0, 7)).toEqual(["4", "42", "A", "3600", "60", score, cycles]);
      expect(last?.at(-1)).toBe(count);
    }
    expect(transfers).toEqual([0, 21]);
    expect(accessibleValues).toEqual(["60%", "About 60%, exact value applied: 0.6001"]);
  });
}

const precise = {
  humans: 0, agents: 12, baRedundancy: 0.2499, baChaos: 0.7001,
  baAutonomy: 1e-7, feedbackRate: 1 / 3, machineTransfer: 0.6001, hallucinationRisk: 1,
};

async function expectLayout(page: Page, width: number) {
  expect(await page.evaluate(() => window.innerWidth)).toBe(width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const fits = await page.getByRole("slider").evaluateAll(inputs => inputs.every(input => {
    const box = input.getBoundingClientRect();
    const label = input.closest("label");
    return box.left >= 0 && box.right <= window.innerWidth && label && label.scrollWidth <= label.clientWidth;
  }));
  expect(fits).toBe(true);
}

test("desktop: focus, other edits, language and Compare preserve precision until that slider moves", async ({ page }, testInfo) => {
  await page.goto(`/simulator?seed=42&${serializeParams(precise)}`);
  const a = runCard(page, "Primary run", 3);
  const b = runCard(page, "Comparison run", 3);
  const transfer = slider(a, "Machine transfer");
  await expectLabel(a, "Humans", "0");
  await expectLabel(a, "Agents", "12");
  await expectLabel(a, "Ba autonomy", "≈0% (exact: 1e-7)");
  await expectLabel(a, "Feedback rate", "≈33% (exact: 0.3333333333333333)");
  await expectHint(a, "Feedback rate", "In v4, feedback affects conversion chances even without humans. Repairs require at least one human.");
  await transfer.focus();
  await expect(transfer).toBeFocused();
  await expectLabel(a, "Machine transfer", "≈60% (exact: 0.6001)");
  const risk = slider(a, "Hallucination risk");
  await expectLabel(a, "Hallucination risk", "100%");
  await risk.press("Home");
  await expectLabel(a, "Hallucination risk", "0%");
  await page.getByRole("checkbox", { name: "Compare", exact: true }).check();
  for (const card of [a, b]) {
    for (const [name, percent, exact] of [
      ["Machine transfer", "60%", "0.6001"], ["Ba redundancy", "25%", "0.2499"], ["Ba creative chaos", "70%", "0.7001"],
      ["Ba autonomy", "0%", "1e-7"], ["Feedback rate", "33%", "0.3333333333333333"],
    ]) {
      await expectLabel(card, name, `≈${percent} (exact: ${exact})`);
      await expect(slider(card, name)).toHaveAttribute("aria-valuetext", `About ${percent}, exact value applied: ${exact}`);
    }
  }

  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("ja");
  for (const name of ["主実行", "比較実行"]) {
    const card = runCard(page, name, 3);
    await expectLabel(card, "機械間移転", "約60%（設定値：0.6001）");
    await expect(slider(card, "機械間移転")).toHaveAttribute("aria-valuetext", "約60%、実際の設定値は0.6001");
    await expectHint(card, "機械間移転", "60%（0.6）超：機械間移転が起こることがあります。");
  }
  await expectLayout(page, 1280);
  await page.getByRole("combobox", { name: "言語", exact: true }).selectOption("en");

  await slider(b, "Feedback rate").focus();
  await page.keyboard.press("Tab");
  const bTransfer = slider(b, "Machine transfer");
  await expect(bTransfer).toBeFocused();
  expect(await bTransfer.evaluate(input => getComputedStyle(input).outlineStyle)).not.toBe("none");
  for (const [name, next, threshold] of [
    ["Machine transfer", "61%", "60%"], ["Ba redundancy", "26%", "25%"], ["Ba creative chaos", "71%", "70%"],
  ]) {
    const control = slider(b, name);
    await control.press("ArrowRight");
    await expectLabel(b, name, next);
    await control.press("ArrowLeft");
    await expectLabel(b, name, threshold);
    await expect(control).toHaveAttribute("aria-valuetext", threshold);
    await expect(control).toBeFocused();
  }
  await expectHint(a, "Machine transfer", "Above 60% (0.6): agents may transfer knowledge directly.");
  await expectHint(b, "Machine transfer", "At or below 60% (0.6): no machine transfer.");
  await expectHint(a, "Ba redundancy", "Below 25% (0.25): knowledge may lose context during combination.");
  await expectHint(b, "Ba redundancy", "At or above 25% (0.25): no context loss during combination.");
  await expectHint(a, "Ba creative chaos", "Above 70% (0.7): failed conversions may cause regression.");
  await expectHint(b, "Ba creative chaos", "At or below 70% (0.7): no regression on failed conversions.");
  const panelRight = await runCard(page, "Primary run", 2).evaluate(panel => panel.getBoundingClientRect().right);
  expect(await a.evaluate(card => card.getBoundingClientRect().left)).toBeGreaterThan(panelRight);
  await expectLayout(page, 1280);
  await page.screenshot({ path: testInfo.outputPath("levers-1280.png"), fullPage: true });

  const initial = { ...precise, hallucinationRisk: 0 };
  await page.getByRole("button", { name: "Start workshop", exact: true }).click();
  expect(JSON.parse(await download(page, "Download notes with this run"))).toMatchObject({
    replay: { initial }, comparison: { ...initial, machineTransfer: 0.6, baRedundancy: 0.25, baChaos: 0.7 },
  });
});

test.describe("coarse pointer", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });

  test("375px: each native slider has a 44px target and responds to a real tap", async ({ page }, testInfo) => {
    await page.goto(`/simulator?seed=42&${serializeParams(precise)}`);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    const card = runCard(page, "Primary run", 3);
    await expect(card.getByRole("slider")).toHaveCount(8);
    await expectLabel(card, "Feedback rate", "≈33% (exact: 0.3333333333333333)");
    await expectLayout(page, 375);
    await page.screenshot({ path: testInfo.outputPath("levers-375.png"), fullPage: true });

    const names: Record<ParamKey, string> = {
      humans: "Humans", agents: "Agents", baRedundancy: "Ba redundancy", baChaos: "Ba creative chaos",
      baAutonomy: "Ba autonomy", feedbackRate: "Feedback rate", machineTransfer: "Machine transfer", hallucinationRisk: "Hallucination risk",
    };
    const applied = { ...precise };
    for (const key of PARAM_KEYS) {
      const control = slider(card, names[key]);
      await control.evaluate(input => input.scrollIntoView({ block: "center", behavior: "instant" }));
      await expect(control).toBeInViewport({ ratio: 1 });
      const box = await control.boundingBox();
      if (!box) throw new Error(`Missing target: ${key}`);
      expect(box.height, key).toBeGreaterThanOrEqual(44);
      const before = await control.inputValue();
      const { max, integer } = PARAM_SPECS[key];
      await expect(control).toHaveAttribute("step", integer ? "1" : "0.01");
      const fraction = Number(before) < max / 2 ? 0.8 : 0.2;
      await page.touchscreen.tap(box.x + box.width * fraction, box.y + box.height / 2);
      await expect(control).not.toHaveValue(before);
      const value = Number(await control.inputValue());
      expect(value).toBe(integer ? Math.round(value) : Math.round(value * 100) / 100);
      const label = integer ? String(value) : `${Math.round(value * 100)}%`;
      await expectLabel(card, names[key], label);
      await expect(control).toHaveAttribute("aria-valuetext", label);
      applied[key] = value;
    }
    expect(JSON.parse(await download(page, "Export JSON"))).toMatchObject({ initial: applied });
    await expectLayout(page, 375);
  });
});
