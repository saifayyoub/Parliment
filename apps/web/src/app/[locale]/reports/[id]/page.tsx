import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoNotice } from "@/components/demo-notice";
import { SourceMeta } from "@/components/source-meta";
import { ValueOrUnpublished } from "@/components/value-or-unpublished";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getReport } from "@/data/repository";
import { Link } from "@/i18n/navigation";
import { decodeDocumentLabel } from "@/lib/utils";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const report = await getReport(id);
  const t = await getTranslations({ locale, namespace: "reports" });
  return {
    title: report?.titleAr ?? report?.sectionLabelAr ?? t("detailTitle"),
  };
}

export default async function ReportDetailPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "reports" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const report = await getReport(id);
  if (!report) notFound();

  const heading =
    locale === "ar"
      ? report.sectionLabelAr ?? report.titleAr
      : report.titleFr ?? report.sectionLabelAr ?? report.titleAr;
  const fields: Array<{ label: string; value: string | null; ltr?: boolean }> = [
    { label: tc("reportKind"), value: tc(`reportKinds.${report.reportKind}`) },
    { label: tc("chamber"), value: locale === "ar" ? report.chamberAr : report.chamberFr },
    { label: tc("committee"), value: report.committeeNameAr },
    { label: tc("section"), value: report.sectionLabelAr },
    { label: tc("publishedDate"), value: report.publishedDate, ltr: true },
    { label: "العنوان بالعربية", value: report.titleAr },
    { label: "Titre en français", value: report.titleFr },
  ];

  return (
    <div className="space-y-6">
      <Link href="/reports" className="text-sm font-semibold text-mint hover:underline">
        ← {tc("back")}
      </Link>
      <div>
        <Badge>{tc(`reportKinds.${report.reportKind}`)}</Badge>
        <h1 className="mt-3 text-3xl font-black">
          <ValueOrUnpublished value={heading} dir="auto" />
        </h1>
      </div>

      <DemoNotice isDemo={report.isDemo} />

      <Card>
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.label} className="border-b border-line pb-3 last:border-b-0">
              <dt className="text-xs font-semibold text-muted">{field.label}</dt>
              <dd className="mt-1 text-sm leading-7">
                <ValueOrUnpublished value={field.value} dir={field.ltr ? "ltr" : "auto"} />
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 border-t border-line pt-4">
          <h2 className="text-sm font-black">{tc("linkedBill")}</h2>
          {report.bill ? (
            <Link
              href={`/bills/${report.bill.id}`}
              dir="auto"
              className="mt-2 inline-flex flex-wrap items-center gap-2 text-sm font-semibold text-mint hover:underline"
            >
              <span className="rounded-full border border-line px-2 py-0.5 text-xs">
                {report.bill.billNumberAr ?? tc("notPublished")}
              </span>
              <span>
                {locale === "ar"
                  ? report.bill.titleAr
                  : report.bill.titleFr ?? report.bill.titleAr}
              </span>
            </Link>
          ) : (
            <p className="mt-2 text-sm italic text-muted">{tc("notLinked")}</p>
          )}
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <h2 className="text-sm font-black">{t("relatedDocuments")}</h2>
          {report.document ? (
            <a
              href={report.document.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              dir="auto"
              className="mt-2 inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-3 text-sm font-semibold text-mint hover:border-mint"
            >
              {decodeDocumentLabel(locale === "ar" ? report.document.labelAr : report.document.labelFr)} ↗
            </a>
          ) : (
            <p className="mt-2 text-sm italic text-muted">{tc("notPublished")}</p>
          )}
        </div>

        <SourceMeta {...report} />
      </Card>
    </div>
  );
}
