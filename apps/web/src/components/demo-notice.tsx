"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";

export function DemoNotice({ isDemo }: { isDemo: boolean }) {
  const t = useTranslations("common");
  if (!isDemo) return null;
  return (
    <div className="mb-6 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      <Info className="mt-0.5 shrink-0" size={16} aria-hidden="true" />
      <div>
        <strong className="block">{t("sampleData")}</strong>
        <span>{t("sampleNotice")}</span>
      </div>
    </div>
  );
}
