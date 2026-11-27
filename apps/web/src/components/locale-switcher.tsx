"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

export function LocaleSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="flex gap-1 rounded-full border border-line bg-white p-0.5 text-xs font-bold">
      {routing.locales.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => router.replace(pathname, { locale: option as Locale })}
          className={`rounded-full px-2.5 py-1 transition-colors ${
            locale === option ? "bg-mint text-white" : "text-muted hover:text-mint"
          }`}
          aria-pressed={locale === option}
          lang={option}
        >
          {option === "ar" ? "العربية" : "Français"}
        </button>
      ))}
    </div>
  );
}
