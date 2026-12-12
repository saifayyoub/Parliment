import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoNotice } from "@/components/demo-notice";
import { SourceMeta } from "@/components/source-meta";
import { ValueOrUnpublished } from "@/components/value-or-unpublished";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getBill } from "@/data/repository";
import { findBillExplanation } from "@/content/bill-explanations";
import { Link } from "@/i18n/navigation";
import { decodeDocumentLabel } from "@/lib/utils";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const bill = await getBill(id);
  const t = await getTranslations({ locale, namespace: "bills" });
  return {
    title: bill?.titleAr ?? bill?.billNumberAr ?? t("detailTitle"),
  };
}

export default async function BillDetailPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "bills" });
  const te = await getTranslations({ locale, namespace: "bills.explain" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const bill = await getBill(id);
  if (!bill) notFound();
  const explanation = findBillExplanation(bill);

  const heading =
    locale === "ar" ? bill.titleAr : bill.titleFr ?? bill.titleAr;
  const fields: Array<{ label: string; value: string | null; ltr?: boolean }> = [
    { label: tc("billNumber"), value: bill.billNumberAr, ltr: true },
    { label: tc("chamber"), value: locale === "ar" ? bill.chamberAr : bill.chamberFr },
    { label: tc("origin"), value: bill.origin },
    { label: tc("stage"), value: bill.stageLabelAr },
    { label: "العنوان بالعربية", value: bill.titleAr },
    { label: "Titre en français", value: bill.titleFr },
  ];

  return (
    <div className="space-y-6">
      <Link href="/bills" className="text-sm font-semibold text-mint hover:underline">
        ← {tc("back")}
      </Link>
      <div>
        <Badge>{t("detailTitle")}</Badge>
        <h1 className="mt-3 text-3xl font-black">
          <ValueOrUnpublished value={heading} dir="auto" />
        </h1>
      </div>

      <DemoNotice isDemo={bill.isDemo} />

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
        <SourceMeta {...bill} />
      </Card>

      {explanation ? (
        <section className="rounded-xl border-2 border-mint/30 bg-mint-soft/40 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-mint text-white">{te("badge")}</Badge>
            <span className="text-xs font-semibold text-muted">{te("byline")}</span>
          </div>
          <div dir="rtl" className="mt-4 space-y-4 text-right">
            <p className="text-lg font-black leading-8">{explanation.summary}</p>
            <dl className="space-y-3">
              {[
                { label: te("whatItChanges"), value: explanation.whatItChanges },
                { label: te("whoItAffects"), value: explanation.whoItAffects },
                { label: te("whyItMatters"), value: explanation.whyItMatters },
                ...(explanation.watchFor
                  ? [{ label: te("watchFor"), value: explanation.watchFor }]
                  : []),
              ].map((row) => (
                <div key={row.label}>
                  <dt className="text-xs font-semibold text-muted">{row.label}</dt>
                  <dd className="mt-1 text-sm leading-8">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="mt-4 text-xs text-muted">
            {te("official")}:{" "}
            <a
              href={bill.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-mint hover:underline"
            >
              {tc("viewOriginal")} ↗
            </a>
          </p>
        </section>
      ) : null}

      <section>
        <h2 className="mb-3 text-xl font-black">{t("relatedDocuments")}</h2>
        {bill.documents.length === 0 ? (
          <p className="italic text-muted">{tc("notPublished")}</p>
        ) : (
          <ul className="space-y-2">
            {bill.documents.map((document) => (
              <li key={document.sourceUrl}>
                <a
                  href={document.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="auto"
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-3 text-sm font-semibold text-mint hover:border-mint"
                >
                  {tc("billDocument")} —{" "}
                  {decodeDocumentLabel(locale === "ar" ? document.labelAr : document.labelFr)} ↗
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {bill.reports.length > 0 ? (
        <section>
          <h2 className="mb-3 text-xl font-black">{t("relatedReports")}</h2>
          <ul className="space-y-2">
            {bill.reports.map((report) => {
              const reportHeading =
                locale === "ar"
                  ? report.sectionLabelAr ?? report.titleAr
                  : report.titleFr ?? report.sectionLabelAr ?? report.titleAr;
              return (
                <li key={report.id}>
                  <Link
                    href={`/reports/${report.id}`}
                    className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-white px-4 py-3 text-sm font-semibold hover:border-mint"
                  >
                    <Badge>{tc(`reportKinds.${report.reportKind}`)}</Badge>
                    <span>
                      <ValueOrUnpublished value={reportHeading} dir="auto" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
