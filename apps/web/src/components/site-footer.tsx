import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function SiteFooter() {
  const t = useTranslations("footer");
  return (
    <footer className="mt-16 border-t border-line bg-white py-6 text-center text-xs text-muted">
      {t("note")} ·{" "}
      <Link href="/admin" rel="nofollow" className="hover:text-mint hover:underline">
        {t("admin")}
      </Link>
    </footer>
  );
}
