import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoNotice } from "@/components/demo-notice";
import { SourceMeta } from "@/components/source-meta";
import { ValueOrUnpublished } from "@/components/value-or-unpublished";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { listGazetteIssues } from "@/data/repository";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "gazette" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function GazettePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "gazette" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const { items, isDemo } = await listGazetteIssues();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black">{t("title")}</h1>
        <p className="mt-2 text-muted">{t("subtitle")}</p>
      </div>

      <DemoNotice isDemo={isDemo} />

      {items.length === 0 ? (
        <p className="rounded-xl border border-line bg-white p-8 text-center text-muted">{t("empty")}</p>
      ) : (
        <ul className="space-y-4">
          {items.map((issue) => (
            <li key={issue.id}>
              <Card>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <Badge>{locale === "ar" ? issue.chamberAr : issue.chamberFr}</Badge>
                  <span>
                    {tc("issueNumber")}:{" "}
                    <ValueOrUnpublished value={issue.issueNumber.toString()} dir="ltr" />
                  </span>
                  <span>
                    {tc("publishedDate")}:{" "}
                    <ValueOrUnpublished value={issue.publishedDate} dir="ltr" />
                  </span>
                </div>
                <CardTitle className="mt-3">
                  {isDemo ? tc("indexExcerpt") : tc("index")}
                </CardTitle>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-7 text-muted">
                  <ValueOrUnpublished value={issue.indexTextAr} />
                </pre>
                <div className="mt-3 text-sm">
                  {issue.document ? (
                    <a
                      href={issue.document.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-mint hover:underline"
                    >
                      {issue.document.labelAr} ↗
                    </a>
                  ) : (
                    <span className="italic text-muted">{tc("notPublished")}</span>
                  )}
                </div>
                <SourceMeta {...issue} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
