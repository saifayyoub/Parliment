import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoNotice } from "@/components/demo-notice";
import { SourceMeta } from "@/components/source-meta";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { searchRecords } from "@/data/repository";
import { Link } from "@/i18n/navigation";

export const revalidate = 3600;

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "search" });
  return { title: t("title") };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "search" });
  const { q = "" } = await searchParams;
  const { items, isDemo } = await searchRecords(q);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-black">{t("title")}</h1>

      <DemoNotice isDemo={isDemo && Boolean(q)} />

      <form method="get" className="flex flex-wrap gap-3 rounded-xl border border-line bg-white p-4">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t("placeholder")}
          className="min-w-0 flex-1 rounded-lg border border-line px-3 py-2 text-sm"
        />
        <Button type="submit">{t("button")}</Button>
      </form>

      {q && items.length > 0 ? (
        <div>
          <p className="mb-3 text-sm text-muted">
            {items.length} {t("results")}
          </p>
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={`${item.type}-${item.id}`}>
                <Card className="py-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-semibold text-mint">
                        {t(`types.${item.type}`)}
                      </span>
                      <p className="mt-1 text-sm font-semibold">
                        {locale === "ar" ? item.labelAr : item.labelFr}
                      </p>
                    </div>
                    <Link
                      href={item.hrefSuffix}
                      className="text-xs font-bold text-mint hover:underline"
                    >
                      {t("button")} ↗
                    </Link>
                  </div>
                  <SourceMeta sourceUrl={item.sourceUrl} fetchedAt={item.fetchedAt} />
                </Card>
              </li>
            ))}
          </ul>
        </div>
      ) : q ? (
        <p className="rounded-xl border border-line bg-white p-8 text-center text-muted">{t("empty")}</p>
      ) : null}
    </div>
  );
}
