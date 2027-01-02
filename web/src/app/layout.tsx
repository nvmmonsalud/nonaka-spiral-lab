import type { Metadata } from "next";
import { WorkshopSessionProvider } from "@/components/WorkshopSession";
import { SHARE_IMAGE, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const title = "The Knowledge Spiral Lab — SECI × AI";
const description =
  "An interactive simulation of Nonaka & Takeuchi's SECI model extended with tacit machine knowledge. Build the spiral, not the answer.";

// Defaults for any page that sets nothing of its own (the not-found page). Each
// real page calls pageMetadata, which also gives it its own canonical address.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  applicationName: SITE_NAME,
  keywords: [
    "SECI model",
    "Nonaka",
    "Takeuchi",
    "knowledge creation",
    "tacit knowledge",
    "LLM",
    "agentic AI",
    "knowledge management",
    "ba",
  ],
  openGraph: { title, description, siteName: SITE_NAME, type: "website", locale: "en_US", alternateLocale: ["ja_JP"], images: [SHARE_IMAGE] },
  twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <WorkshopSessionProvider>{children}</WorkshopSessionProvider>
      </body>
    </html>
  );
}
