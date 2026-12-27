import { describe, expect, it } from "vitest";
import { ASSETS, PAGES, findProblems } from "../scripts/check-production.mjs";
import { SITE_PATHS } from "../src/lib/site";

const expected = [
  { key: "Content-Security-Policy", value: "default-src 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
];
const good = {
  status: 200,
  headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'self'", "x-frame-options": "DENY" },
  body: "<html><head><title>Simulator — The Knowledge Spiral Lab</title></head></html>",
};
const page = { path: "/simulator", title: "Simulator" };

describe("production check", () => {
  it("covers every page of the site and the files previews and crawlers fetch", () => {
    expect(PAGES.map((target) => target.path)).toEqual([...SITE_PATHS]);
    expect(ASSETS.map((target) => target.path)).toEqual(["/sitemap.xml", "/robots.txt", "/share-image.png"]);
  });

  it("passes a page that answers 200 with its title and every expected header", () => {
    expect(findProblems(page, good, expected)).toEqual([]);
  });

  it("reports a wrong status, a missing header and a changed header", () => {
    expect(findProblems(page, { ...good, status: 503 }, expected)).toEqual(["status 503, expected 200"]);
    const withoutFrameOptions: Record<string, string> = { ...good.headers };
    delete withoutFrameOptions["x-frame-options"];
    expect(findProblems(page, { ...good, headers: withoutFrameOptions }, expected)).toEqual(["missing header X-Frame-Options"]);
    const weakened = { ...good.headers, "content-security-policy": "default-src *" };
    expect(findProblems(page, { ...good, headers: weakened }, expected)).toEqual([`header Content-Security-Policy is "default-src *", expected "default-src 'self'"`]);
  });

  it("reports a page that is not this site's page", () => {
    expect(findProblems(page, { ...good, body: "<title>Login required</title>" }, expected)).toEqual([`title is "Login required", expected it to contain "Simulator"`]);
    expect(findProblems(page, { ...good, body: "" }, expected)).toEqual(["no <title> in the page"]);
    expect(findProblems(page, { ...good, headers: { ...good.headers, "content-type": "application/json" } }, expected)).toContain(`content-type is "application/json", expected text/html`);
    expect(findProblems(page, { ...good, headers: { ...good.headers, "x-powered-by": "Next.js" } }, expected)).toEqual(["x-powered-by header is present"]);
  });

  it("checks an asset's type without looking for a title, and shortens what it quotes", () => {
    const image = { path: "/share-image.png", type: "image/png" };
    expect(findProblems(image, { status: 200, headers: { ...good.headers, "content-type": "image/png" } }, expected)).toEqual([]);
    expect(findProblems(image, { ...good }, expected)).toEqual([`content-type is "text/html; charset=utf-8", expected image/png`]);
    const [problem] = findProblems(page, { ...good, body: `<title>${"x".repeat(5000)}</title>` }, expected);
    expect(problem.length).toBeLessThan(300);
  });
});
