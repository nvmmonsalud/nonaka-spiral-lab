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
