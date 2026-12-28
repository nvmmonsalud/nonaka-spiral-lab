// Checks a deployed copy of the site: every page answers, renders its own title
// and carries the response headers that next.config.ts defines.
//
//   node scripts/check-production.mjs https://nonaka-spiral-lab.vercel.app
//
// It needs no dependencies and no credentials. It only makes GET requests.
// The expected headers are read from next.config.ts itself, so this cannot drift
// from the policy the browser tests check against a local build.

/** Each page and a phrase its <title> must contain. */
export const PAGES = [
  { path: "/", title: "Knowledge Spiral Lab" },
  { path: "/simulator", title: "Simulator" },
  { path: "/workshop", title: "Manual knowledge transfer" },
  { path: "/research", title: "Research" },
];

/** Files that link previews and search engines fetch, with the type each must be served as. */
export const ASSETS = [
  { path: "/sitemap.xml", type: "xml" },
  { path: "/robots.txt", type: "text/plain" },
  { path: "/share-image.png", type: "image/png" },
];

/** A value from the network, shortened so a broken response cannot flood the report. */
const shown = (value) => {
  const text = String(value);
  return text.length > 200 ? `${text.slice(0, 200)}...` : text;
};

/**
 * Compares one response with what it should be. Returns a list of problems, empty when there are none.
 *
 * @param {{ path: string, title?: string, type?: string }} target
 * @param {{ status: number, headers: Record<string, string>, body?: string }} response header names in lower case
 * @param {{ key: string, value: string }[]} expectedHeaders
 */
export function findProblems(target, response, expectedHeaders) {
  const problems = [];
  if (response.status !== 200) problems.push(`status ${response.status}, expected 200`);
  for (const { key, value } of expectedHeaders) {
    const actual = response.headers[key.toLowerCase()];
    if (actual === undefined) problems.push(`missing header ${key}`);
    else if (actual !== value) problems.push(`header ${key} is "${shown(actual)}", expected "${shown(value)}"`);
  }
  if ("x-powered-by" in response.headers) problems.push("x-powered-by header is present");
  const contentType = response.headers["content-type"] ?? "";
  if (target.type && !contentType.includes(target.type)) problems.push(`content-type is "${shown(contentType)}", expected ${target.type}`);
  if (target.title !== undefined) {
    if (!contentType.includes("text/html")) problems.push(`content-type is "${shown(contentType)}", expected text/html`);
    const title = /<title>([^<]*)<\/title>/.exec(response.body ?? "")?.[1];
    if (title === undefined) problems.push("no <title> in the page");
    else if (!title.includes(target.title)) problems.push(`title is "${shown(title)}", expected it to contain "${target.title}"`);
  }
  return problems;
}

/** The headers next.config.ts sends in production, as { key, value } pairs. */
export async function readExpectedHeaders() {
  // next.config.ts decides between its development and production policy when it is loaded.
  process.env.NODE_ENV = "production";
  const { default: config } = await import("../next.config.ts");
  const rules = await config.headers();
  return rules.flatMap((rule) => rule.headers);
}

async function fetchOnce(url) {
  const response = await fetch(url, { redirect: "follow", headers: { "user-agent": "spiral-lab-production-check" }, signal: AbortSignal.timeout(20_000) });
  const headers = Object.fromEntries([...response.headers].map(([key, value]) => [key.toLowerCase(), value]));
  return { status: response.status, headers, body: await response.text() };
}

/** Checks every page and asset under `base`. A deployment can take a moment to reach its address, so a failing URL is tried again. */
export async function checkSite(base, { attempts = 3, waitMs = 10_000, expectedHeaders } = {}) {
  const expected = expectedHeaders ?? (await readExpectedHeaders());
  const failures = [];
  for (const target of [...PAGES, ...ASSETS]) {
    let problems = [];
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        problems = findProblems(target, await fetchOnce(new URL(target.path, base)), expected);
      } catch (error) {
        problems = [`request failed: ${shown(error instanceof Error ? error.message : error)}`];
      }
      if (problems.length === 0 || attempt === attempts) break;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    console.log(`${problems.length === 0 ? "ok  " : "FAIL"} ${target.path}`);
    for (const problem of problems) console.log(`       ${problem}`);
    if (problems.length > 0) failures.push({ path: target.path, problems });
  }
  return failures;
}

if (import.meta.url === new URL(process.argv[1] ?? "", "file:").href) {
  const base = process.argv[2];
  if (!base || !/^https?:\/\//.test(base)) {
    console.error("Usage: node scripts/check-production.mjs https://your-deployment.example");
    process.exit(2);
  }
  const failures = await checkSite(base);
  console.log(failures.length === 0 ? `\nAll ${PAGES.length + ASSETS.length} checks passed for ${base}` : `\n${failures.length} of ${PAGES.length + ASSETS.length} checks failed for ${base}`);
  process.exit(failures.length === 0 ? 0 : 1);
}
