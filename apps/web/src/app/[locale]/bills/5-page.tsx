import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoNotice } from "@/components/demo-notice";
import { SourceMeta } from "@/components/source-meta";
import { ValueOrUnpublished } from "@/components/value-or-unpublished";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardText, CardTitle } from "@/components/ui/card";
import { listBills } from "@/data/repository";
import { findBillExplanation } from "@/content/bill-explanations";
import { Link } from "@/i18n/navigation";
import { decodeDocumentLabel } from "@/lib/utils";

export const revalidate = 3600;

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "bills" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function BillsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "bills" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const { q = "" } = await searchParams;
  const { items, isDemo } = await listBills();

  const needle = q.trim().toLocaleLowerCase();
  const visible = needle
    ? items.filter((bill) =>
        [
          bill.billNumberAr,
          bill.titleAr,
          bill.titleFr,
          bill.origin,
          bill.stageLabelAr,
          bill.chamberAr,
          bill.chamberFr,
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
          {visible.map((bill) => {
            const title = locale === "ar" ? bill.titleAr : bill.titleFr ?? bill.titleAr;
            const explanation = findBillExplanation(bill);
            return (
              <li key={bill.id}>
                <Card>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge>{locale === "ar" ? bill.chamberAr : bill.chamberFr}</Badge>
                    <span>
                      {tc("billNumber")}:{" "}
                      <ValueOrUnpublished value={bill.billNumberAr} dir="ltr" />
                    </span>
                    <span>
                      {tc("stage")}: <ValueOrUnpublished value={bill.stageLabelAr} dir="auto" />
                    </span>
                  </div>
                  <CardTitle className="mt-3 text-xl">
                    <Link href={`/bills/${bill.id}`} className="hover:text-mint">
                      <ValueOrUnpublished value={title} dir="auto" />
                    </Link>
                  </CardTitle>
                  {explanation ? (
                    <p dir="rtl" className="mt-2 text-right text-sm leading-7 text-ink/80">
                      <span className="font-semibold text-muted">
                        {t("explain.listSummaryLabel")}{" "}
                      </span>
                      {explanation.summary}
                    </p>
                  ) : null}
                  <CardText className="mt-2">
                    <span className="text-xs font-semibold text-muted">{tc("origin")}: </span>
                    <ValueOrUnpublished value={bill.origin} dir="auto" />
                  </CardText>
                  <div className="mt-3 flex flex-wrap gap-3 text-sm">
                    {bill.documents.length === 0 ? (
                      <span className="italic text-muted">
                        {tc("documents")}: {tc("notPublished")}
                      </span>
                    ) : (
                      bill.documents.map((document) => (
                        <a
                          key={document.sourceUrl}
                          href={document.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          dir="auto"
                          className="font-semibold text-mint hover:underline"
                        >
                          {tc("billDocument")} —{" "}
                          {decodeDocumentLabel(
                            locale === "ar" ? document.labelAr : document.labelFr,
                          )}{" "}
                          ↗
                        </a>
                      ))
                    )}
                  </div>
                  <SourceMeta {...bill} />
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
