import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoNotice } from "@/components/demo-notice";
import { SourceMeta } from "@/components/source-meta";
import { ValueOrUnpublished } from "@/components/value-or-unpublished";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardText, CardTitle } from "@/components/ui/card";
import { listReports } from "@/data/repository";
import { Link } from "@/i18n/navigation";
import { decodeDocumentLabel } from "@/lib/utils";

export const revalidate = 3600;

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "reports" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function ReportsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "reports" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const { q = "" } = await searchParams;
  const { items, isDemo } = await listReports();

  const needle = q.trim().toLocaleLowerCase();
  const visible = needle
    ? items.filter((report) =>
        [
          report.titleAr,
          report.titleFr,
          report.sectionLabelAr,
          report.committeeNameAr,
          report.bill?.billNumberAr,
          report.bill?.titleAr,
          report.bill?.titleFr,
          report.chamberAr,
          report.chamberFr,
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase()
          .includes(needle),
      )
    : items;

  const groups = [
    {
      kind: "committee" as const,
      title: t("committeeTitle"),
      items: visible.filter((report) => report.reportKind === "committee"),
    },
    {
      kind: "activity" as const,
      title: t("activityTitle"),
      items: visible.filter((report) => report.reportKind === "activity"),
    },
    {
      kind: "other" as const,
      title: t("otherTitle"),
      items: visible.filter((report) => report.reportKind === "other"),
    },
  ].filter((group) => group.items.length > 0);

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
        groups.map((group) => (
          <section key={group.kind} className="space-y-4">
            <h2 className="text-2xl font-black">{group.title}</h2>
            <ul className="space-y-4">
              {group.items.map((report) => {
                const heading =
                  locale === "ar"
                    ? report.sectionLabelAr ?? report.titleAr
                    : report.titleFr ?? report.sectionLabelAr ?? report.titleAr;
                return (
                  <li key={report.id}>
                    <Card>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                        <Badge>{tc(`reportKinds.${report.reportKind}`)}</Badge>
                        <Badge>{locale === "ar" ? report.chamberAr : report.chamberFr}</Badge>
                        {report.committeeNameAr ? (
                          <span dir="auto">
                            {tc("committee")}: {report.committeeNameAr}
                          </span>
                        ) : null}
                        {report.sectionLabelAr && report.titleAr ? (
                          <span dir="auto" className="rounded-full border border-line px-2 py-0.5">
                            {report.titleAr}
                          </span>
                        ) : null}
                        <span>
                          {tc("publishedDate")}:{" "}
                          <ValueOrUnpublished value={report.publishedDate} dir="ltr" />
                        </span>
                      </div>
                      <CardTitle className="mt-3 text-xl">
                        <Link href={`/reports/${report.id}`} className="hover:text-mint">
                          <ValueOrUnpublished value={heading} dir="auto" />
                        </Link>
                      </CardTitle>
                      {report.bill ? (
                        <CardText className="mt-2 text-sm">
                          {tc("linkedBill")}:{" "}
                          <Link
                            href={`/bills/${report.bill.id}`}
                            dir="auto"
                            className="font-semibold text-mint hover:underline"
                          >
                            {report.bill.billNumberAr ?? tc("notPublished")} —{" "}
                            {locale === "ar"
                              ? report.bill.titleAr
                              : report.bill.titleFr ?? report.bill.titleAr}
                          </Link>
                        </CardText>
                      ) : (
                        <CardText className="mt-2 text-xs italic text-muted">{tc("notLinked")}</CardText>
                      )}
                      <div className="mt-3 text-sm">
                        {report.document ? (
                          <a
                            href={report.document.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            dir="auto"
                            className="font-semibold text-mint hover:underline"
                          >
                            {tc("reportDocument")} —{" "}
                            {decodeDocumentLabel(
                              locale === "ar" ? report.document.labelAr : report.document.labelFr,
                            )}{" "}
                            ↗
                          </a>
                        ) : (
                          <span className="italic text-muted">{tc("notPublished")}</span>
                        )}
                      </div>
                      <SourceMeta {...report} />
                    </Card>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
