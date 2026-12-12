import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const paths = [
  "",
  "/sittings",
  "/questions",
  "/bills",
  "/reports",
  "/gazette",
  "/guide",
  "/guide/glossary",
  "/search",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return routing.locales.flatMap((locale) =>
    paths.map((path) => ({
      url: `${siteUrl}/${locale}${path}`,
      lastModified: new Date(),
      alternates: {
        languages: Object.fromEntries(
          routing.locales.map((alternate) => [alternate, `${siteUrl}/${alternate}${path}`]),
        ),
      },
    })),
  );
}
