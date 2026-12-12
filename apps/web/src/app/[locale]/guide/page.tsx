import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardText, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import {
  actors,
  docTypes,
  howToRead,
  labelDecoder,
  lawPath,
  officialSources,
} from "@/content/guide";

export const revalidate = 86400;

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "guide" });
  return { title: t("title"), description: t("subtitle") };
}

export default async function GuidePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "guide" });
  const isFr = locale !== "ar";

  return (
    <div className="space-y-10">
      <header>
        <Badge>{t("kicker")}</Badge>
        <h1 className="mt-3 text-3xl font-black">{t("title")}</h1>
        <p className="mt-2 max-w-3xl leading-8 text-muted">{t("subtitle")}</p>
        {isFr ? (
          <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            {t("frNotice")}
          </p>
        ) : null}
      </header>

      <div dir="rtl" className="space-y-12 text-right">
        <section>
          <h2 className="text-2xl font-black">{t("lawPathTitle")}</h2>
          <ol className="mt-5 space-y-4">
            {lawPath.map((step) => (
              <li key={step.title}>
                <Card>
                  <CardTitle>{step.title}</CardTitle>
                  <CardText className="mt-2">{step.body}</CardText>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="text-2xl font-black">{t("docTypesTitle")}</h2>
          <p className="mt-2 text-muted">{t("docTypesHint")}</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {docTypes.map((type) => (
              <Card key={type.title}>
                <CardTitle>{type.title}</CardTitle>
                <CardText className="mt-2">{type.body}</CardText>
              </Card>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-black">{t("actorsTitle")}</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {actors.map((actor) => (
              <Card key={actor.title}>
                <CardTitle>{actor.title}</CardTitle>
                <CardText className="mt-2">{actor.body}</CardText>
              </Card>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-black">{t("readTitle")}</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {howToRead.map((item) => (
              <Card key={item.title}>
                <CardTitle>{item.title}</CardTitle>
                <CardText className="mt-2">{item.body}</CardText>
              </Card>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-black">{t("labelsTitle")}</h2>
          <p className="mt-2 text-muted">{t("labelsHint")}</p>
          <ul className="mt-5 space-y-3">
            {labelDecoder.map((item) => (
              <li key={item.title} className="rounded-xl border border-line bg-white p-5">
                <p className="font-black text-ink">{item.title}</p>
                <p className="mt-2 text-sm leading-7 text-muted">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-black">{t("sourcesTitle")}</h2>
          <p className="mt-2 text-muted">{t("sourcesHint")}</p>
          <ul className="mt-5 space-y-3">
            {officialSources.map((source) => (
              <li key={source.url} className="rounded-xl border border-line bg-white p-5">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-black text-mint hover:underline"
                >
                  {source.name} ↗
                </a>
                <p className="mt-2 text-sm leading-7 text-muted">{source.note}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-line bg-mint-soft/50 p-6">
          <h2 className="text-xl font-black">{t("glossaryTitle")}</h2>
          <p className="mt-2 leading-8 text-muted">{t("glossarySubtitle")}</p>
          <Link
            href="/guide/glossary"
            className="mt-4 inline-flex rounded-lg bg-mint px-5 py-3 text-sm font-bold text-white hover:bg-ink"
          >
            {t("glossaryCta")}
          </Link>
        </section>

        <p className="rounded-xl border border-line bg-white p-5 text-sm leading-7 text-muted">
          {t("disclaimer")}
        </p>
      </div>
    </div>
  );
}
