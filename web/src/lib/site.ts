import type { Metadata } from "next";

const FALLBACK_URL = "https://nonaka-spiral-lab.vercel.app";

/**
 * The public address of this deployment, without a trailing slash. Canonical
 * links, the sitemap and link-preview images are built from it.
 *
 * `SITE_URL` wins when set. Otherwise Vercel's own production-domain variable is
 * used, so a fork deployed there points at itself and a preview deployment points
 * at production, not at its own throwaway address. Neither is a secret, and both
 * are read at build time only: nothing here reaches the browser as configuration.
 */
export function resolveSiteUrl(env: Record<string, string | undefined> = process.env): string {
  const candidates = [env.SITE_URL, env.VERCEL_PROJECT_PRODUCTION_URL && `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
    } catch {
      // Not an address: fall through to the next candidate.
    }
  }
  return FALLBACK_URL;
}

export const SITE_URL = resolveSiteUrl();
export const SITE_NAME = "The Knowledge Spiral Lab";

/**
 * The 1200x630 image link previews show, served from `public/`. Its source is
 * `docs/share-image/share-image.html`. It is named on every page explicitly: an
 * image set by file convention is dropped from any page that sets its own
 * `openGraph`, which every page here does.
 */
export const SHARE_IMAGE = {
  url: "/share-image.png",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "The Knowledge Spiral Lab: build the spiral, not the answer. A four-quadrant SECI diagram with knowledge particles.",
} as const;

/** The four pages, in the order the sitemap lists them. */
export const SITE_PATHS = ["/", "/simulator", "/workshop", "/research"] as const;
export type SitePath = (typeof SITE_PATHS)[number];

/**
 * One page's title and description, repeated for search results and link previews.
 *
 * Next.js replaces `openGraph` and `twitter` wholesale when a page sets them, so
 * every page builds the full set here instead of relying on the layout's. The
 * canonical address has no query string: every shared simulator link, whatever
 * its levers, seed and language, is the same page.
 */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: SitePath }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: SITE_NAME, type: "website", locale: "en_US", alternateLocale: ["ja_JP"], images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
  };
}
