import { expect, test } from "@playwright/test";

const pages = [
  { path: "/", title: /Knowledge Spiral Lab/ },
  { path: "/simulator", title: /^Simulator/ },
  { path: "/workshop", title: /^Manual knowledge transfer/ },
  { path: "/research", title: /^Research/ },
];

for (const { path, title } of pages) {
  test(`${path} has its own title, canonical address and link preview`, async ({ page }) => {
    // A shared simulator link carries levers, a seed and a language; the canonical address carries none.
    await page.goto(path === "/simulator" ? "/simulator?humans=3&seed=9&lang=ja" : path);
    await expect(page).toHaveTitle(title);
    const attribute = (selector: string, name: string) => page.locator(selector).getAttribute(name);

    const canonical = new URL((await attribute('link[rel="canonical"]', "href"))!);
    expect(canonical.pathname).toBe(path);
    expect(canonical.search).toBe("");
    expect(new URL((await attribute('meta[property="og:url"]', "content"))!).href).toBe(canonical.href);
    expect(await attribute('meta[property="og:title"]', "content")).toMatch(title);
    expect(await attribute('meta[property="og:description"]', "content")).toBe(await attribute('meta[name="description"]', "content"));
    expect(await attribute('meta[name="twitter:card"]', "content")).toBe("summary_large_image");
    expect(await attribute('meta[property="og:image:alt"]', "content")).toContain("Knowledge Spiral Lab");
    expect(await attribute('meta[property="og:image:width"]', "content")).toBe("1200");
    expect(await attribute('meta[property="og:image:height"]', "content")).toBe("630");

    // The preview image is an absolute address on the same site as the canonical link, and it is really served.
    const image = new URL((await attribute('meta[property="og:image"]', "content"))!);
    expect(image.origin).toBe(canonical.origin);
    const response = await page.request.get(image.pathname + image.search);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  });
}

test("the sitemap lists the four pages and robots.txt points to it", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const locations = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
  expect(locations).toEqual(["/", "/simulator", "/workshop", "/research"]);

  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const text = await robots.text();
  expect(text).toMatch(/User-Agent: \*\s+Allow: \//i);
  expect(text).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);
});

test("the research page links every case and every figure to a source", async ({ page }) => {
  await page.goto("/research");
  const repo = "https://github.com/nvmmonsalud/nonaka-spiral-lab/blob/main";
  for (const [name, href] of [["the paper", `${repo}/results/paper.md`], ["the seven case studies", `${repo}/results/case-studies.md`], ["the source list", `${repo}/research/sources.md`]]) {
    await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }

  const cards = page.locator(".card").filter({ hasText: "Source:" });
  await expect(cards).toHaveCount(7);
  for (let i = 0; i < 7; i++) {
    const card = cards.nth(i);
    await expect(card.getByRole("link", { name: `case study ${i + 1}`, exact: true })).toHaveAttribute("href", `${repo}/results/case-studies.md`);
    // Every link out of a card is an absolute https address that opens without handing over the opener.
    for (const link of await card.getByRole("link").all()) {
      expect(await link.getAttribute("href")).toMatch(/^https:\/\//);
      expect(await link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  }

  // Each figure sits in the same card as the source that reports it, with who reported it.
  for (const [figure, who, href] of [
    ["39%", "7 of an agent's first 18", "https://arxiv.org/abs/2607.13091"],
    ["5×", "vendor-reported", "https://atlan.com/know/ai-agent/agent-context-layer-vs-knowledge-base"],
    ["6.1%", "self-reported", "https://blog.khanacademy.org/how-khan-academy-is-building-a-better-ai-tutor-our-most-recent-learnings"],
  ]) {
    const card = cards.filter({ hasText: figure });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(who);
    await expect(card.locator(`a[href="${href}"]`)).toHaveCount(1);
  }

  // Long source labels wrap on a phone instead of pushing the page sideways.
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
