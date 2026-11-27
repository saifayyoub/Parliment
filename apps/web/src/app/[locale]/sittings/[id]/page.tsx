import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SourceMeta } from "@/components/source-meta";
import { ValueOrUnpublished } from "@/components/value-or-unpublished";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getSitting } from "@/data/repository";
import { Link } from "@/i18n/navigation";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const sitting = await getSitting(id);
  const t = await getTranslations({ locale, namespace: "sittings" });
  return { title: sitting?.titleAr ?? sitting?.officialNumber?.toString() ?? t("detailTitle") };
}

export default async function SittingDetailPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "sittings" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const sitting = await getSitting(id);
  if (!sitting) notFound();

  const fields: Array<{ label: string; value: string | null; ltr?: boolean }> = [
    { label: tc("number"), value: sitting.officialNumber?.toString() ?? null, ltr: true },
    { label: tc("chamber"), value: locale === "ar" ? sitting.chamberAr : sitting.chamberFr },
    { label: "الولاية التشريعية", value: sitting.legislatureAr },
    { label: "السنة التشريعية", value: sitting.legislativeYearAr },
    { label: "الدورة التشريعية", value: sitting.sessionAr },
    { label: tc("date"), value: sitting.sittingDate, ltr: true },
    { label: tc("president"), value: sitting.presidingOfficer },
    { label: "أمين الجلسة", value: sitting.secretary },
    { label: tc("agenda"), value: sitting.agendaTextAr },
    { label: "نتيجة التصويت", value: sitting.voteResult },
  ];

  return (
    <div className="space-y-6">
      <Link href="/sittings" className="text-sm font-semibold text-mint hover:underline">
        ← {tc("back")}
      </Link>
      <div>
        <Badge>{t("detailTitle")}</Badge>
        <h1 className="mt-3 text-3xl font-black">
          <ValueOrUnpublished value={locale === "ar" ? sitting.titleAr : sitting.titleFr} />
        </h1>
      </div>

      <Card>
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.label} className="border-b border-line pb-3 last:border-b-0">
              <dt className="text-xs font-semibold text-muted">{field.label}</dt>
              <dd className="mt-1 text-sm leading-7">
                <ValueOrUnpublished value={field.value} dir={field.ltr ? "ltr" : undefined} />
              </dd>
            </div>
          ))}
        </dl>
        <SourceMeta {...sitting} />
      </Card>

      <section>
        <h2 className="mb-3 text-xl font-black">{t("relatedDocuments")}</h2>
        {sitting.documents.length === 0 ? (
          <p className="italic text-muted">{tc("notPublished")}</p>
        ) : (
          <ul className="space-y-2">
            {sitting.documents.map((document) => (
              <li key={document.sourceUrl}>
                <a
                  href={document.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-3 text-sm font-semibold text-mint hover:border-mint"
                >
                  {tc("minutes")} — {document.labelAr} ↗
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
