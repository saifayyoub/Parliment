import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card, CardText, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DemoNotice } from "@/components/demo-notice";
import { SourceMeta } from "@/components/source-meta";
import { ValueOrUnpublished } from "@/components/value-or-unpublished";
import { listSittings } from "@/data/repository";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "app" });
  return { title: t("title"), description: t("tagline") };
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "home" });
  const { items, isDemo } = await listSittings();

  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-ink px-6 py-12 text-sand md:px-10">
        <Badge className="bg-white/15 text-sand">{t("kicker")}</Badge>
        <h1 className="mt-4 max-w-3xl text-3xl font-black leading-tight md:text-5xl">
          {t("heroTitle")}
        </h1>
        <p className="mt-4 max-w-2xl leading-8 text-sand/80">{t("heroText")}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href="/sittings"
            className="rounded-lg bg-mint px-5 py-3 text-sm font-bold text-white hover:bg-white hover:text-ink"
          >
            {t("browseSittings")}
          </Link>
          <Link
            href="/questions"
            className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold hover:bg-white/10"
          >
            {t("browseQuestions")}
          </Link>
          <Link
            href="/bills"
            className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold hover:bg-white/10"
          >
            {t("browseBills")}
          </Link>
          <Link
            href="/guide"
            className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold hover:bg-white/10"
          >
            {t("browseGuide")}
          </Link>
          <Link
            href="/reports"
            className="rounded-lg border border-white/30 px-5 py-3 text-sm font-bold hover:bg-white/10"
          >
            {t("browseReports")}
          </Link>
        </div>
      </section>

      <DemoNotice isDemo={isDemo} />

      <section>
        <h2 className="mb-5 text-2xl font-black">{t("latestTitle")}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {items.slice(0, 3).map((sitting) => (
            <Card key={sitting.id} className="flex flex-col">
              <div className="flex items-center justify-between gap-2 text-xs text-muted">
                <span>{locale === "ar" ? sitting.chamberAr : sitting.chamberFr}</span>
                <time dateTime={sitting.sittingDate ?? undefined}>
                  <ValueOrUnpublished value={sitting.sittingDate} />
                </time>
              </div>
              <CardTitle className="mt-3">
                <Link href={`/sittings/${sitting.id}`} className="hover:text-mint">
                  <ValueOrUnpublished value={locale === "ar" ? sitting.titleAr : sitting.titleFr} />
                </Link>
              </CardTitle>
              <CardText className="mt-2 line-clamp-3">
                <ValueOrUnpublished
                  value={locale === "ar" ? sitting.agendaTextAr : sitting.agendaTextAr}
                />
              </CardText>
              <div className="mt-auto">
                <SourceMeta {...sitting} />
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-line bg-white p-6">
        <h2 className="text-xl font-black">{t("principlesTitle")}</h2>
        <ul className="mt-4 space-y-2 leading-8 text-muted">
          {t.raw("principles").map((principle: string, index: number) => (
            <li key={index}>— {principle}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
