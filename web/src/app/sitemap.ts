import type { MetadataRoute } from "next";
import { SITE_PATHS, SITE_URL } from "../lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return SITE_PATHS.map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}`, changeFrequency: "monthly", priority: path === "/" ? 1 : 0.8 }));
}
