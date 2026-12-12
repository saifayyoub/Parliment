import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { glossary } from "@/content/guide";

export const revalidate = 86400;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "guide" });
  return { title: t("glossaryTitle"), description: t("glossarySubtitle") };
}

export default async function GlossaryPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "guide" });
  const isFr = locale !== "ar";

  return (
    <div className="space-y-8">
      <div>
        <Link href="/guide" className="text-sm font-semibold text-mint hover:underline">
          ← {t("backToGuide")}
        </Link>
        <Badge className="mt-4">{t("kicker")}</Badge>
        <h1 className="mt-3 text-3xl font-black">{t("glossaryTitle")}</h1>
        <p className="mt-2 max-w-3xl leading-8 text-muted">{t("glossarySubtitle")}</p>
        {isFr ? (
          <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            {t("frNotice")}
          </p>
        ) : null}
      </div>

      <dl dir="rtl" className="grid gap-4 text-right md:grid-cols-2">
        {glossary.map((entry) => (
          <div key={entry.term} className="rounded-xl border border-line bg-white p-5">
            <dt className="text-lg font-black text-ink">{entry.term}</dt>
            <dd className="mt-2 text-sm leading-7 text-muted">{entry.definition}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
