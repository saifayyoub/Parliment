import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui/card";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <Card className="mx-auto max-w-xl text-center">
      <h1 className="text-2xl font-black">{t("title")}</h1>
      <p className="mt-2 text-muted">{t("text")}</p>
      <Link
        href="/"
        className="mt-5 inline-block rounded-lg bg-mint px-4 py-2 text-sm font-semibold text-white hover:bg-ink"
      >
        {t("home")}
      </Link>
    </Card>
  );
}
