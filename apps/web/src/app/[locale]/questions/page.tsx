import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DemoNotice } from "@/components/demo-notice";
import { SourceMeta } from "@/components/source-meta";
import { ValueOrUnpublished } from "@/components/value-or-unpublished";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";
import { listQuestions } from "@/data/repository";

export const revalidate = 3600;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "questions" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function QuestionsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "questions" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const { items, isDemo } = await listQuestions();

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
          {items.map((question) => (
            <li key={question.id}>
              <Card>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <Badge>{locale === "ar" ? question.chamberAr : question.chamberFr}</Badge>
                  <span>
                    {tc("questionNumber")}:{" "}
                    <ValueOrUnpublished value={question.officialNumber?.toString()} dir="ltr" />
                  </span>
                  <span>
                    {tc("askedDate")}: <ValueOrUnpublished value={question.askedDate} dir="ltr" />
                  </span>
                </div>
                <CardTitle className="mt-3 text-lg">
                  <ValueOrUnpublished value={question.subjectAr} />
                </CardTitle>
                <div className="mt-4 text-sm">
                  <p className="text-xs font-semibold text-muted">{tc("questionText")}</p>
                  <p className="mt-1 whitespace-pre-wrap leading-7 text-muted">
                    <ValueOrUnpublished value={question.bodyAr} />
                  </p>
                </div>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold text-muted">{tc("ministry")}</dt>
                    <dd>
                      <ValueOrUnpublished value={question.ministry} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-muted">{tc("answerDate")}</dt>
                    <dd>
                      <ValueOrUnpublished value={question.answerDate} dir="ltr" />
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-semibold text-muted">{tc("answerText")}</dt>
                    <dd>
                      <ValueOrUnpublished value={question.answerTextAr} />
                    </dd>
                  </div>
                </dl>
                <SourceMeta {...question} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
