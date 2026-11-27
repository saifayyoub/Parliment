import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoNotice } from "@/components/demo-notice";
import { SourceMeta } from "@/components/source-meta";
import { ValueOrUnpublished } from "@/components/value-or-unpublished";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardText, CardTitle } from "@/components/ui/card";
import { listSittings } from "@/data/repository";
import { Link } from "@/i18n/navigation";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "sittings" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function SittingsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "sittings" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const { q = "" } = await searchParams;
  const { items, isDemo } = await listSittings();

  const needle = q.trim().toLocaleLowerCase();
  const visible = needle
    ? items.filter((item) =>
        [
          item.titleAr,
          item.agendaTextAr,
          item.officialNumber?.toString(),
          item.chamberAr,
          item.chamberFr,
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase()
          .includes(needle),
      )
    : items;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black">{t("title")}</h1>
        <p className="mt-2 text-muted">{t("subtitle")}</p>
      </div>

      <DemoNotice isDemo={isDemo} />

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-white p-4">
        <label className="flex-1 text-sm font-semibold" htmlFor="q">
          {t("searchLabel")}
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder={t("searchPlaceholder")}
            className="mt-2 w-full rounded-lg border border-line px-3 py-2 text-sm font-normal"
          />
        </label>
        <Button type="submit">{t("searchButton")}</Button>
      </form>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-line bg-white p-8 text-center text-muted">{t("empty")}</p>
      ) : (
        <ul className="space-y-4">
          {visible.map((sitting) => (
            <li key={sitting.id}>
              <Card>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <Badge>{locale === "ar" ? sitting.chamberAr : sitting.chamberFr}</Badge>
                  <span>
                    {tc("number")}:{" "}
                    <ValueOrUnpublished value={sitting.officialNumber?.toString()} dir="ltr" />
                  </span>
                  <span>
                    {tc("date")}: <ValueOrUnpublished value={sitting.sittingDate} />
                  </span>
                </div>
                <CardTitle className="mt-3 text-xl">
                  <Link href={`/sittings/${sitting.id}`} className="hover:text-mint">
                    <ValueOrUnpublished value={locale === "ar" ? sitting.titleAr : sitting.titleFr} />
                  </Link>
                </CardTitle>
                <CardText className="mt-2 line-clamp-2">
                  <ValueOrUnpublished value={sitting.agendaTextAr} />
                </CardText>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  <span className="text-muted">{tc("president")}:</span>
                  <ValueOrUnpublished value={sitting.presidingOfficer} className="font-semibold" />
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  {sitting.documents.length === 0 ? (
                    <span className="italic text-muted">{tc("notPublished")}</span>
                  ) : (
                    sitting.documents.map((document) => (
                      <a
                        key={document.sourceUrl}
                        href={document.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-mint hover:underline"
                      >
                        {tc("minutes")} — {document.labelAr} ↗
                      </a>
                    ))
                  )}
                </div>
                <SourceMeta {...sitting} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
