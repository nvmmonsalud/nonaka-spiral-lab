import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const routes = ["/", "/simulator", "/workshop", "/research"];

for (const route of routes) {
  test(`${route} is served with the security headers and renders without policy violations`, async ({ page }) => {
    const violations: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", message => {
      if (/content security policy/i.test(message.text())) violations.push(message.text());
    });
    page.on("pageerror", error => pageErrors.push(error.message));

    const response = await page.goto(route);
    expect(response?.ok()).toBe(true);
    const headers = response!.headers();

    const policy = headers["content-security-policy"] ?? "";
    for (const directive of [
      "default-src 'self'",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'none'",
      "frame-ancestors 'none'",
    ]) {
      expect(policy.split("; ")).toContain(directive);
    }
    // The production policy must not carry the development allowances.
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toMatch(/\bwss?:/);

    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["x-powered-by"]).toBeUndefined();

    // Hydration has to survive the policy: a blocked script leaves the page inert.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(violations).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
}

test("the policy stops a script from sending data to another origin", async ({ page }) => {
  await page.goto("/workshop");
  // A failed fetch alone proves nothing: an unresolvable host fails without any policy.
  // The browser reports which directive refused the request, so assert on that.
  const directive = await page.evaluate(() => new Promise<string>(resolve => {
    document.addEventListener("securitypolicyviolation", event => resolve(event.effectiveDirective), { once: true });
    fetch("https://example.invalid/collect", { method: "POST", body: "draft", mode: "no-cors" }).catch(() => {});
    setTimeout(() => resolve("no violation reported"), 3000);
  }));
  expect(directive).toBe("connect-src");
});
