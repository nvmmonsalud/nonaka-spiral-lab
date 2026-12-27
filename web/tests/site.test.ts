import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";
import { pageMetadata, resolveSiteUrl, SHARE_IMAGE, SITE_PATHS, SITE_URL } from "../src/lib/site";

describe("site address", () => {
  const fallback = "https://nonaka-spiral-lab.vercel.app";

  it("prefers SITE_URL, then Vercel's production domain, then the public site", () => {
    expect(resolveSiteUrl({})).toBe(fallback);
    expect(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "fork.example.app" })).toBe("https://fork.example.app");
    expect(resolveSiteUrl({ SITE_URL: "https://lab.example.org", VERCEL_PROJECT_PRODUCTION_URL: "fork.example.app" })).toBe("https://lab.example.org");
  });

  it("keeps only the origin and ignores values that are not web addresses", () => {
    expect(resolveSiteUrl({ SITE_URL: "https://lab.example.org/path/?q=1#top" })).toBe("https://lab.example.org");
    for (const bad of ["", "not a url", "javascript:alert(1)", "ftp://example.org"]) {
      expect(resolveSiteUrl({ SITE_URL: bad }), bad).toBe(fallback);
      expect(resolveSiteUrl({ SITE_URL: bad, VERCEL_PROJECT_PRODUCTION_URL: "fork.example.app" }), bad).toBe("https://fork.example.app");
    }
  });
});

describe("page metadata", () => {
  it("gives a page one canonical address and a complete link preview", () => {
    const meta = pageMetadata({ title: "T", description: "D", path: "/simulator" });
    expect(meta.alternates).toEqual({ canonical: "/simulator" });
    expect(meta.openGraph).toMatchObject({ title: "T", description: "D", url: "/simulator", type: "website" });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image", title: "T", description: "D", images: [SHARE_IMAGE] });
    expect(meta.openGraph).toMatchObject({ images: [SHARE_IMAGE] });
  });

  it("points at a share image that exists in public/ with the declared size", () => {
    const file = readFileSync(new URL(`../public${SHARE_IMAGE.url}`, import.meta.url));
    // PNG signature, then the IHDR chunk: width and height as big-endian integers at bytes 16 and 20.
    expect(file.subarray(1, 4).toString("latin1")).toBe("PNG");
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([SHARE_IMAGE.width, SHARE_IMAGE.height]);
    expect(file.length).toBeLessThan(300_000);
  });
});

describe("sitemap and robots", () => {
  it("lists each page once, without query strings, on the site's own address", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual([SITE_URL, `${SITE_URL}/simulator`, `${SITE_URL}/workshop`, `${SITE_URL}/research`]);
    expect(urls).toHaveLength(SITE_PATHS.length);
    for (const url of urls) expect(url).not.toMatch(/[?#]|\/$/);
  });

  it("allows crawling and points to the sitemap", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml` });
  });
});
