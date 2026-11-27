import { ExternalLink } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { SourceMeta as SourceMetaType } from "@/data/types";

export function SourceMeta({ sourceUrl, fetchedAt, sha256 }: SourceMetaType) {
  const t = useTranslations("common");
  const locale = useLocale();
  const formatted = fetchedAt
    ? new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(fetchedAt))
    : t("notPublished");

  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-3 text-xs text-muted">
      <a
        href={sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 font-semibold text-mint hover:underline"
      >
        {t("officialSource")}
        <ExternalLink aria-hidden="true" size={13} />
      </a>
      <span>
        {t("fetchedAt")}: <time dateTime={fetchedAt}>{formatted}</time>
      </span>
      {sha256 ? <span dir="ltr">sha256: {sha256.slice(0, 12)}…</span> : null}
    </div>
  );
}
