import { useTranslations } from "next-intl";

export function SiteFooter() {
  const t = useTranslations("footer");
  return (
    <footer className="mt-16 border-t border-line bg-white py-6 text-center text-xs text-muted">
      {t("note")}
    </footer>
  );
}
